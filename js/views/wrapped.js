/* wrapped.js — Wrapped reveal story sequence */

import S from "../state.js";
import { db, doc, collection, onSnapshot } from "../firebase.js";
import { esc, initials, COLORS } from "../utils.js";
import { toast } from "../components/toast.js";
import { navigate } from "../router.js";
import { subscribe, unsubscribePrefix, hasSubscription } from "../listeners.js";

const $app = () => document.getElementById("app");

let eventId = null;
let currentSlide = 0;
let slides = [];

export const wrappedView = {
  mount(params) {
    eventId = params.eventId;
    currentSlide = 0;
    startListeners();
  },
  teardown() {
    eventId = null;
    currentSlide = 0;
    slides = [];
    unsubscribePrefix("wrapped:");
  }
};

function startListeners() {
  if (!eventId || !S.user) return;

  // We need: event doc, all members, all items, all claims
  subscribe("wrapped:doc", onSnapshot(doc(db, "events", eventId), snap => {
    if (snap.exists()) S.events[eventId] = snap.data();
    tryBuild();
  }, err => console.warn("wrapped:", err.code)));

  subscribe("wrapped:members", onSnapshot(collection(db, "events", eventId, "members"), snap => {
    S.eventMembers[eventId] = {};
    snap.forEach(d => S.eventMembers[eventId][d.id] = { id: d.id, ...d.data() });
    // Listen to items/claims for each member
    for (const uid of Object.keys(S.eventMembers[eventId])) {
      const ik = `wrapped:items:${uid}`;
      if (!hasSubscription(ik)) {
        subscribe(ik, onSnapshot(collection(db, "events", eventId, "members", uid, "items"), snap => {
          if (!S.eventItems[eventId]) S.eventItems[eventId] = {};
          S.eventItems[eventId][uid] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          tryBuild();
        }, err => console.warn("wrapped items:", err.code)));
      }
      const ck = `wrapped:claims:${uid}`;
      if (!hasSubscription(ck)) {
        subscribe(ck, onSnapshot(collection(db, "events", eventId, "members", uid, "claims"), snap => {
          if (!S.eventClaims[eventId]) S.eventClaims[eventId] = {};
          if (!S.eventClaims[eventId][uid]) S.eventClaims[eventId][uid] = {};
          S.eventClaims[eventId][uid] = {};
          snap.forEach(d => S.eventClaims[eventId][uid][d.id] = d.data());
          tryBuild();
        }, err => console.warn("wrapped claims:", err.code)));
      }
    }
  }, err => console.warn("wrapped members:", err.code)));
}

function tryBuild() {
  const ev = S.events[eventId];
  const members = S.eventMembers[eventId];
  if (!ev || !members) return;
  buildSlides();
  render();
}

function buildSlides() {
  const ev = S.events[eventId];
  const members = S.eventMembers[eventId] || {};
  const items = S.eventItems[eventId] || {};
  const claims = S.eventClaims[eventId] || {};

  slides = [];

  // Intro slide
  slides.push({
    type: "intro",
    title: ev.name,
    subtitle: "Wrapped"
  });

  // Per-person slides
  const sortedMembers = Object.values(members).sort((a, b) => a.name.localeCompare(b.name));

  for (const m of sortedMembers) {
    const memberItems = items[m.id] || [];
    const memberClaims = claims[m.id] || {};

    const gifts = [];
    for (const item of memberItems) {
      const claim = memberClaims[item.id];
      if (claim) {
        const giver = members[claim.claimerUid];
        gifts.push({
          name: item.name,
          image: item.image,
          giverName: giver?.name || "Someone",
          giverColor: giver?.color || COLORS[0]
        });
      }
    }

    if (gifts.length > 0) {
      slides.push({
        type: "person",
        name: m.name,
        color: m.color,
        photoURL: m.photoURL,
        gifts
      });
    }
  }

  // Stats slide — simple, warm numbers
  let totalWishes = 0;
  let totalClaimed = 0;

  for (const uid of Object.keys(members)) {
    const memberItems = items[uid] || [];
    const memberClaims = claims[uid] || {};
    totalWishes += memberItems.length;
    totalClaimed += memberItems.filter(it => memberClaims[it.id]).length;
  }

  slides.push({
    type: "stats",
    totalWishes,
    totalClaimed,
    totalMembers: Object.keys(members).length
  });

  // Outro — Bible verse
  slides.push({
    type: "outro"
  });
}

function render() {
  if (slides.length === 0) {
    $app().innerHTML = `<div class="screen"><div class="card"><p>Loading...</p></div></div>`;
    return;
  }

  const slide = slides[Math.min(currentSlide, slides.length - 1)];
  const progress = ((currentSlide + 1) / slides.length) * 100;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  $app().innerHTML = `
  <div class="wrapped-container ${reducedMotion ? "no-motion" : ""}">
    <div class="wrapped-progress">
      <div class="wrapped-progress-bar" style="width:${progress}%"></div>
    </div>
    <button class="wrapped-close" id="w-close" aria-label="Close">&times;</button>

    <div class="wrapped-slide ${slide.type}">
      ${slideHTML(slide)}
    </div>

    <div class="wrapped-nav">
      ${currentSlide > 0 ? `<button class="wrapped-nav-btn" id="w-prev">&#8592;</button>` : `<div></div>`}
      ${currentSlide < slides.length - 1
        ? `<button class="wrapped-nav-btn" id="w-next">&#8594;</button>`
        : `<button class="btn btn-gold" id="w-done">Back to wishlist</button>`}
    </div>
  </div>`;

  // Confetti on outro slide
  if (slide.type === "outro" && !reducedMotion) {
    spawnConfetti();
  }

  document.getElementById("w-close")?.addEventListener("click", () => navigate(`#event/${eventId}`));
  document.getElementById("w-prev")?.addEventListener("click", () => { currentSlide--; render(); });
  document.getElementById("w-next")?.addEventListener("click", () => { currentSlide++; render(); });
  document.getElementById("w-done")?.addEventListener("click", () => navigate(`#event/${eventId}`));
  document.getElementById("w-share")?.addEventListener("click", shareWrapped);

  // Tap/swipe navigation
  const container = document.querySelector(".wrapped-slide");
  if (container) {
    let startX = 0;
    container.addEventListener("touchstart", e => { startX = e.touches[0].clientX; }, { passive: true });
    container.addEventListener("touchend", e => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) {
        if (dx < 0 && currentSlide < slides.length - 1) { currentSlide++; render(); }
        else if (dx > 0 && currentSlide > 0) { currentSlide--; render(); }
      }
    });
    container.addEventListener("click", e => {
      if (e.target.tagName === "BUTTON" || e.target.closest("button")) return;
      if (currentSlide < slides.length - 1) { currentSlide++; render(); }
    });
  }
}

function slideHTML(slide) {
  switch (slide.type) {
    case "intro":
      return `<div class="wrapped-center">
        <h1 class="wrapped-title">${esc(slide.title)}</h1>
        <p class="wrapped-subtitle">${esc(slide.subtitle)}</p>
        <p class="wrapped-hint">Tap to continue</p>
      </div>`;

    case "person":
      return `<div class="wrapped-person">
        <div class="wrapped-person-header">
          <span class="avatar avatar-lg" style="background:${slide.color || COLORS[0]}">${
            slide.photoURL
              ? `<img src="${esc(slide.photoURL)}" alt="" referrerpolicy="no-referrer">`
              : esc(initials(slide.name))
          }</span>
          <h2>${esc(slide.name)} is getting&hellip;</h2>
        </div>
        <div class="wrapped-gifts">
          ${slide.gifts.map(g => `<div class="wrapped-gift">
            ${g.image ? `<img src="${esc(g.image)}" alt="" class="wrapped-gift-img">` : `<div class="wrapped-gift-placeholder">&#127873;</div>`}
            <div class="wrapped-gift-info">
              <strong>${esc(g.name)}</strong>
              <small>from ${esc(g.giverName)}</small>
            </div>
          </div>`).join("")}
        </div>
      </div>`;

    case "stats":
      return `<div class="wrapped-center">
        <h2 class="wrapped-stats-title">The numbers</h2>
        <div class="wrapped-stats">
          <div class="wrapped-stat"><span class="stat-num">${slide.totalMembers}</span><span class="stat-label">people</span></div>
          <div class="wrapped-stat"><span class="stat-num">${slide.totalWishes}</span><span class="stat-label">wishes</span></div>
          <div class="wrapped-stat"><span class="stat-num">${slide.totalClaimed}</span><span class="stat-label">claimed</span></div>
        </div>
        <button class="btn btn-ghost" id="w-share">Share summary</button>
      </div>`;

    case "outro":
      return `<div class="wrapped-center">
        <p class="wrapped-verse-ref">2 Corinthians 9:15</p>
        <h1 class="wrapped-verse">&ldquo;Thanks be to God for his indescribable gift!&rdquo;</h1>
        <p class="wrapped-outro-msg">Merry Christmas &#127876;<br>The greatest gift has already been given.</p>
      </div>`;

    default:
      return "";
  }
}

function shareWrapped() {
  const ev = S.events[eventId];
  const members = S.eventMembers[eventId] || {};
  const items = S.eventItems[eventId] || {};
  const claims = S.eventClaims[eventId] || {};

  let text = `${ev?.name || "Christmas"} Wrapped\n\n`;

  for (const m of Object.values(members)) {
    const memberItems = items[m.id] || [];
    const memberClaims = claims[m.id] || {};
    const claimedItems = memberItems.filter(i => memberClaims[i.id]);
    if (claimedItems.length) {
      text += `${m.name}:\n`;
      for (const item of claimedItems) {
        const giver = members[memberClaims[item.id]?.claimerUid];
        text += `  - ${item.name} (from ${giver?.name || "?"})\n`;
      }
      text += "\n";
    }
  }

  if (navigator.share) {
    navigator.share({ title: `${ev?.name} Wrapped`, text }).catch(() => {});
  } else {
    navigator.clipboard.writeText(text).then(() => toast("Summary copied!")).catch(() => toast("Couldn't copy"));
  }
}

function spawnConfetti() {
  const container = document.querySelector(".wrapped-slide");
  if (!container) return;
  const colors = ["#c2233c", "#e9b949", "#2e7d5b", "#fff", "#d08a1c"];
  for (let i = 0; i < 40; i++) {
    const el = document.createElement("div");
    el.className = "confetti-piece";
    el.style.left = Math.random() * 100 + "%";
    el.style.animationDelay = Math.random() * 2 + "s";
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    container.appendChild(el);
  }
}
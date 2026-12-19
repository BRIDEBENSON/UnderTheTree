/* event.js — Event view (sidebar, tile grid, countdown, detail modal) */

import S from "../state.js";
import { db, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection,
  onSnapshot, serverTimestamp, Timestamp, query, orderBy } from "../firebase.js";
import { esc, safeUrl, initials, fmtDate, shrink, COLORS, val } from "../utils.js";
import { toast } from "../components/toast.js";
import { openModal, closeModal } from "../components/modals.js";
import { navigate } from "../router.js";
import { subscribe, unsubscribe, unsubscribePrefix, hasSubscription } from "../listeners.js";

const $app = () => document.getElementById("app");

let eventId = null;
let countdownTimer = null;

export const eventView = {
  mount(params) {
    eventId = params.eventId;
    S.currentEventId = eventId;
    S.selectedUid = S.user?.uid || null;
    startListeners();
  },
  teardown() {
    eventId = null;
    S.currentEventId = null;
    S.sidebarOpen = false;
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    unsubscribePrefix(`event:`);
  }
};

function startListeners() {
  if (!eventId || !S.user) return;

  // Listen to event doc
  subscribe(`event:doc`, onSnapshot(doc(db, "events", eventId), snap => {
    if (!snap.exists()) {
      // Clean up local state so home screen doesn't show it
      delete S.events[eventId];
      if (S.userDoc?.eventIds) {
        S.userDoc.eventIds = S.userDoc.eventIds.filter(id => id !== eventId);
      }
      toast("This wishlist was deleted.");
      navigate("#home");
      return;
    }
    S.events[eventId] = snap.data();
    syncMemberListeners();
    render();
  }, err => {
    if (err.code === "permission-denied") {
      toast("You don't have access to this wishlist.");
      navigate("#home");
    }
  }));

  // Listen to members
  subscribe(`event:members`, onSnapshot(collection(db, "events", eventId, "members"), snap => {
    S.eventMembers[eventId] = {};
    snap.forEach(d => S.eventMembers[eventId][d.id] = { id: d.id, ...d.data() });
    syncMemberListeners();
    render();
  }, err => console.warn("event members:", err.code)));

  // Library (for "From my wishes" tab in add modal)
  subscribe(`event:library`, onSnapshot(
    query(collection(db, "users", S.user.uid, "library"), orderBy("createdAt", "asc")),
    snap => { S.library = snap.docs.map(d => ({ id: d.id, ...d.data() })); },
    err => console.warn("library:", err.code)
  ));

  // Countdown timer
  countdownTimer = setInterval(() => render(), 60000);
}

function syncMemberListeners() {
  const members = S.eventMembers[eventId] || {};
  const ev = S.events[eventId];
  if (!ev) return;

  const revealed = isRevealed();

  for (const uid of Object.keys(members)) {
    // Items
    const itemKey = `event:items:${uid}`;
    if (!hasSubscription(itemKey)) {
      subscribe(itemKey, onSnapshot(
        query(collection(db, "events", eventId, "members", uid, "items"), orderBy("createdAt", "asc")),
        snap => {
          if (!S.eventItems[eventId]) S.eventItems[eventId] = {};
          S.eventItems[eventId][uid] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          render();
        },
        err => console.warn("items:", err.code)
      ));
    }

    // Claims — skip own claims unless revealed
    const claimKey = `event:claims:${uid}`;
    const mine = uid === S.user.uid;
    if (!hasSubscription(claimKey) && (!mine || revealed)) {
      subscribe(claimKey, onSnapshot(
        collection(db, "events", eventId, "members", uid, "claims"),
        snap => {
          if (!S.eventClaims[eventId]) S.eventClaims[eventId] = {};
          if (!S.eventClaims[eventId][uid]) S.eventClaims[eventId][uid] = {};
          S.eventClaims[eventId][uid] = {};
          snap.forEach(d => S.eventClaims[eventId][uid][d.id] = d.data());
          render();
        },
        err => {
          if (mine) unsubscribe(claimKey);
          console.warn("claims:", err.code);
        }
      ));
    }
  }
}

function isRevealed() {
  const ev = S.events[eventId];
  if (!ev) return false;
  if (ev.revealed) return true;
  const ra = ev.revealAt?.toDate?.();
  return ra ? Date.now() >= ra.getTime() : false;
}

function revealDate() {
  const ev = S.events[eventId];
  return ev?.revealAt?.toDate?.() ?? new Date(new Date().getFullYear(), 11, 25);
}

function isOrganiser() {
  return S.events[eventId]?.organiserUid === S.user?.uid;
}

function render() {
  const ev = S.events[eventId];
  if (!ev) {
    $app().innerHTML = `<div class="screen"><div class="card"><p>Loading...</p></div></div>`;
    return;
  }

  const members = S.eventMembers[eventId] || {};
  const me = members[S.user.uid];
  if (!me) {
    $app().innerHTML = `<div class="screen"><div class="card"><p>Loading your membership...</p></div></div>`;
    return;
  }

  // Sorted members: me first, then alphabetical
  const people = Object.values(members).sort((a, b) =>
    a.id === S.user.uid ? -1 : b.id === S.user.uid ? 1 : (a.name || "").localeCompare(b.name || "")
  );

  if (!members[S.selectedUid]) S.selectedUid = S.user.uid;
  const viewing = members[S.selectedUid];
  const mine = viewing.id === S.user.uid;
  const items = (S.eventItems[eventId]?.[viewing.id]) || [];
  const claims = (S.eventClaims[eventId]?.[viewing.id]) || {};
  const revealed = isRevealed();

  $app().innerHTML = `
  <div class="event-layout">
    <!-- Sidebar -->
    <aside class="sidebar ${S.sidebarOpen ? "open" : ""}" id="sidebar">
      <div class="sidebar-head">
        <h2>${esc(ev.name)}</h2>
        <button class="sidebar-close" id="sidebar-close" aria-label="Close sidebar">&times;</button>
      </div>
      <nav class="sidebar-members" aria-label="Members">
        ${people.map(p => {
          const memberItems = S.eventItems[eventId]?.[p.id] || [];
          const memberClaims = S.eventClaims[eventId]?.[p.id] || {};
          const n = memberItems.length;
          // Only count claims that match an existing item
          const validClaimed = (p.id === S.user.uid && !revealed) ? null
            : memberItems.filter(it => memberClaims[it.id]).length;
          return `<button class="sidebar-person ${p.id === S.selectedUid ? "active" : ""}" data-uid="${p.id}">
            ${avatarHTML(p)}
            <span class="sidebar-person-info">
              <strong>${p.id === S.user.uid ? "My list" : esc(p.name)}</strong>
              <small>${n} wish${n === 1 ? "" : "es"}${validClaimed !== null && n ? `, ${validClaimed} claimed` : ""}</small>
            </span>
          </button>`;
        }).join("")}
      </nav>
      <div class="sidebar-footer">
        ${isOrganiser() ? `<button class="btn btn-ghost btn-sm sidebar-btn" id="nav-settings">Settings</button>` : ""}
        ${revealed ? `<button class="btn btn-gold btn-sm sidebar-btn" id="nav-wrapped">Wrapped</button>` : ""}
        <button class="btn btn-ghost btn-sm sidebar-btn" id="nav-home">Back to Home</button>
      </div>
    </aside>
    ${S.sidebarOpen ? `<div class="sidebar-backdrop" id="sidebar-backdrop"></div>` : ""}

    <!-- Main content -->
    <div class="event-main">
      <header class="wrap">
        <div class="bar">
          <div class="bar-left">
            <button class="icon-btn sidebar-toggle" id="sidebar-toggle" aria-label="Open sidebar">&#9776;</button>
            <div class="brand"><span class="brand-icon">&#127876;</span> ${esc(ev.name)}</div>
          </div>
          <div class="me">
            <button class="icon-btn" id="sign-out">Sign out</button>
          </div>
        </div>
        ${heroHTML(revealed, ev)}
      </header>

      <main class="wrap">
        <div class="list-head">
          <div>
            <h2>${mine ? "Your wishlist" : `${esc(viewing.name)}'s wishlist`}</h2>
            <p>${mine
              ? (revealed
                ? "It's here! See who picked what for you."
                : `Add anything you'd love. You won't see what's been claimed until ${fmtDate(revealDate())}.`)
              : `Claim a gift so nobody else buys it. ${esc(viewing.name)} can't see your claim${revealed ? "" : ` until ${fmtDate(revealDate())}`}.`
            }</p>
          </div>
        </div>

        ${items.length
          ? `<div class="tags">${items.map((it, idx) => tagHTML(it, viewing, mine, claims, revealed, idx)).join("")}</div>`
          : `<div class="empty"><strong>${mine ? "Your list is empty" : "Nothing here yet"}</strong>
             ${mine ? "Tap the button below to add your first wish." : `${esc(viewing.name)} hasn't added any wishes yet.`}</div>`
        }
      </main>

      ${mine ? `<button class="btn btn-crimson fab" id="add-wish">+ Add a wish</button>` : ""}
    </div>
  </div>`;

  bindEvents(viewing, mine, revealed);
}

function heroHTML(revealed, ev) {
  const occ = esc(ev.name || "Christmas");
  if (revealed) {
    return `<section class="hero revealed"><div class="count">Merry Christmas!</div>
      <div class="sub">${occ} is here. Every claim is now visible.</div></section>`;
  }
  const ra = revealDate();
  const ms = ra - Date.now();
  if (ms <= 0) return "";
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor(ms / 3600000);
  const n = days >= 1 ? Math.ceil(ms / 86400000) : Math.max(1, hours);
  const u = days >= 1 ? (n === 1 ? "sleep to go" : "sleeps to go") : (n === 1 ? "hour to go" : "hours to go");
  return `<section class="hero"><div class="count">${n}</div><div class="unit">${u}</div>
    <div class="sub">until ${occ} on ${fmtDate(ra)}</div></section>`;
}

/** Festive card colors — each tag gets one based on item id hash */
const TAG_PALETTES = [
  { bg: "#c0392b", accent: "#e74c3c", text: "#fff", dim: "rgba(255,255,255,.7)" },  // red
  { bg: "#27ae60", accent: "#2ecc71", text: "#fff", dim: "rgba(255,255,255,.7)" },  // green
  { bg: "#8e44ad", accent: "#9b59b6", text: "#fff", dim: "rgba(255,255,255,.7)" },  // plum
  { bg: "#2980b9", accent: "#3498db", text: "#fff", dim: "rgba(255,255,255,.7)" },  // blue
  { bg: "#d35400", accent: "#e67e22", text: "#fff", dim: "rgba(255,255,255,.7)" },  // orange
  { bg: "#c0392b", accent: "#e9b949", text: "#fff", dim: "rgba(255,255,255,.7)" },  // red-gold
  { bg: "#16a085", accent: "#1abc9c", text: "#fff", dim: "rgba(255,255,255,.7)" },  // teal
  { bg: "#7a1527", accent: "#9b1b30", text: "#fff", dim: "rgba(255,255,255,.7)" },  // wine
];
const FESTIVE_ICONS = ["&#127873;","&#127876;","&#9731;","&#10052;&#65039;","&#127875;","&#127871;","&#9733;","&#127880;"];

function hashCode(s) { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h); }

function tagHTML(it, owner, mine, claims, revealed, idx) {
  const c = claims[it.id];
  const url = safeUrl(it.link);
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : "";
  const h = hashCode(it.id || it.name || String(idx));
  const pal = TAG_PALETTES[h % TAG_PALETTES.length];
  const icon = FESTIVE_ICONS[h % FESTIVE_ICONS.length];
  let seal = "", actions = "";

  if (mine) {
    if (revealed && c) {
      const giverName = S.eventMembers[eventId]?.[c.claimerUid]?.name || "Someone";
      seal = `<div class="seal">From<br>${esc(giverName)}</div>`;
    }
    actions = `<button class="btn btn-tag-action" data-act="edit" data-id="${it.id}">Edit</button>
               <button class="btn btn-tag-action" data-act="del" data-id="${it.id}">Remove</button>`;
  } else if (c) {
    const byMe = c.claimerUid === S.user.uid;
    seal = `<div class="seal ${S.justClaimed === it.id ? "pop" : ""}">${byMe
      ? "Yours<br>to give"
      : "Claimed"}</div>`;
    if (byMe && !revealed) actions = `<button class="btn btn-tag-action" data-act="unclaim" data-id="${it.id}">Unclaim</button>`;
  } else if (!revealed) {
    actions = `<button class="btn btn-claim" data-act="claim" data-id="${it.id}">&#127873; I'll get this</button>`;
  }

  const hasDetails = it.note || it.price || url;
  const safeIdx = typeof idx === "number" ? idx : 0;

  return `<article class="tag ${seal ? "has-seal" : ""} ${it.image ? "has-photo" : ""} ${(!mine && c) ? "is-claimed" : ""}"
    data-tag-id="${it.id}"
    style="--tag-bg:${pal.bg};--tag-accent:${pal.accent};--tag-text:${pal.text};--tag-dim:${pal.dim};animation-delay:${safeIdx * 0.07}s">
    <div class="tag-deco">${icon}</div>
    ${it.image ? `<img class="photo" src="${esc(it.image)}" alt="" loading="lazy">` : ""}
    ${seal}
    <h3>${esc(it.name)}</h3>
    ${hasDetails ? `<div class="tag-details"><div class="tag-details-inner">
      ${it.price ? `<div class="tag-detail"><span class="tag-label">Approx. cost</span><span class="tag-value">${esc(it.price)}</span></div>` : ""}
      ${it.note ? `<div class="tag-detail"><span class="tag-label">Notes</span><span class="tag-value">${esc(it.note)}</span></div>` : ""}
      ${url ? `<div class="tag-detail"><span class="tag-label">Link</span><a class="tag-link" href="${esc(url)}" target="_blank" rel="noopener">${esc(host)} &#8599;</a></div>` : ""}
    </div></div>` : ""}
    ${hasDetails ? `<div class="tag-hint">Tap for details</div>` : ""}
    ${actions ? `<div class="actions">${actions}</div>` : ""}
  </article>`;
}

function avatarHTML(p) {
  return `<span class="avatar" style="background:${p.color || COLORS[0]}">${
    p.photoURL
      ? `<img src="${esc(p.photoURL)}" alt="" referrerpolicy="no-referrer">`
      : esc(initials(p.name))
  }</span>`;
}

function bindEvents(viewing, mine, revealed) {
  // Sidebar toggle
  document.getElementById("sidebar-toggle")?.addEventListener("click", () => {
    S.sidebarOpen = true;
    render();
  });
  document.getElementById("sidebar-close")?.addEventListener("click", () => {
    S.sidebarOpen = false;
    render();
  });
  document.getElementById("sidebar-backdrop")?.addEventListener("click", () => {
    S.sidebarOpen = false;
    render();
  });

  // Navigation
  document.getElementById("nav-home")?.addEventListener("click", () => navigate("#home"));
  document.getElementById("nav-settings")?.addEventListener("click", () => navigate(`#settings/${eventId}`));
  document.getElementById("nav-wrapped")?.addEventListener("click", () => navigate(`#wrapped/${eventId}`));
  document.getElementById("sign-out")?.addEventListener("click", () => {
    import("../app-auth.js").then(m => m.doSignOut());
  });

  // Member selection
  document.querySelectorAll(".sidebar-person").forEach(el => {
    el.addEventListener("click", () => {
      S.selectedUid = el.dataset.uid;
      S.sidebarOpen = false;
      render();
      window.scrollTo({ top: 0 });
    });
  });

  // Add wish
  document.getElementById("add-wish")?.addEventListener("click", () => openAddWishModal());

  // Expand tag cards on click
  document.querySelectorAll(".tag[data-tag-id]").forEach(card => {
    card.addEventListener("click", e => {
      // Don't toggle if clicking a button or link
      if (e.target.closest("button") || e.target.closest("a")) return;
      card.classList.toggle("expanded");
    });
  });

  // Actions (claim, unclaim, edit, delete)
  document.querySelectorAll("[data-act]").forEach(b => {
    b.onclick = () => handleAction(b.dataset.act, b.dataset.id, viewing);
  });
}

async function handleAction(act, itemId, owner) {
  const ref = doc(db, "events", eventId, "members", owner.id, "claims", itemId);

  try {
    if (act === "claim") {
      await setDoc(ref, {
        claimerUid: S.user.uid,
        at: serverTimestamp()
      });
      S.justClaimed = itemId;
      toast(`Claimed! ${owner.name} won't know until ${fmtDate(revealDate())}.`);
    }
    if (act === "unclaim") {
      await deleteDoc(ref);
      toast("Unclaimed. It's back on the list.");
    }
    if (act === "edit") {
      const items = S.eventItems[eventId]?.[S.user.uid] || [];
      const item = items.find(i => i.id === itemId);
      if (item) openAddWishModal(item);
    }
    if (act === "del") {
      if (!confirm("Remove this wish?")) return;
      await deleteDoc(doc(db, "events", eventId, "members", S.user.uid, "items", itemId));
      toast("Wish removed.");
    }
  } catch (e) {
    if (act === "claim" && e.code === "permission-denied") {
      toast("Someone just claimed this one. Pick another!");
    } else {
      toast("That didn't save. Check your connection.");
    }
    console.error(e);
  }
  S.justClaimed = null;
}

function openAddWishModal(existing) {
  const editing = !!existing;
  let image = existing?.image || "";
  const library = S.library || [];

  // Track which library items are already added to this event
  const myItems = S.eventItems[eventId]?.[S.user.uid] || [];
  const addedLibIds = new Set(myItems.map(it => it.libraryId).filter(Boolean));
  // Also match by name for items added without libraryId
  const addedNames = new Set(myItems.map(it => (it.name || "").toLowerCase()));

  const availableLib = library.filter(li =>
    !addedLibIds.has(li.id) && !addedNames.has((li.name || "").toLowerCase())
  );

  const close = openModal(`
    <h2 id="mt">${editing ? "Edit wish" : "Add a wish"}</h2>
    ${!editing && library.length ? `
    <div class="tab-bar">
      <button class="tab-btn active" data-tab="new">New wish</button>
      <button class="tab-btn" data-tab="library">From my wishes</button>
    </div>` : ""}

    <div id="tab-new">
      <label class="field"><span>What would you love?</span>
        <input id="f-name" maxlength="80" value="${esc(existing?.name)}" placeholder="Cosy wool socks"></label>
      <label class="field"><span>Link <em>(optional)</em></span>
        <input id="f-link" type="url" inputmode="url" value="${esc(existing?.link)}" placeholder="https://"></label>
      <div class="row">
        <label class="field"><span>Price <em>(optional)</em></span>
          <input id="f-price" maxlength="20" value="${esc(existing?.price)}" placeholder="~$30 / ~&#8377;800"></label>
        <label class="field"><span>Photo <em>(optional)</em></span>
          <input id="f-img" type="file" accept="image/*"></label>
      </div>
      <img id="f-prev" class="preview ${image ? "" : "hidden"}" src="${esc(image)}" alt="">
      <label class="field"><span>Notes <em>(size, colour, anything helpful)</em></span>
        <textarea id="f-note" maxlength="300" placeholder="Size M, any colour except yellow">${esc(existing?.note)}</textarea></label>
      ${!editing ? `<label class="field" style="display:flex;gap:10px;align-items:center">
        <input id="f-lib" type="checkbox" checked style="width:auto">
        <span style="margin:0">Also save to My wishes</span></label>` : ""}
      <p class="err" id="f-err"></p>
      <div class="foot">
        <button class="btn btn-ghost" id="f-cancel">Cancel</button>
        <button class="btn btn-crimson" id="f-save">${editing ? "Save changes" : "Add to my list"}</button>
      </div>
    </div>

    ${!editing && library.length ? `
    <div id="tab-library" class="hidden">
      ${availableLib.length ? `
      <div class="library-pick-list">
        ${availableLib.map(li => `<button class="library-pick-item" data-lib-id="${li.id}">
          <strong>${esc(li.name)}</strong>
          ${li.price ? `<small>${esc(li.price)}</small>` : ""}
        </button>`).join("")}
      </div>` : `<p style="color:var(--ink-soft);text-align:center;padding:20px 0">All your library wishes have been added already.</p>`}
      <div class="foot">
        <button class="btn btn-ghost" id="f-cancel-lib">Cancel</button>
      </div>
    </div>` : ""}
  `, { label: "mt" });

  document.getElementById("f-cancel").onclick = close;
  document.getElementById("f-cancel-lib")?.addEventListener("click", () => close());

  // Tab switching
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      document.getElementById("tab-new").classList.toggle("hidden", tab !== "new");
      document.getElementById("tab-library")?.classList.toggle("hidden", tab !== "library");
    };
  });

  // Library pick
  document.querySelectorAll(".library-pick-item").forEach(btn => {
    btn.onclick = async () => {
      const libItem = library.find(li => li.id === btn.dataset.libId);
      if (!libItem) return;
      btn.disabled = true;
      try {
        await addDoc(collection(db, "events", eventId, "members", S.user.uid, "items"), {
          name: libItem.name || "",
          link: libItem.link || "",
          price: libItem.price || "",
          note: libItem.note || "",
          image: libItem.image || "",
          libraryId: libItem.id,
          createdAt: serverTimestamp()
        });
        close();
        toast("Added from your library");
      } catch (e) {
        toast("Couldn't add. Try again.");
        btn.disabled = false;
        console.error(e);
      }
    };
  });

  document.getElementById("f-img").onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    image = await shrink(f);
    const p = document.getElementById("f-prev");
    p.src = image;
    p.classList.remove("hidden");
  };

  document.getElementById("f-save").onclick = async () => {
    const data = {
      name: val("f-name"),
      link: val("f-link"),
      price: val("f-price"),
      note: val("f-note"),
      image
    };
    if (!data.name) return (document.getElementById("f-err").textContent = "Give your wish a name.");
    if (data.link && !safeUrl(data.link)) return (document.getElementById("f-err").textContent = "Links need to start with https://");

    const btn = document.getElementById("f-save");
    btn.disabled = true;

    try {
      if (editing) {
        await updateDoc(doc(db, "events", eventId, "members", S.user.uid, "items", existing.id), data);
      } else {
        await addDoc(collection(db, "events", eventId, "members", S.user.uid, "items"), {
          ...data,
          createdAt: serverTimestamp()
        });

        // Also save to library if checked
        const libCheck = document.getElementById("f-lib");
        if (libCheck?.checked) {
          try {
            await addDoc(collection(db, "users", S.user.uid, "library"), {
              ...data,
              createdAt: serverTimestamp()
            });
          } catch (e) {
            console.warn("library save:", e.code);
          }
        }
      }
      close();
      toast(editing ? "Changes saved" : "Added to your list");
    } catch (e) {
      document.getElementById("f-err").textContent = "That didn't save. Check your connection.";
      btn.disabled = false;
      console.error(e);
    }
  };
}

/** Open add wish modal with library item pre-filled */
export function openAddFromLibrary(libItem) {
  openAddWishModal({ ...libItem, id: null });
}
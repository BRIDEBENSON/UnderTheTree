/* home.js — Home screen (start/join wishlist, your wishlists list) */

import S from "../state.js";
import { db, doc, getDoc, setDoc, updateDoc, writeBatch, serverTimestamp, Timestamp,
  onSnapshot, collection, arrayUnion } from "../firebase.js";
import { esc, generateCode, COLORS, val, fmtDate } from "../utils.js";
import { toast } from "../components/toast.js";
import { openModal, closeModal } from "../components/modals.js";
import { treeHTML } from "../components/tree.js";
import { navigate } from "../router.js";
import { subscribe, unsubscribePrefix, hasSubscription } from "../listeners.js";

const $app = () => document.getElementById("app");

/** Tracks which events we've already verified this mount */
let verified = new Set();

export const homeView = {
  mount() {
    verified = new Set();
    listenUserDoc();
    render();
  },
  teardown() {
    verified = new Set();
    unsubscribePrefix("home:");
  }
};

function listenUserDoc() {
  if (!S.user) return;
  subscribe("home:userDoc", onSnapshot(doc(db, "users", S.user.uid), snap => {
    if (snap.exists()) {
      S.userDoc = snap.data();
    }
    render();
  }, err => console.warn("home userDoc:", err.code)));
}

function render() {
  const events = S.userDoc?.eventIds || [];

  $app().innerHTML = `
  <header class="wrap">
    <div class="bar">
      <div class="brand"><span class="brand-icon">&#127876;</span> Under the Tree</div>
      <div class="me">
        <button class="icon-btn" id="nav-library">My wishes</button>
        <button class="icon-btn" id="sign-out">Sign out</button>
      </div>
    </div>
  </header>
  <main class="wrap home-main">
    ${treeHTML()}
    <div class="home-actions">
      <button class="btn btn-crimson home-action-btn" id="start-btn">
        <span class="action-icon">&#10024;</span> Start a wishlist
      </button>
      <button class="btn btn-gold home-action-btn" id="join-btn">
        <span class="action-icon">&#127873;</span> Join a wishlist
      </button>
    </div>

    ${events.length ? `
    <section class="home-events">
      <h2 class="section-title">Your wishlists</h2>
      <div class="event-cards" id="event-cards">
        ${events.map(id => {
          const ev = S.events[id];
          if (!ev) return `<div class="event-card skeleton"><div class="skel-line"></div><div class="skel-line short"></div></div>`;
          const dateStr = ev.revealAt?.toDate ? fmtDate(ev.revealAt.toDate()) : "";
          const members = S.eventMembers[id] ? Object.keys(S.eventMembers[id]).length : 0;
          return `<button class="event-card" data-id="${esc(id)}">
            <h3>${esc(ev.name)}</h3>
            <p>${dateStr}${members ? ` &middot; ${members} member${members === 1 ? "" : "s"}` : ""}</p>
          </button>`;
        }).join("")}
      </div>
    </section>` : ""}
  </main>`;

  // Bind events
  document.getElementById("sign-out").onclick = () => {
    import("../app-auth.js").then(m => m.doSignOut());
  };
  document.getElementById("nav-library").onclick = () => navigate("#library");
  document.getElementById("start-btn").onclick = openStartModal;
  document.getElementById("join-btn").onclick = openJoinModal;

  // Load / re-verify event data for cards
  events.forEach(id => {
    if (!verified.has(id)) loadEvent(id);
  });

  // Event card clicks
  document.querySelectorAll(".event-card[data-id]").forEach(el => {
    el.onclick = () => navigate(`#event/${el.dataset.id}`);
  });
}

async function loadEvent(eid) {
  verified.add(eid);
  try {
    const snap = await getDoc(doc(db, "events", eid));
    if (snap.exists()) {
      S.events[eid] = snap.data();
      render();
    }
    // If event doesn't exist, the card just stays hidden (no data = no render).
    // We do NOT auto-remove from eventIds — only the explicit delete flow does that.
  } catch (e) {
    console.warn("loadEvent:", e.code);
  }
  // Also load members count (guard against duplicate listeners)
  if (!S.events[eid]) return;
  const mk = `home:members:${eid}`;
  if (!hasSubscription(mk)) {
    try {
      subscribe(mk, onSnapshot(collection(db, "events", eid, "members"), snap => {
        S.eventMembers[eid] = {};
        snap.forEach(d => S.eventMembers[eid][d.id] = d.data());
        render();
      }, err => console.warn("home members:", err.code)));
    } catch (e) { /* ignore */ }
  }
}

function openStartModal() {
  const yr = new Date().getFullYear();
  const close = openModal(`
    <h2 id="mt">Start a wishlist</h2>
    <label class="field"><span>Name your wishlist</span>
      <input id="f-name" maxlength="40" value="Christmas ${yr}" placeholder="Christmas ${yr}"></label>
    <label class="field"><span>Reveal claimed gifts on</span>
      <input id="f-date" type="date" value="${yr}-12-25"></label>
    <p class="err" id="f-err"></p>
    <div class="foot">
      <button class="btn btn-ghost" id="f-cancel">Cancel</button>
      <button class="btn btn-crimson" id="f-save">Create wishlist</button>
    </div>
  `, { label: "mt" });

  document.getElementById("f-cancel").onclick = close;
  document.getElementById("f-save").onclick = async () => {
    const name = val("f-name");
    const date = val("f-date");
    if (!name) return (document.getElementById("f-err").textContent = "Give your wishlist a name.");
    if (!date) return (document.getElementById("f-err").textContent = "Pick a reveal date.");

    const btn = document.getElementById("f-save");
    btn.disabled = true;

    try {
      const code = generateCode();
      const eventId = crypto.randomUUID ? crypto.randomUUID() : generateCode() + generateCode();
      const batch = writeBatch(db);

      // Create event
      batch.set(doc(db, "events", eventId), {
        name,
        organiserUid: S.user.uid,
        code,
        revealAt: Timestamp.fromDate(new Date(date + "T00:00:00")),
        revealed: false,
        createdAt: serverTimestamp()
      });

      // Create join code lookup
      batch.set(doc(db, "joinCodes", code), { eventId });

      // Add organiser as member
      batch.set(doc(db, "events", eventId, "members", S.user.uid), {
        name: S.user.displayName || "Organiser",
        photoURL: S.user.photoURL || "",
        color: COLORS[0],
        joinedAt: serverTimestamp()
      });

      // Add event to user's eventIds
      if (S.userDoc) {
        batch.update(doc(db, "users", S.user.uid), { eventIds: arrayUnion(eventId) });
      } else {
        batch.set(doc(db, "users", S.user.uid), {
          name: S.user.displayName || "",
          photoURL: S.user.photoURL || "",
          eventIds: [eventId]
        });
      }

      await batch.commit();
      close();
      toast("Wishlist created!");

      // Show the code
      showCodeModal(code, name);
    } catch (e) {
      console.error(e);
      document.getElementById("f-err").textContent = "Something went wrong. Try again.";
      btn.disabled = false;
    }
  };
}

function showCodeModal(code, eventName) {
  const close = openModal(`
    <h2 id="mt">Share this code</h2>
    <p>Anyone with this code can join <strong>${esc(eventName)}</strong>.</p>
    <div class="code-display" id="code-box">${esc(code)}</div>
    <div class="foot">
      <button class="btn btn-ghost" id="f-copy">Copy code</button>
      <button class="btn btn-crimson" id="f-done">Done</button>
    </div>
  `, { label: "mt" });

  document.getElementById("f-done").onclick = () => { close(); render(); };
  document.getElementById("f-copy").onclick = () => {
    navigator.clipboard.writeText(code).then(() => toast("Code copied!")).catch(() => toast("Couldn't copy"));
  };
}

function openJoinModal(prefillCode) {
  const code = typeof prefillCode === "string" ? prefillCode : "";
  const close = openModal(`
    <h2 id="mt">Join a wishlist</h2>
    <label class="field"><span>Enter the 6-letter code</span>
      <input id="f-code" maxlength="6" value="${esc(code)}" placeholder="ABC123" style="text-transform:uppercase;letter-spacing:3px;font-size:20px;text-align:center"></label>
    <label class="field"><span>Your name</span>
      <input id="f-name" maxlength="30" value="${esc(S.user?.displayName || "")}" placeholder="Your name"></label>
    <p class="err" id="f-err"></p>
    <div class="foot">
      <button class="btn btn-ghost" id="f-cancel">Cancel</button>
      <button class="btn btn-crimson" id="f-save">Join</button>
    </div>
  `, { label: "mt" });

  document.getElementById("f-cancel").onclick = close;
  document.getElementById("f-save").onclick = async () => {
    const inputCode = val("f-code").toUpperCase();
    const name = val("f-name");
    if (!inputCode || inputCode.length < 4) return (document.getElementById("f-err").textContent = "Enter the code you received.");
    if (!name) return (document.getElementById("f-err").textContent = "Enter your name.");

    const btn = document.getElementById("f-save");
    btn.disabled = true;

    try {
      // Look up the code
      const codeSnap = await getDoc(doc(db, "joinCodes", inputCode));
      if (!codeSnap.exists()) {
        document.getElementById("f-err").textContent = "Code not found. Check and try again.";
        btn.disabled = false;
        return;
      }

      const { eventId } = codeSnap.data();

      // Check if already a member (may fail with permission-denied for non-members)
      try {
        const memberSnap = await getDoc(doc(db, "events", eventId, "members", S.user.uid));
        if (memberSnap.exists()) {
          close();
          toast("You're already in this wishlist!");
          navigate(`#event/${eventId}`);
          return;
        }
      } catch (e) {
        // permission-denied is expected for non-members; continue with join
        if (e.code !== "permission-denied") throw e;
      }

      const batch = writeBatch(db);

      // Add as member (code field is verified by security rules)
      batch.set(doc(db, "events", eventId, "members", S.user.uid), {
        name,
        photoURL: S.user.photoURL || "",
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        code: inputCode,
        joinedAt: serverTimestamp()
      });

      // Add event to user's eventIds
      if (S.userDoc) {
        batch.update(doc(db, "users", S.user.uid), { eventIds: arrayUnion(eventId) });
      } else {
        batch.set(doc(db, "users", S.user.uid), {
          name: S.user.displayName || name,
          photoURL: S.user.photoURL || "",
          eventIds: [eventId]
        });
      }

      await batch.commit();
      close();
      toast("You're in!");
      navigate(`#event/${eventId}`);
    } catch (e) {
      console.error(e);
      if (e.code === "permission-denied") {
        document.getElementById("f-err").textContent = "Couldn't join. The code might be invalid.";
      } else {
        document.getElementById("f-err").textContent = "Something went wrong. Try again.";
      }
      btn.disabled = false;
    }
  };
}

/** Expose join modal for ?join=CODE flow */
export { openJoinModal };
/* settings.js — Organiser event settings panel */

import S from "../state.js";
import { db, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch,
  collection, onSnapshot, serverTimestamp, Timestamp, arrayRemove } from "../firebase.js";
import { esc, generateCode, fmtDate, val } from "../utils.js";
import { toast } from "../components/toast.js";
import { openModal } from "../components/modals.js";
import { navigate } from "../router.js";
import { subscribe, unsubscribe, unsubscribePrefix } from "../listeners.js";

const $app = () => document.getElementById("app");

let eventId = null;

export const settingsView = {
  mount(params) {
    eventId = params.eventId;
    startListeners();
  },
  teardown() {
    eventId = null;
    unsubscribePrefix("settings:");
  }
};

function startListeners() {
  if (!eventId || !S.user) return;

  subscribe("settings:doc", onSnapshot(doc(db, "events", eventId), snap => {
    if (!snap.exists()) {
      toast("This wishlist was deleted.");
      navigate("#home");
      return;
    }
    S.events[eventId] = snap.data();
    render();
  }, err => {
    if (err.code === "permission-denied") {
      toast("You don't have access to settings.");
      navigate(`#event/${eventId}`);
    }
  }));

  subscribe("settings:members", onSnapshot(collection(db, "events", eventId, "members"), snap => {
    S.eventMembers[eventId] = {};
    snap.forEach(d => S.eventMembers[eventId][d.id] = { id: d.id, ...d.data() });
    render();
  }, err => console.warn("settings members:", err.code)));
}

function render() {
  const ev = S.events[eventId];
  if (!ev) {
    $app().innerHTML = `<div class="screen"><div class="card"><p>Loading...</p></div></div>`;
    return;
  }

  if (ev.organiserUid !== S.user.uid) {
    $app().innerHTML = `<div class="screen"><div class="card"><p>Only the organiser can access settings.</p>
      <button class="btn btn-snow" id="back">Back</button></div></div>`;
    document.getElementById("back")?.addEventListener("click", () => navigate(`#event/${eventId}`));
    return;
  }

  const members = Object.values(S.eventMembers[eventId] || {}).sort((a, b) => a.name.localeCompare(b.name));
  const ra = ev.revealAt?.toDate?.() ?? new Date();
  const dStr = `${ra.getFullYear()}-${String(ra.getMonth() + 1).padStart(2, "0")}-${String(ra.getDate()).padStart(2, "0")}`;

  $app().innerHTML = `
  <header class="wrap">
    <div class="bar">
      <div class="bar-left">
        <button class="icon-btn" id="nav-back" aria-label="Back">&#8592;</button>
        <div class="brand"><span class="brand-icon">&#9881;</span> Settings</div>
      </div>
    </div>
  </header>
  <main class="wrap" style="max-width:600px">
    <div class="settings-panel">
      <h2>Wishlist details</h2>
      <label class="field"><span>Name</span>
        <input id="s-name" maxlength="40" value="${esc(ev.name)}"></label>
      <label class="field"><span>Reveal claimed gifts on</span>
        <input id="s-date" type="date" value="${dStr}"></label>
      <label class="field" style="display:flex;gap:10px;align-items:center">
        <input id="s-rev" type="checkbox" ${ev.revealed ? "checked" : ""} style="width:auto">
        <span style="margin:0">Reveal everything now</span>
      </label>
      <button class="btn btn-crimson" id="s-save" style="width:100%">Save changes</button>

      <div class="section-gap"></div>

      <h2>Share code</h2>
      <div class="code-display" id="code-box">${esc(ev.code)}</div>
      <div class="row" style="margin-top:12px">
        <button class="btn btn-ghost" id="s-copy">Copy code</button>
        <button class="btn btn-ghost" id="s-regen">New code</button>
        <button class="btn btn-ghost" id="s-share">Share</button>
      </div>

      <div class="section-gap"></div>

      <h2>Participants (${members.length})</h2>
      <ul class="invites" id="member-list">
        ${members.map(m => `<li>
          <span>${esc(m.name)} ${m.id === ev.organiserUid ? "<small>(organiser)</small>" : ""}</span>
          ${m.id !== ev.organiserUid
            ? `<button class="btn btn-ghost btn-sm" data-remove="${m.id}">Remove</button>`
            : ""}
        </li>`).join("")}
      </ul>

      <div class="section-gap"></div>

      <h2>Danger zone</h2>
      <button class="btn btn-ghost" id="s-delete" style="color:var(--crimson)">Delete this wishlist</button>
    </div>
  </main>`;

  // Bindings
  document.getElementById("nav-back").onclick = () => navigate(`#event/${eventId}`);

  document.getElementById("s-save").onclick = async () => {
    const revealChecked = document.getElementById("s-rev").checked;
    if (revealChecked && !ev.revealed) {
      if (!confirm("Reveal all claims now? This can't be undone.")) {
        document.getElementById("s-rev").checked = false;
        return;
      }
    }
    try {
      await updateDoc(doc(db, "events", eventId), {
        name: val("s-name") || "Christmas",
        revealAt: Timestamp.fromDate(new Date(val("s-date") + "T00:00:00")),
        revealed: revealChecked
      });
      toast("Settings saved");
    } catch (e) {
      toast("Couldn't save settings");
      console.error(e);
    }
  };

  document.getElementById("s-copy").onclick = () => {
    navigator.clipboard.writeText(ev.code).then(() => toast("Code copied!")).catch(() => toast("Couldn't copy"));
  };

  document.getElementById("s-share").onclick = () => {
    const url = `${location.origin}${location.pathname}?join=${ev.code}`;
    if (navigator.share) {
      navigator.share({ title: ev.name, text: `Join my wishlist "${ev.name}" with code ${ev.code}`, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url).then(() => toast("Link copied!")).catch(() => toast("Couldn't copy"));
    }
  };

  document.getElementById("s-regen").onclick = async () => {
    if (!confirm("Generate a new code? The old code will stop working.")) return;
    try {
      const newCode = generateCode();
      const batch = writeBatch(db);
      // Delete old code
      batch.delete(doc(db, "joinCodes", ev.code));
      // Create new code
      batch.set(doc(db, "joinCodes", newCode), { eventId });
      // Update event
      batch.update(doc(db, "events", eventId), { code: newCode });
      await batch.commit();
      toast("New code generated!");
    } catch (e) {
      toast("Couldn't generate new code");
      console.error(e);
    }
  };

  // Remove member
  document.querySelectorAll("[data-remove]").forEach(btn => {
    btn.onclick = async () => {
      const uid = btn.dataset.remove;
      const member = S.eventMembers[eventId]?.[uid];
      if (!confirm(`Remove ${member?.name || "this person"} from the wishlist?`)) return;
      try {
        // Remove member doc (items/claims subcollections are orphaned but rules prevent access)
        await deleteDoc(doc(db, "events", eventId, "members", uid));
        // Remove event from their user doc
        try {
          await updateDoc(doc(db, "users", uid), { eventIds: arrayRemove(eventId) });
        } catch (e) { /* may not have permission, that's ok */ }
        toast(`${member?.name || "Member"} removed`);
      } catch (e) {
        toast("Couldn't remove member");
        console.error(e);
      }
    };
  });

  // Delete event
  document.getElementById("s-delete").onclick = () => {
    const name = ev.name;
    const close = openModal(`
      <h2 id="mt">Delete wishlist</h2>
      <p>This will permanently delete <strong>${esc(name)}</strong> and all its data. This cannot be undone.</p>
      <label class="field"><span>Type "${esc(name)}" to confirm</span>
        <input id="d-confirm" placeholder="${esc(name)}"></label>
      <p class="err" id="d-err"></p>
      <div class="foot">
        <button class="btn btn-ghost" id="d-cancel">Cancel</button>
        <button class="btn btn-crimson" id="d-del">Delete forever</button>
      </div>
    `, { label: "mt" });

    document.getElementById("d-cancel").onclick = close;
    document.getElementById("d-del").onclick = async () => {
      if (val("d-confirm") !== name) {
        document.getElementById("d-err").textContent = "Type the exact name to confirm.";
        return;
      }
      try {
        // Unsubscribe listeners BEFORE deleting to prevent onSnapshot race
        unsubscribePrefix("settings:");

        const batch = writeBatch(db);
        batch.delete(doc(db, "events", eventId));
        batch.delete(doc(db, "joinCodes", ev.code));
        // Only remove from OUR user doc in the batch (we can't write to other users' docs)
        batch.update(doc(db, "users", S.user.uid), { eventIds: arrayRemove(eventId) });
        await batch.commit();

        // Clean up local state so home screen doesn't show it
        delete S.events[eventId];
        delete S.eventMembers[eventId];
        delete S.eventItems[eventId];
        delete S.eventClaims[eventId];
        if (S.userDoc?.eventIds) {
          S.userDoc.eventIds = S.userDoc.eventIds.filter(id => id !== eventId);
        }

        // Best-effort: clean up other members' eventIds (may fail due to rules)
        for (const uid of Object.keys(S.eventMembers[eventId] || {})) {
          if (uid === S.user.uid) continue;
          updateDoc(doc(db, "users", uid), { eventIds: arrayRemove(eventId) }).catch(() => {});
        }

        close();
        toast("Wishlist deleted");
        navigate("#home");
      } catch (e) {
        document.getElementById("d-err").textContent = "Couldn't delete. Try again.";
        console.error(e);
      }
    };
  };
}
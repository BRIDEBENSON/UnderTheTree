/* app-auth.js — Auth flow with session guards */

import S, { nextSession, resetState } from "./state.js";
import { auth, db, doc, getDoc, setDoc, onAuthStateChanged, signOut } from "./firebase.js";
import { unsubscribeAll } from "./listeners.js";
import { closeModal } from "./components/modals.js";
import { navigate, stopRouter, handleRoute, consumeJoinCode } from "./router.js";
import { renderLogin } from "./views/login.js";
import { openJoinModal } from "./views/home.js";

let pendingJoinCode = null;

/** Sign out: clean up everything, then Firebase sign out */
export async function doSignOut() {
  unsubscribeAll();
  stopRouter();
  closeModal();
  resetState();
  location.hash = "";
  await signOut(auth);
}

/** Initialize auth listener */
export function initAuth() {
  // Check for ?join=CODE before auth
  pendingJoinCode = consumeJoinCode();

  onAuthStateChanged(auth, async user => {
    const session = nextSession();

    // Clean up previous session
    unsubscribeAll();
    closeModal();

    if (!user) {
      resetState();
      location.hash = "#login";
      renderLogin();
      return;
    }

    // Stale check
    if (session !== S.sessionId) return;

    S.user = user;

    // Show loading
    document.getElementById("app").innerHTML = `<div class="screen"><div class="card"><p>Unwrapping...</p></div></div>`;

    try {
      // Ensure user doc exists
      const userSnap = await getDoc(doc(db, "users", user.uid));
      if (session !== S.sessionId) return;

      if (userSnap.exists()) {
        S.userDoc = userSnap.data();
      } else {
        // Create user doc on first sign-in
        await setDoc(doc(db, "users", user.uid), {
          name: user.displayName || "",
          photoURL: user.photoURL || "",
          eventIds: []
        });
        S.userDoc = { name: user.displayName || "", photoURL: user.photoURL || "", eventIds: [] };
      }

      if (session !== S.sessionId) return;

      // Handle pending join code
      if (pendingJoinCode) {
        const code = pendingJoinCode;
        pendingJoinCode = null;
        navigate("#home");
        handleRoute();
        // Open join modal with code pre-filled after a tick
        setTimeout(() => openJoinModal(code), 100);
        return;
      }

      // Navigate to home if on login screen or no hash
      if (!location.hash || location.hash === "#login" || location.hash === "#") {
        navigate("#home");
      }
      handleRoute();

    } catch (e) {
      if (session !== S.sessionId) return;
      console.error("Auth flow error:", e);
      document.getElementById("app").innerHTML = `<div class="screen"><div class="card">
        <h1 class="big">Something's <span>stuck</span></h1>
        <p>${e.code === "permission-denied"
          ? "The database refused this request. Check that the security rules are published."
          : (e.message || e)}</p>
        <button class="btn btn-snow" onclick="location.reload()">Reload</button></div></div>`;
    }
  });
}
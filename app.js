/* app.js — Main entry: router setup, view registration, snow init */

import { firebaseConfig } from "./js/firebase.js";
import { startRouter, registerView } from "./js/router.js";
import { initAuth } from "./js/app-auth.js";
import { startSnow } from "./js/components/snow.js";

/* Views */
import { homeView } from "./js/views/home.js";
import { eventView } from "./js/views/event.js";
import { libraryView } from "./js/views/library.js";
import { settingsView } from "./js/views/settings.js";
import { wrappedView } from "./js/views/wrapped.js";

/* ---------- Config check ---------- */
if (firebaseConfig.apiKey.startsWith("PASTE")) {
  document.getElementById("app").innerHTML = `<div class="screen"><div class="card">
    <h1 class="big">Almost <span>there</span></h1>
    <p>This site needs its Firebase settings. Open <b>js/firebase.js</b>, paste your config, and reload.</p>
  </div></div>`;
  startSnow();
  throw new Error("Firebase config missing");
}

/* ---------- Register views ---------- */
registerView("home", homeView);
registerView("event", eventView);
registerView("library", libraryView);
registerView("settings", settingsView);
registerView("wrapped", wrappedView);
// login is handled directly by app-auth.js (renderLogin)

/* ---------- Start ---------- */
startRouter();
startSnow();
initAuth();
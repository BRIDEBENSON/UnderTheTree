/* router.js — Hash-based routing */

import S from "./state.js";

/** Route definitions: { name, pattern, match(hash) -> params|null } */
const routes = [
  { name: "login",    match: h => h === "#login" ? {} : null },
  { name: "home",     match: h => h === "#home" || h === "" || h === "#" ? {} : null },
  { name: "event",    match: h => { const m = h.match(/^#event\/(.+)$/); return m ? { eventId: m[1] } : null; } },
  { name: "library",  match: h => h === "#library" ? {} : null },
  { name: "wrapped",  match: h => { const m = h.match(/^#wrapped\/(.+)$/); return m ? { eventId: m[1] } : null; } },
  { name: "settings", match: h => { const m = h.match(/^#settings\/(.+)$/); return m ? { eventId: m[1] } : null; } },
];

let currentTeardown = null;
let viewHandlers = {};

/** Register view handlers: { mount(params), teardown() } */
export function registerView(name, handler) {
  viewHandlers[name] = handler;
}

/** Navigate to a hash route */
export function navigate(hash) {
  if (location.hash !== hash) {
    location.hash = hash;
  } else {
    // Same hash — force re-route
    handleRoute();
  }
}

/** Resolve the current hash to a route */
export function resolveRoute(hash) {
  const h = hash || location.hash;
  for (const r of routes) {
    const params = r.match(h);
    if (params !== null) return { name: r.name, params };
  }
  return { name: "home", params: {} };
}

/** Handle the current route */
export function handleRoute() {
  const { name, params } = resolveRoute(location.hash);

  // Teardown previous view
  if (currentTeardown) {
    currentTeardown();
    currentTeardown = null;
  }

  S.currentView = name;

  const handler = viewHandlers[name];
  if (handler) {
    handler.mount(params);
    currentTeardown = handler.teardown || null;
  }
}

/** Start listening to hash changes */
export function startRouter() {
  window.addEventListener("hashchange", handleRoute);
}

/** Stop routing (on sign-out) */
export function stopRouter() {
  if (currentTeardown) {
    currentTeardown();
    currentTeardown = null;
  }
}

/** Consume ?join=CODE parameter from URL, return code or null */
export function consumeJoinCode() {
  const params = new URLSearchParams(location.search);
  const code = params.get("join");
  if (code) {
    params.delete("join");
    const qs = params.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    return code.trim().toUpperCase();
  }
  return null;
}
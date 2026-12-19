/* state.js — Centralized state object */

const S = {
  /* auth */
  user: null,
  sessionId: 0,

  /* multi-event */
  userDoc: null,       // users/{uid} doc data
  events: {},          // eventId -> event doc data
  eventMembers: {},    // eventId -> { uid: memberDoc }
  eventItems: {},      // eventId -> { uid: [items] }
  eventClaims: {},     // eventId -> { uid: { itemId: claimDoc } }

  /* library */
  library: [],         // personal wish library items

  /* UI */
  currentView: null,   // current route name
  currentEventId: null, // active event ID
  selectedUid: null,   // selected member in event view
  justClaimed: null,   // for claim animation
  sidebarOpen: false,  // mobile sidebar state
};

/** Increment session ID — call on every auth state change */
export function nextSession() {
  S.sessionId++;
  return S.sessionId;
}

/** Reset all data state (keep sessionId) */
export function resetState() {
  S.user = null;
  S.userDoc = null;
  S.events = {};
  S.eventMembers = {};
  S.eventItems = {};
  S.eventClaims = {};
  S.library = [];
  S.currentView = null;
  S.currentEventId = null;
  S.selectedUid = null;
  S.justClaimed = null;
  S.sidebarOpen = false;
}

export default S;
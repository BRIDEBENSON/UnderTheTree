/* listeners.js — Firestore listener management */

/** Map of key -> unsubscribe function */
const subs = new Map();

/** Subscribe a named listener. If key already exists, it's left alone. */
export function subscribe(key, unsubFn) {
  if (subs.has(key)) return; // already listening
  subs.set(key, unsubFn);
}

/** Unsubscribe a specific listener by key */
export function unsubscribe(key) {
  const fn = subs.get(key);
  if (fn) {
    fn();
    subs.delete(key);
  }
}

/** Unsubscribe all listeners with keys matching a prefix */
export function unsubscribePrefix(prefix) {
  for (const [key, fn] of subs) {
    if (key.startsWith(prefix)) {
      fn();
      subs.delete(key);
    }
  }
}

/** Unsubscribe everything */
export function unsubscribeAll() {
  for (const fn of subs.values()) fn();
  subs.clear();
}

/** Check if a key is currently subscribed */
export function hasSubscription(key) {
  return subs.has(key);
}
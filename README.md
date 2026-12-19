# Under the Tree v2 — Multi-event Wishlist

A static site (GitHub Pages) + Firebase free tier. Create multiple wishlists with join codes, quietly claim gifts, and reveal everything on the big day.

## Features

- **Multiple wishlists** — Create a wishlist for Christmas, birthdays, or any occasion
- **Join codes** — Share a 6-letter code instead of email invites
- **Personal library** — Save wishes and reuse them across wishlists
- **Claiming** — Claim gifts so nobody doubles up (hidden from the recipient until reveal)
- **Wrapped** — Full-screen reveal experience when the day comes
- **Organiser tools** — Manage participants, regenerate codes, trigger early reveals


## Use it

- Open the site → sign in with Google → **Start a wishlist**.
- Share the 6-letter code with family/friends (or use the share link: `?join=CODE`).
- Everyone adds wishes; claim gifts on others' lists.
- Claims stay hidden from the recipient until the reveal date.
- Organiser can manage everything from the Settings page.

## File structure

```
index.html          — Shell HTML
styles.css          — All CSS
app.js              — Main entry
js/
  firebase.js       — Firebase init + re-exports
  state.js          — Centralized state
  router.js         — Hash-based routing
  listeners.js      — Firestore listener management
  app-auth.js       — Auth flow with session guards
  utils.js          — Shared utilities
  views/
    login.js        — Sign-in screen
    home.js         — Home screen + create/join
    event.js        — Event view (sidebar, tiles, claiming)
    library.js      — Personal wish library
    settings.js     — Organiser settings
    wrapped.js      — Wrapped reveal experience
  components/
    tree.js         — SVG Christmas tree
    modals.js       — Modal system with focus trap
    toast.js        — Toast notifications
    snow.js         — Snowfall canvas
firestore.rules     — Firestore security rules
```

## Data model

```
users/{uid}                              — name, photoURL, eventIds[]
users/{uid}/library/{wishId}             — Personal wish library

events/{eventId}                         — name, organiserUid, code, revealAt, revealed
events/{eventId}/members/{uid}           — name, color, photoURL
events/{eventId}/members/{uid}/items/    — Wishes
events/{eventId}/members/{uid}/claims/   — Who claimed what

joinCodes/{CODE}                         — { eventId } lookup
```

/* library.js — "My wishes" personal library page */

import S from "../state.js";
import { db, doc, addDoc, updateDoc, deleteDoc, collection, onSnapshot, serverTimestamp, query, orderBy } from "../firebase.js";
import { esc, safeUrl, shrink, val, COLORS } from "../utils.js";
import { toast } from "../components/toast.js";
import { openModal } from "../components/modals.js";
import { navigate } from "../router.js";
import { subscribe, unsubscribePrefix } from "../listeners.js";

const $app = () => document.getElementById("app");

export const libraryView = {
  mount() {
    listenLibrary();
    render();
  },
  teardown() {
    unsubscribePrefix("library:");
  }
};

function listenLibrary() {
  if (!S.user) return;
  subscribe("library:items", onSnapshot(
    query(collection(db, "users", S.user.uid, "library"), orderBy("createdAt", "asc")),
    snap => {
      S.library = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      render();
    },
    err => console.warn("library:", err.code)
  ));
}

function render() {
  const items = S.library;

  $app().innerHTML = `
  <header class="wrap">
    <div class="bar">
      <div class="bar-left">
        <button class="icon-btn" id="nav-back" aria-label="Back">&#8592;</button>
        <div class="brand"><span class="brand-icon">&#127876;</span> My wishes</div>
      </div>
      <div class="me">
        <button class="icon-btn" id="sign-out">Sign out</button>
      </div>
    </div>
  </header>
  <main class="wrap">
    <div class="list-head">
      <div>
        <h2>My wish library</h2>
        <p>Your personal collection of wishes. Add them to any wishlist when you join one.</p>
      </div>
    </div>

    ${items.length
      ? `<div class="tags">${items.map((it, idx) => libraryTagHTML(it, idx)).join("")}</div>`
      : `<div class="empty"><strong>No wishes yet</strong>
         Tap the button below to start building your wish library.</div>`
    }
  </main>
  <button class="btn btn-crimson fab" id="add-lib">+ Add a wish</button>`;

  document.getElementById("nav-back").onclick = () => navigate("#home");
  document.getElementById("sign-out").onclick = () => {
    import("../app-auth.js").then(m => m.doSignOut());
  };
  document.getElementById("add-lib").onclick = () => openLibraryModal();

  // Expand tag cards on click
  document.querySelectorAll(".tag[data-tag-id]").forEach(card => {
    card.addEventListener("click", e => {
      if (e.target.closest("button") || e.target.closest("a")) return;
      card.classList.toggle("expanded");
    });
  });

  document.querySelectorAll("[data-act]").forEach(b => {
    b.onclick = () => {
      const { act, id } = b.dataset;
      if (act === "edit-lib") {
        const item = items.find(i => i.id === id);
        if (item) openLibraryModal(item);
      }
      if (act === "del-lib") {
        if (!confirm("Remove this wish from your library?")) return;
        deleteDoc(doc(db, "users", S.user.uid, "library", id))
          .then(() => toast("Removed from library"))
          .catch(e => toast("Couldn't remove. Try again."));
      }
    };
  });
}

const LIB_PALETTES = [
  { bg: "#c0392b", accent: "#e74c3c", text: "#fff", dim: "rgba(255,255,255,.7)" },
  { bg: "#27ae60", accent: "#2ecc71", text: "#fff", dim: "rgba(255,255,255,.7)" },
  { bg: "#8e44ad", accent: "#9b59b6", text: "#fff", dim: "rgba(255,255,255,.7)" },
  { bg: "#2980b9", accent: "#3498db", text: "#fff", dim: "rgba(255,255,255,.7)" },
  { bg: "#d35400", accent: "#e67e22", text: "#fff", dim: "rgba(255,255,255,.7)" },
  { bg: "#c0392b", accent: "#e9b949", text: "#fff", dim: "rgba(255,255,255,.7)" },
  { bg: "#16a085", accent: "#1abc9c", text: "#fff", dim: "rgba(255,255,255,.7)" },
  { bg: "#7a1527", accent: "#9b1b30", text: "#fff", dim: "rgba(255,255,255,.7)" },
];
const LIB_ICONS = ["&#127873;","&#127876;","&#9731;","&#10052;&#65039;","&#127875;","&#127871;","&#9733;","&#127880;"];
function hashCode(s) { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h); }

function libraryTagHTML(it, idx) {
  const url = safeUrl(it.link);
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : "";
  const h = hashCode(it.id || it.name || String(idx));
  const pal = LIB_PALETTES[h % LIB_PALETTES.length];
  const icon = LIB_ICONS[h % LIB_ICONS.length];
  const hasDetails = it.note || it.price || url;

  return `<article class="tag ${it.image ? "has-photo" : ""}" data-tag-id="${it.id}"
    style="--tag-bg:${pal.bg};--tag-accent:${pal.accent};--tag-text:${pal.text};--tag-dim:${pal.dim};animation-delay:${idx * 0.07}s">
    <div class="tag-deco">${icon}</div>
    ${it.image ? `<img class="photo" src="${esc(it.image)}" alt="" loading="lazy">` : ""}
    <h3>${esc(it.name)}</h3>
    ${hasDetails ? `<div class="tag-details"><div class="tag-details-inner">
      ${it.price ? `<div class="tag-detail"><span class="tag-label">Approx. cost</span><span class="tag-value">${esc(it.price)}</span></div>` : ""}
      ${it.note ? `<div class="tag-detail"><span class="tag-label">Notes</span><span class="tag-value">${esc(it.note)}</span></div>` : ""}
      ${url ? `<div class="tag-detail"><span class="tag-label">Link</span><a class="tag-link" href="${esc(url)}" target="_blank" rel="noopener">${esc(host)} &#8599;</a></div>` : ""}
    </div></div>` : ""}
    ${hasDetails ? `<div class="tag-hint">Tap for details</div>` : ""}
    <div class="actions">
      <button class="btn btn-tag-action" data-act="edit-lib" data-id="${it.id}">Edit</button>
      <button class="btn btn-tag-action" data-act="del-lib" data-id="${it.id}">Remove</button>
    </div>
  </article>`;
}

function openLibraryModal(existing) {
  const editing = !!existing;
  let image = existing?.image || "";

  const close = openModal(`
    <h2 id="mt">${editing ? "Edit wish" : "Add a wish"}</h2>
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
      <textarea id="f-note" maxlength="300" placeholder="Size M, any colour">${esc(existing?.note)}</textarea></label>
    <p class="err" id="f-err"></p>
    <div class="foot">
      <button class="btn btn-ghost" id="f-cancel">Cancel</button>
      <button class="btn btn-crimson" id="f-save">${editing ? "Save changes" : "Add to library"}</button>
    </div>
  `, { label: "mt" });

  document.getElementById("f-cancel").onclick = close;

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
        await updateDoc(doc(db, "users", S.user.uid, "library", existing.id), data);
      } else {
        await addDoc(collection(db, "users", S.user.uid, "library"), { ...data, createdAt: serverTimestamp() });
      }
      close();
      toast(editing ? "Changes saved" : "Added to your library");
    } catch (e) {
      document.getElementById("f-err").textContent = "That didn't save. Check your connection.";
      btn.disabled = false;
      console.error(e);
    }
  };
}
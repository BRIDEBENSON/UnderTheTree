/* modals.js — Modal / sheet system with focus trap */

const $modal = () => document.getElementById("modal-root");

/** Open a modal with the given inner HTML. Returns a close function. */
export function openModal(innerHtml, opts = {}) {
  const root = $modal();
  root.innerHTML = `<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true"${opts.label ? ` aria-labelledby="${opts.label}"` : ""}>${innerHtml}</div></div>`;

  const sheet = root.querySelector(".sheet");
  const close = () => {
    root.innerHTML = "";
    if (opts.onClose) opts.onClose();
  };

  // Backdrop click
  root.querySelector(".scrim").addEventListener("click", e => {
    if (e.target.id === "scrim") close();
  });

  // Escape key
  const onKey = e => {
    if (e.key === "Escape") { close(); document.removeEventListener("keydown", onKey); }
    // Focus trap
    if (e.key === "Tab") {
      const focusable = sheet.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  document.addEventListener("keydown", onKey);

  // Auto-focus first input
  const firstInput = sheet.querySelector("input, textarea, select");
  if (firstInput) setTimeout(() => firstInput.focus(), 50);

  return close;
}

/** Close any open modal */
export function closeModal() {
  const root = $modal();
  if (root) root.innerHTML = "";
}
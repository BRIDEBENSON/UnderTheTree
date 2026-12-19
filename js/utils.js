/* utils.js — Shared utilities */

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape HTML special characters */
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ESC_MAP[c]);

/** Validate and return a safe http(s) URL, or empty string */
export const safeUrl = u => {
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ""; }
  catch { return ""; }
};

/** Extract initials from a name */
export const initials = n =>
  (n || "?").trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();

/** Format a Date as "25 December" */
export const fmtDate = d =>
  d.toLocaleDateString(undefined, { day: "numeric", month: "long" });

/** Compress an image file to a JPEG data URI (max dimension default 640px) */
export function shrink(file, max = 640) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * s;
      c.height = img.height * s;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.72));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  });
}

/** Generate a random join code (6 chars, no ambiguous chars 0/O/1/I) */
export function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const arr = crypto.getRandomValues(new Uint8Array(6));
  for (let i = 0; i < 6; i++) code += chars[arr[i] % chars.length];
  return code;
}

/** Avatar colors */
export const COLORS = ["#c2233c", "#2e7d5b", "#d08a1c", "#3d6db5", "#8a4fb0", "#b5523d"];

/** Get value from a form field, trimmed */
export const val = id => document.getElementById(id)?.value.trim() ?? "";
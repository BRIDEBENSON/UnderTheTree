/* snow.js — Snowfall canvas animation */

export function startSnow() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.getElementById("snow");
  if (!c) return;
  const x = c.getContext("2d");
  let W, H, flakes;

  const size = () => {
    W = c.width = innerWidth * devicePixelRatio;
    H = c.height = innerHeight * devicePixelRatio;
    flakes = Array.from(
      { length: Math.min(90, Math.floor(innerWidth / 10)) },
      () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: (Math.random() * 2 + 0.6) * devicePixelRatio,
        s: Math.random() * 0.5 + 0.25,
        d: Math.random() * 6.28
      })
    );
  };

  size();
  addEventListener("resize", size);

  (function loop() {
    x.clearRect(0, 0, W, H);
    x.fillStyle = "rgba(255,255,255,.75)";
    for (const f of flakes) {
      f.y += f.s * devicePixelRatio;
      f.d += 0.01;
      f.x += Math.sin(f.d) * 0.3 * devicePixelRatio;
      if (f.y > H) { f.y = -5; f.x = Math.random() * W; }
      x.beginPath();
      x.arc(f.x, f.y, f.r, 0, 6.28);
      x.fill();
    }
    requestAnimationFrame(loop);
  })();
}
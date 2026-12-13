/* SL NexCart — snow effect (standalone, no dependencies).
   Subtle canvas snow overlay on every page.
   Disable: visit with ?snow=0 (remembered in localStorage). */
(function () {
  "use strict";

  var KEY = "slnx_snow";
  try {
    if (new URLSearchParams(window.location.search).get("snow") === "0") {
      try { localStorage.setItem(KEY, "0"); } catch (e) { /* ignore */ }
      return;
    }
    if (localStorage.getItem(KEY) === "0") return;
  } catch (e) { /* private mode — keep snow on */ }

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var canvas = document.createElement("canvas");
  canvas.id = "slnx-snow";
  canvas.setAttribute("aria-hidden", "true");
  var style = document.createElement("style");
  style.textContent =
    "#slnx-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;" +
    "z-index:9998;opacity:0;transition:opacity 1.2s ease}" +
    "body.slnx-snow-on #slnx-snow{opacity:.9}";
  document.head.appendChild(style);
  document.body.appendChild(canvas);

  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var flakes = [];
  var W = 0, H = 0;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);

  function size() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function targetCount() {
    var n = Math.floor(W / 16);
    if (n < 24) n = 24;
    if (n > 90) n = 90;
    return n;
  }

  function makeFlake(fromTop) {
    return {
      x: Math.random() * W,
      y: fromTop ? -10 - Math.random() * 20 : Math.random() * H,
      r: 0.6 + Math.random() * 2.0,
      a: 0.35 + Math.random() * 0.55,
      vy: 0.35 + Math.random() * 0.9,
      sway: 6 + Math.random() * 22,
      phase: Math.random() * Math.PI * 2
    };
  }

  function fill() {
    while (flakes.length < targetCount()) flakes.push(makeFlake(false));
    while (flakes.length > targetCount()) flakes.pop();
  }

  var t = 0;
  function frame() {
    t += 0.016;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy;
      f.x += Math.sin(t + f.phase) * f.sway * 0.016;
      if (f.y > H + 12) flakes[i] = makeFlake(true);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255," + f.a.toFixed(2) + ")";
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  function resize() {
    size();
    fill();
  }

  size();
  fill();
  window.addEventListener("resize", resize);
  document.body.classList.add("slnx-snow-on");
  requestAnimationFrame(frame);
})();

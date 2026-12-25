/* The clock's drawing (2D): one piece at a time, as large as the screen allows, on a textured wall of its own, for
   its minute of every hour. The other pieces are a ring of dots round it, bracketed by family; a finger or a
   mouse on the ring opens them. */
const TAU = Math.PI * 2;
/* s: { min, prev, k: 0..1 how far the new piece has come in, dir: 1 or -1, soft: the old one fades out before it fades in, as under a drag, and doesn't sweep, sec: 0..60, now: the real minute,
        open: 0..1 how far the ring is open, at: the minute under the finger (a fraction),
        beat: 0..1 the handle calls, hand: draw a hand that shows what to do ("mouse" or "touch") }
   v: { n: pieces, wall(): paints the whole wall, fam: [{ n: name, a, b: its first and last minute }], names: room for them, cell(m): [x, y] in the sheet of small pictures, sheet, pic(m) } */
function drawClock(g, box, s, v) {
  const { W, H, x: cx, y: cy, R } = box, up = -TAU / 4;
  const rc = (R - 13) * (1 - 0.2 * s.open);
  const face = m => {
    if (m < v.n) {
      g.save(); g.fillStyle = "#000"; g.beginPath(); g.arc(cx, cy, rc, 0, TAU); g.fill(); g.clip();
      const p = v.pic(m), c = v.cell(m);
      if (p) g.drawImage(p, cx - rc, cy - rc, rc * 2, rc * 2);
      else if (v.sheet) g.drawImage(v.sheet, c[0], c[1], 256, 256, cx - rc, cy - rc, rc * 2, rc * 2);
      g.restore();
    } else {            // an empty hook
      g.save(); g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = 1.5; g.setLineDash([3, 7]); g.beginPath(); g.arc(cx, cy, rc - 1, 0, TAU); g.stroke(); g.restore();
      const ny = cy - rc * 0.5;
      g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(cx + 6, ny + 9, 9, 4, 0.7, 0, TAU); g.fill();
      g.fillStyle = "#4c4b48"; g.beginPath(); g.arc(cx, ny, 6, 0, TAU); g.fill();
      g.fillStyle = "#dedbd5"; g.beginPath(); g.arc(cx - 1.8, ny - 1.8, 2, 0, TAU); g.fill();
    }
  };
  // one wall, whatever hangs on it: its paint and material change by themselves, slowly
  v.wall();
  const there = Math.min(1, (s.min < v.n ? s.k : 0) + (s.prev < v.n ? 1 - s.k : 0));
  if (there > 0) { g.save(); g.globalAlpha = there; const y = cy + rc * 0.07, d = g.createRadialGradient(cx, y, rc * 0.88, cx, y, rc * 1.14); d.addColorStop(0, "rgba(0,0,0,.5)"); d.addColorStop(.45, "rgba(0,0,0,.24)"); d.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = d; g.beginPath(); g.arc(cx, y, rc * 1.14, 0, TAU); g.fill(); g.fillStyle = "#000"; g.beginPath(); g.arc(cx, cy, rc - 1, 0, TAU); g.fill(); g.restore(); }      // painted, as a blurred shadow is costly every frame
  if (s.k < 1) {
    if (s.soft || s.min >= v.n || s.prev >= v.n) { const out = s.k < .5; g.save(); g.globalAlpha = Math.abs(1 - 2 * s.k); face(out ? s.prev : s.min); g.restore(); }       // out, then in
    else { face(s.prev); g.save(); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, W + H, up, up + s.dir * s.k * TAU, s.dir < 0); g.closePath(); g.clip(); face(s.min); g.restore(); }        // a minute's new piece sweeps in over the old one as a hand would
  } else face(s.min);
  // the seconds, while the piece on show is this minute's
  if (s.min === s.now && s.open < 0.5) {
    g.globalAlpha = 1 - s.open * 2; g.strokeStyle = "#000"; g.lineWidth = 2.5; g.lineCap = "round";
    g.beginPath(); g.arc(cx, cy, rc + 4.5, up, up + Math.max(0.001, s.sec / 60) * TAU); g.stroke(); g.globalAlpha = 1;
  }
  // the ring: dots at rest; under a finger the pieces themselves, largest where the finger is
  const o = s.open, at = s.at, q = [];
  let all = 0;
  for (let m = 0; m < 60; m++) { let d = Math.abs(m - at); d = Math.min(d, 60 - d); const r = R * (0.024 + 0.105 * Math.exp(-((d / 2.1) ** 2))); q.push(r); all += r * 2; }
  const ring = R - 15 * o, spare = Math.max(0, (TAU * ring - all) / 60), pos = [];
  let a = 0; for (let m = 0; m < 60; m++) { a += (q[m] + spare / 2) / ring; pos.push(a); a += (q[m] + spare / 2) / ring; }
  const f = Math.floor(at) % 60, turn = up + at / 60 * TAU - (pos[f] + (at - Math.floor(at)) * (((pos[(f + 1) % 60] - pos[f]) + TAU) % TAU));
  const A = q.map((_, m) => { const rest = up + m / 60 * TAU; let dA = (pos[m] + turn - rest) % TAU; if (dA > Math.PI) dA -= TAU; if (dA < -Math.PI) dA += TAU; return rest + dA * o; });
  const rr = R + (ring - R) * o, half = m => (0.4 * TAU / 60) * (1 - o) + (q[m] / ring + spare / ring * .3) * o, arcs = R + 14;
  // the families: a bracket round each, and its name where there is room; the one you are in, heavier
  const spans = v.fam.map(f => { const a = A[f.a] - half(f.a); let b = A[f.b] + half(f.b); while (b < a) b += TAU; return { n: f.n, a, b, here: s.min >= f.a && s.min <= f.b }; });
  g.lineCap = "round";
  for (const f of spans) { g.strokeStyle = f.here ? "#000" : "rgba(0,0,0,.42)"; g.lineWidth = f.here ? 5 : 2; g.beginPath(); g.arc(cx, cy, arcs, f.a + .01, Math.max(f.a + .02, f.b - .01)); g.stroke(); }
  if (v.names) {
    g.textAlign = "center"; g.textBaseline = "middle"; const taken = [];
    for (const f of [...spans].sort((x, y) => y.here - x.here)) {
      g.font = `${f.here ? 800 : 600} ${f.here ? 17 : 13.5}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      const rad = arcs + (f.here ? 22 : 15), wide = g.measureText(f.n).width / rad, mid = (f.a + f.b) / 2; if (!f.here && wide > f.b - f.a) continue;
      const gap = x => { let d = Math.abs(x - mid) % TAU; return Math.min(d, TAU - d); }; if (taken.some(t => gap(t.mid) < (t.wide + wide) / 2 + .05)) continue; taken.push({ mid, wide });
      const under = Math.sin(mid) > 0.15, dir = under ? -1 : 1; let p = mid - dir * wide / 2; g.fillStyle = f.here ? "#000" : "rgba(0,0,0,.85)";
      for (const ch of f.n) { const w = g.measureText(ch).width / rad, at = p + dir * w / 2; g.save(); g.translate(cx + Math.cos(at) * rad, cy + Math.sin(at) * rad); g.rotate(at + (under ? -TAU / 4 : TAU / 4)); g.fillText(ch, 0, 0); g.restore(); p += dir * w; }
    }
  }
  // the track the handle runs in
  g.strokeStyle = "rgba(255,255,255,.42)"; g.lineWidth = 15 + 12 * o; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke();
  const order = [...q.keys()].sort((x, y) => q[x] - q[y]);
  for (const m of order) {
    const here = m === s.min, r0 = here ? 5 : m === s.now ? 3.6 : 2.3, r = r0 + (q[m] - r0) * o, X = cx + Math.cos(A[m]) * rr, Y = cy + Math.sin(A[m]) * rr;
    if (here) continue;
    if (m >= v.n || o < 0.12) {
      g.beginPath(); g.arc(X, Y, r, 0, TAU);
      if (m >= v.n) { g.strokeStyle = "#000"; g.lineWidth = 1.2; g.stroke(); } else { g.fillStyle = here || m === s.now ? "#000" : "rgba(0,0,0,.6)"; g.fill(); }
      continue;
    }
    g.fillStyle = "#000"; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill();
    if (v.sheet) { const c = v.cell(m); g.save(); g.clip(); g.drawImage(v.sheet, c[0], c[1], 256, 256, X - r, Y - r, r * 2, r * 2); g.restore(); }
  }
  // the handle, always there: a red grip on the track with an arrow each way; opened, it holds the piece itself
  const ka = A[s.min], kx = cx + Math.cos(ka) * rr, ky = cy + Math.sin(ka) * rr, big = v.grip, kr = q[s.min] * o, kw = Math.max(big, kr + 24 * o + big * .35 * o), kh = big * .56;
  if (!g.roundRect) g.roundRect = (x, y, w, h, r) => { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };      // Safari before 16, Firefox before 112
  const pill = (w, h) => { g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, h); };
  g.save(); g.translate(kx, ky); g.rotate(ka + TAU / 4);
  if (s.beat) for (const b of [s.beat, (s.beat + .5) % 1]) { g.globalAlpha = .85 * (1 - b); g.strokeStyle = "#c92f16"; g.lineWidth = 5; pill(kw + 34 * b, kh + 34 * b); g.stroke(); }
  g.globalAlpha = 1; g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = "#c92f16"; pill(kw, kh); g.fill(); g.shadowColor = "transparent"; g.strokeStyle = "#fff"; g.lineWidth = 3.5; g.stroke();
  g.lineWidth = 4.5; g.lineJoin = g.lineCap = "round"; const t = kh * .36; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * (kw - t * 2.7), -t); g.lineTo(d * (kw - t * 1.6), 0); g.lineTo(d * (kw - t * 2.7), t); g.stroke(); }
  if (o < .6) { g.globalAlpha = 1 - o / .6; g.fillStyle = "#fff"; for (const d of [-1, 0, 1]) { g.beginPath(); g.roundRect(d * 7 - 1.6, -t * .95, 3.2, t * 1.9, 1.6); g.fill(); } }
  g.restore();
  if (kr > 6) { g.save(); g.beginPath(); g.arc(kx, ky, kr, 0, TAU); g.fillStyle = "#000"; g.fill(); g.save(); g.clip(); if (s.min < v.n && v.sheet) { const c = v.cell(s.min); g.drawImage(v.sheet, c[0], c[1], 256, 256, kx - kr, ky - kr, kr * 2, kr * 2); } g.restore(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); g.restore(); }
  if (s.hand === "touch") { g.fillStyle = "rgba(255,255,255,.5)"; g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 2; g.beginPath(); g.arc(kx, ky, 24, 0, TAU); g.fill(); g.stroke(); }
  else if (s.hand) { g.save(); g.translate(kx + 6, ky + 8); g.scale(2, 2); g.beginPath(); for (const [i, p] of [[0, 0], [0, 17], [4, 13.4], [6.9, 19.6], [9.7, 18.3], [6.9, 12.2], [12.2, 12.2]].entries()) i ? g.lineTo(...p) : g.moveTo(...p); g.closePath(); g.fillStyle = "#000"; g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.lineJoin = "round"; g.fill(); g.stroke(); g.restore(); }
  return { cx, cy, R, rc, kx, ky, ka, spot: m => [cx + Math.cos(A[m]) * rr, cy + Math.sin(A[m]) * rr, q[m] * o] };
}
if (typeof module !== "undefined") module.exports = { drawClock };

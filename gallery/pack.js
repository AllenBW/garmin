/* The hang: where every piece goes on the wall, worked out for the shape of the visitor's screen, so the
   whole wall fills a phone or a desk and a new listing hangs itself. Sizes are in units of wall; a piece's
   own radius comes with it. Families keep together, in the page's order; the useful ones
   (`shelf`) stand on a shelf at hand height. The same screen always gives the same wall. */
function hangWall(items, families, aspect) {
  const GAP = 0.1;
  const art = items.filter(i => !i.shelf), shelf = items.filter(i => i.shelf);
  const area = q => q.reduce((s, i) => s + Math.PI * (i.r + GAP / 2) ** 2, 0) / 0.69;
  const rowsFor = w => Math.max(1, Math.ceil(shelf.reduce((s, i) => s + 2 * i.r + 0.1, 0) / (w - 0.2)));
  const step = 2 * Math.max(0, ...shelf.map(i => i.r)) + 0.3;
  // the width that makes the wall the shape of the screen
  let w = 8;
  for (let k = 0; k < 40; k++) {
    const h = area(art) / w + rowsFor(w) * step + 0.5;
    w = Math.max(5, w * Math.pow(aspect / (w / h), 0.3));
  }
  const H = area(art) / w;
  // each family's part of the wall: rows of families, in order, each as wide as its work
  const fams = families.map(id => ({ id, a: area(art.filter(i => i.f === id)) })).filter(f => f.a);
  const total = fams.reduce((s, f) => s + f.a, 0);
  let best = null;
  for (let n = 1; n <= fams.length; n++) {
    const rows = [[]]; let filled = 0;
    for (const f of fams) {
      if (rows[rows.length - 1].length && filled + f.a / 2 > total * rows.length / n && rows.length < n) rows.push([]);
      rows[rows.length - 1].push(f); filled += f.a;
    }
    let y = 0, bad = 0; const at = {};
    for (const row of rows) {
      const s = row.reduce((t, f) => t + f.a, 0), h = H * s / total; let x = 0;
      for (const f of row) { const fw = w * f.a / s; at[f.id] = [x + fw / 2, y + h / 2, fw, h]; bad += Math.max(fw / h, h / fw) * f.a; x += fw; }
      y += h;
    }
    if (!best || bad < best.bad) best = { bad, at };
  }
  // settle: every piece drawn to its family's middle and pushed off its neighbours
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const p = art.map(i => {
    const [cx, cy, fw, fh] = best.at[i.f], pro = i.p && art.some(j => j.f === i.f && !j.p);
    const tx = cx, ty = cy + (pro ? fh * 0.3 : -fh * 0.08);       // a family's Pros hang together, below it
    return { id: i.id, r: i.r, tx, ty, x: tx + rnd() * fw * 0.5, y: ty + rnd() * fh * 0.3 };
  });
  const N = 1400;
  for (let t = 0; t < N; t++) {
    const pull = t < N * 0.8 ? 0.03 * (1 - t / N) + 0.002 : 0;
    for (const a of p) { a.x += (a.tx - a.x) * pull; a.y += (a.ty - a.y) * pull; }
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const a = p[i], b = p[j], dx = a.x - b.x, dy = a.y - b.y, far = a.r + b.r + GAP, dd = dx * dx + dy * dy;
      if (dd < far * far) { const d = Math.sqrt(dd) || 1e-6, o = far - d; const m = a.r * a.r / (a.r * a.r + b.r * b.r), k = 0.5 * o / d; a.x += dx * k * (1 - m); a.y += dy * k * (1 - m); b.x -= dx * k * m; b.y -= dy * k * m; }
    }
    for (const a of p) { a.x = Math.min(w - a.r - 0.08, Math.max(a.r + 0.08, a.x)); a.y = Math.max(a.r + 0.1, a.y); if (t < N * 0.8) a.y = Math.min(Math.max(a.r + 0.1, H - a.r), a.y); }
  }
  let y = Math.max(...p.map(a => a.y + a.r)) + 0.16;
  // the shelf
  const n = rowsFor(w), shelves = [], per = Math.ceil(shelf.length / n);
  for (let k = 0; k < n; k++) {
    const row = shelf.slice(k * per, (k + 1) * per), gap = (w - row.reduce((s, i) => s + 2 * i.r, 0)) / (row.length + 0.4);
    let x = gap * 0.7; y += step - 0.04;
    for (const i of row) { p.push({ id: i.id, r: i.r, x: x + i.r, y: y - i.r, shelf: true }); x += 2 * i.r + gap; }
    shelves.push(y); y += 0.04;
  }
  return { w, h: y + 0.42, shelves, p: p.map(({ id, r, x, y, shelf }) => ({ id, r, x, y, shelf: !!shelf })) };
}
if (typeof module !== "undefined") module.exports = { hangWall };

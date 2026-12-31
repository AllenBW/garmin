/* The gallery: the wall (how far away you stand is the only control), the building (a room for each family) and
   the clock (one piece a minute), over the same pieces the catalogue lists. The pieces, their words, prices and store links are the page's own data
   (#pieces). Without this script, or without WebGL for the wall, the
   catalogue is the page. */
{
if (window.galleryGone) throw Error("the gallery's scripts did not all come: the list is the page");      // one of the others failed and the page said so (noGallery); begun all the same, this took the page back and left it at the top
const $ = i => document.getElementById(i), root = document.documentElement;
const DATA = JSON.parse($("pieces").textContent), FACES = DATA.faces;
/* the sheet of small pictures (gallery/all.webp) is square, this many across and down: tools/site_film.py adds to it as
   the pieces come to more than it holds, and the sheet stays the size it is */
const ACROSS = DATA.across || 8;
const stage = $("stage"), card = $("label"), bar = $("controls"), oclock = $("oclock"), cue = $("cue");
const HOOKS = { "+soon": { id: "+soon", f: "next", n: "Coming soon", s: "Soon", d: DATA.soon, u: "#soon", go: "What’s coming", w: "#e9e7e1", r: .42 },
                "+ideas": { id: "+ideas", f: "next", n: "What should be next?", s: "Ideas", d: "Tap an idea or add yours", u: "#ideas", go: "Ideas", w: "#e9e7e1", r: .42 } };
const piece = { ...HOOKS }; for (const f of FACES) piece[f.id] = f;
const family = Object.fromEntries(DATA.families.map(f => [f.id, f])), isNew = f => f && f.when === DATA.families[0].when;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let paused = calm.matches;
try { const m = localStorage.getItem("motion"); if (m) paused = m === "off"; } catch (e) {}
if (calm.matches) paused = true;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
/* every step from one place to another: off at once, and soft only where it lands. (Eased at both ends, and a second and a
   half long, a press was answered late: the owner, 2026-12-28, "It needs to be very fast and very snappy") */
const quick = k => 1 - Math.pow(1 - k, 3);
const el = (tag, props = {}, ...kids) => { const { aria, ...p } = props, e = Object.assign(document.createElement(tag), p); if (aria) e.setAttribute("aria-label", aria); e.append(...kids); return e; };
const W = () => stage.clientWidth, H = () => stage.clientHeight;
/* A large, dense screen has eight million points, and a drawing costs memory for each, several times over: no view
   draws more than most (millions; less for the building, which smooths its edges by drawing each point four times) */
const dpr = (most = 4.2) => Math.min(2, window.devicePixelRatio || 1, Math.max(.55, Math.sqrt(most * 1e6 / Math.max(1, W() * H()))));
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
/* where a piece goes on this screen: between the places above and its label below or, on a wide screen, beside */
const broad = () => W() > H() && (W() >= 900 || H() < 560);      // room beside the piece for its label: a computer, or a phone on its side
function room() {
  const w = W(), h = H(), top = ways() + (broad() ? 11 : 8);
  if (broad()) { const left = Math.min(460, w * .48), free = h - top - 31; return { wide: true, x: left + (w - left) / 2, y: h < 560 ? h / 2 : top + free / 2, size: Math.max(150, Math.min(h < 560 ? h - 24 : free, w - left - 40)) }; }
  const free = h - top - 194; return { wide: false, x: w / 2, y: top + free / 2, size: Math.max(150, Math.min(w * .93, free)) };
}
/* where the ways to look end, measured once for each size of screen: nothing hangs under them. The styles have it as
   --ways. A phone on its side has them beside its piece, not above it, and its views keep places of their own */
let measured = "", ends = 0;
function ways() { const k = W() + "x" + H(); if (k !== measured && W()) { measured = k; const n = $("places"); ends = n.offsetTop + n.offsetHeight; root.style.setProperty("--ways", ends + "px"); } return ends; }
const wallTop = () => broad() && H() < 560 ? 63 : ways() + 6;

/* the wall behind a piece: its family's paint and material. A sheet of it is this many
   pixels, and it lies the same on the wall and on the clock, so going from one to the other the piece and its wall
   stay put. BIG: a material that is one large sheet behind the piece */
const PAPER = .4, BIG = { sky: 5.2, seasons: 5.2 }, paperOf = p => (family[p.f] || {}).t || "plaster", sheetOf = t => clamp(room().size * .6, 250, 420) * (BIG[t] || 1);

/* What to do here, said until it has been done once: words beside the thing itself */
const tip = $("tip"), mouse = !matchMedia("(pointer: coarse)").matches;
const hint = {
  known: {}, seen(k) { if (this.known[k]) return true; try { return !!sessionStorage.getItem("did-" + k); } catch (e) { return false; } },
  say(k, words) { if (this.seen(k)) return; if (tip.textContent !== words) tip.textContent = words; tip.hidden = false; },
  at(x, y) { tip.style.left = x + "px"; tip.style.top = y + "px"; },
  done(k) { this.known[k] = true; tip.hidden = true; try { sessionStorage.setItem("did-" + k, "1"); } catch (e) {} } };

/* pictures and films, read whole and once */
/* a file of the gallery's own is asked for by its version, so a new page never reads an old sheet,
   whose small pictures stood in other places */
const versed = u => u + (DATA.v && DATA.v[u] ? "?v=" + DATA.v[u] : "");
const got = {}, own = u => got[u] || (got[u] = (async () => { try { const r = await fetch(versed(u)); if (!r.ok) throw 0; return URL.createObjectURL(await r.blob()); } catch (e) { return u; } })());
const pics = {};
function pic(u, then) {
  let p = pics[u];
  if (!p) { p = pics[u] = { img: new Image(), ok: false, then: [], tries: 0 }; const load = () => own(u).then(v => p.img.src = v); p.img.onload = () => { p.ok = true; p.then.splice(0).forEach(f => f(p.img)); }; p.img.onerror = () => { delete got[u]; if (p.tries < 5) setTimeout(load, 1000 * 2 ** p.tries++); }; load(); }
  if (then) p.ok ? then(p.img) : p.then.push(then);
  return p.ok ? p.img : null;
}
/* A picture unpacked before it is wanted, off to the side. Drawn from the picture itself, each was unpacked as it was first
   drawn, and a turn of Sixty's ring stood still for it. It takes room (0.8 MB a face), so it is let go of when it is passed */
const bits = {};
function bit(u) {
  let b = bits[u];
  if (!b) { b = bits[u] = {}; own(u).then(v => fetch(v)).then(r => r.blob()).then(createImageBitmap).then(i => { if (b.gone) i.close(); else b.i = i; }).catch(() => { b.bad = true; }); }
  return b.i || (b.bad ? pic(u) : null);
}
const unbit = u => { const b = bits[u]; if (b) { b.gone = true; if (b.i) b.i.close(); delete bits[u]; } };
const films = {}, asked = {}, shot = v => Math.floor(v.currentTime * 15); let playing = [];
const start = v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
function film(ids) {
  const t = performance.now(); ids = paused || document.hidden ? [] : ids.filter(i => piece[i] && piece[i].v).slice(0, 3);
  for (const i in asked) if (!ids.includes(i)) delete asked[i];
  ids = ids.filter(i => { if (films[i]) return true; asked[i] = asked[i] || t; if (pic("faces/" + i + ".webp") && pic("gallery/all.webp") && t - asked[i] > 300) return true; now.touch(); return false; });
  for (const i of playing) if (!ids.includes(i)) films[i].pause();
  for (const i of ids) {
    let v = films[i];
    if (!v) {
      v = films[i] = document.createElement("video"); v.muted = v.loop = v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      own("films/" + i + ".mp4").then(u => { if (v.gone) return; v.src = u; if (playing.includes(i) && !paused) start(v); });
    } else if (v.src && v.paused && !playing.includes(i)) start(v);
  }
  playing = ids; for (const i of ids) films[i].used = performance.now();
  /* a film put down is let go of soon after: each one kept holds a decoder and its frames */
  const idle = Object.keys(films).filter(i => !ids.includes(i)).sort((a, b) => (films[a].used || 0) - (films[b].used || 0));
  for (const i of idle.slice(0, Math.max(0, idle.length - 2))) { const v = films[i]; delete films[i]; v.gone = true; for (const f of v.free || []) f(); v.pause(); v.removeAttribute("src"); v.load(); }
}
const live = i => { const v = films[i]; return !paused && v && v.readyState >= 2 && v.videoWidth ? v : null; };

/* the label beside a piece: its name, the listing's own line, and the way to the store */
let shown;
function label(id, meta, plain) {
  const key = id ? id + meta : plain ? plain.n : null; if (key === shown) return; shown = key;
  card.replaceChildren(); card.hidden = !key; if (!key) return;
  const f = id ? piece[id] : plain, words = el("div", {}, el("h2", { textContent: f.n }));
  if (f.d) words.append(el("p", { textContent: f.d.replace(/\.$/, "") + "." }));
  if (!id && plain.meta) meta = plain.meta;
  if (f.x) meta = meta ? `${meta}. ${f.x}` : f.x;
  if (meta) words.append(el("p", { className: "meta", textContent: meta }));
  card.append(words);
  if (f.u) { const out = f.u[0] !== "#", get = f.go || (f.p ? "Get it for " + f.p : "Get it free"); card.append(el("a", { className: "go", href: f.u }, get + " ", out ? el("small", { textContent: "Connect IQ store" }) : "")); if (out) card.lastChild.setAttribute("aria-label", `${f.n}: ${get} Connect IQ store`); }
  if (f.b) card.append(el("div", { className: "beside" }, el("p", { textContent: f.b.say }), el("a", { href: f.b.url, textContent: f.b.go })));      // what it has beside it that isn't on that store, a link of its own
}

/* Which piece the mouse is on: a ring round it and its name, at once and in every view. A finger has no hover: a tap
   goes straight to the piece, and its label says which it is */
const pick = {
  e: el("div", { id: "pick", hidden: true }, el("span")), was: "",
  on(id, x, y, rx, ry = rx, named = true) {
    const key = [id, Math.round(x * 2), Math.round(y * 2), Math.round(rx * 2), Math.round(ry * 2), named].join(); if (key === this.was) return; this.was = key;
    const e = this.e, s = e.style, n = e.firstChild; if (!e.isConnected) stage.append(e); s.width = 2 * rx + "px"; s.height = 2 * ry + "px"; s.transform = `translate(${x - rx}px,${y - ry}px)`; e.hidden = false;
    n.hidden = !named; if (named) { const half = piece[id].n.length * 4.4 + 20; n.textContent = piece[id].n; n.style.left = clamp(x, half, W() - half) - x + rx + "px"; n.classList.toggle("over", y + ry + 44 > H()); }
  },
  off() { if (this.was) { this.was = ""; this.e.hidden = true; } } };

/* a finger, two, a mouse, a wheel or keys */
function hands(c, h) {
  const at = new Map(); let moved = 0, first = null, pinch = 0, two = false;
  /* The other buttons of a mouse are not a press: where the button's release arrives a right-click went to the face
     under it, with the menu on top; where it doesn't (a Mac), the view then followed the bare mouse */
  c.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button) return; try { c.setPointerCapture(e.pointerId); } catch (_) {} at.set(e.pointerId, [e.offsetX, e.offsetY]); pinch = 0; if (at.size === 1) { moved = 0; two = false; first = [e.offsetX, e.offsetY]; h.down && h.down(e.offsetX, e.offsetY); } else two = true; });
  c.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse" && !e.buttons && at.has(e.pointerId)) return up(e);      // let go where we could not hear it
    const p = at.get(e.pointerId), x = e.offsetX, y = e.offsetY; if (!p) { if (!at.size && e.pointerType !== "touch" && h.hover) h.hover(x, y); return; }
    at.set(e.pointerId, [x, y]);
    if (at.size === 2) { const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && h.zoom) h.zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; moved = 99; return; }
    moved += Math.hypot(x - p[0], y - p[1]); if (moved > 6 && h.drag) h.drag(x - p[0], y - p[1], x, y);
  });
  /* two fingers, or a press the system took back, end where they are: read as a swipe (the last finger's place less the
     first one's start), a pinch that ended at a face slid on to its neighbour */
  const up = e => { if (!at.delete(e.pointerId) || at.size) return; const x = e.offsetX, y = e.offsetY, swipe = !two && e.type === "pointerup"; if (swipe && moved <= 6) h.tap && h.tap(x, y); h.up && h.up(swipe ? x - first[0] : 0, swipe ? y - first[1] : 0, moved > 6); };
  c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
  c.addEventListener("pointerleave", () => h.hover && h.hover(-1e4, -1e4));
  c.addEventListener("wheel", e => { e.preventDefault(); if (h.wheel && !e.ctrlKey) return h.wheel((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 18 : 1)); h.zoom && h.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 18 : 1), -120, 120) * .0032), e.offsetX, e.offsetY); }, { passive: false });
  c.addEventListener("keydown", e => { if (!e.ctrlKey && !e.metaKey && !e.altKey && h.key && h.key(e.key)) e.preventDefault(); });
}
const surface = name => { const c = el("canvas", { tabIndex: 0, aria: name }); c.setAttribute("role", "application"); stage.append(c); return c; };
const fit = c => { const w = Math.round(W() * dpr()), h = Math.round(H() * dpr()); if (c.width === w && c.height === h) return false; c.width = w; c.height = h; return true; };
/* the address says what is in view, so it can be sent to someone. Said once: a link pressed on the page changes the
   address a moment before we hear of it, and saying the old place again would undo it */
let said = null, turned = false;      // turned: the visitor has just chosen another view, so Back returns to this one
/* under: the address we stepped on from, when the step was ours (a face from the wall, Closer from Sixty or a room).
   Saying it again is going back to it: written over the top instead, the history held the same address twice, and Back
   did nothing once for every face looked at. quiet: that step back is ours, so it is not read as a new address */
let under = [], quiet = 0;
const address = h => {
  const push = turned || /^#face-/.test(h) && /^#(wall|family-)/.test(said), was = said; turned = false; if (h === said) return; said = h; if (location.hash === h) return;
  try { if (!push && under.length && h === under[under.length - 1]) { under.pop(); quiet = performance.now(); history.back(); } else if (push) { history.pushState(null, "", h); under.push(was); } else history.replaceState(null, "", h); } catch (e) {}
};
function motion() {
  const b = el("button", { id: "motion", type: "button" }), say = () => { root.classList.toggle("still", paused); b.textContent = paused ? "Play" : "Pause"; b.setAttribute("aria-label", paused ? "Play the moving faces" : "Pause the moving faces"); };
  b.onclick = () => { paused = !paused; try { localStorage.setItem("motion", paused ? "off" : "on"); } catch (e) {} say(); now && now.touch(); }; say(); return b;
}

/* ---------- the wall ---------- */
const wall = {
  make() {
    const c = this.c = surface("The wall of watch faces. Arrow keys go from piece to piece, minus steps back, plus walks closer.");
    const gl = c.getContext("webgl", { alpha: false, antialias: false }); if (!gl) { c.remove(); this.c = null; throw Error("no WebGL"); }
    c.addEventListener("webglcontextlost", e => { e.preventDefault(); c.remove(); this.c = null; this.S = null; const s = this.stood || this.kind, f = piece[this.focus].f, to = this.entry ? undefined : s === "wall" ? "all" : (s === "family" || s === "pros") && family[f] ? { family: f, pro: s === "pros" } : this.focus; if (now === this) setTimeout(() => { if (now === this) go(this, to); }, 300); });
    if (!this.rings) { this.rings = Object.keys(HOOKS).map(id => Object.assign(el("span", { className: "ring", textContent: HOOKS[id].s, hidden: true }), { id_: id })); for (const s of this.rings) { s.setAttribute("aria-hidden", "true"); stage.append(s); } }
    this.S = new WallScene(gl, {
      dirty: () => this.touch(), across: ACROSS,
      load: (u, s, then) => pic(u, im => { const k = document.createElement("canvas"); k.width = k.height = s; k.getContext("2d").drawImage(im, 0, 0, s, s); then(k); }),
      upload: (g, k) => { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, k); k.width = k.height = 0; } }, FACES.map(f => f.id));
    const wx = x => this.cam.x + (x - W() / 2) / this.cam.z, wy = y => this.cam.y + (y - H() / 2) / this.cam.z;
    hands(c, {
      hover: (x, y) => { this.mouse = x < -999 ? null : [x, y]; this.touch(); }, down: (x, y) => { this.hit = this.lent(x, y) || (this.up && this.up.k > .5 && this.aims(x, y).on ? this.up.id : null); this.drop(); },      // the face that has come forward, or its label: it is gone by the time the tap is heard
      drag: (dx, dy) => { if (this.entry) return; this.fly_ = this.stood = null; this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.keep(); this.touch(); },
      up: (dx, dy, dragged) => { if (this.entry) return this.leave(); if (!dragged) return; const p = this.near(), z = this.place(p, "piece").z;      // let go near a piece: it, or the next one the way you swiped
        if (this.cam.z > z * .55 && this.cam.z < z * 1.5) { let q = p; if (p.id === this.focus && Math.hypot(dx, dy) > 40) q = this.toward(-dx, -dy) || p; this.see(q, "piece", 350); } else { this.focus = p.id; this.touch(); } },
      zoom: (k, x, y) => { if (this.entry) return this.roll(); this.drop(); this.fly_ = this.stood = null; const X = wx(x), Y = wy(y), p = this.near(); this.cam.z = clamp(this.cam.z * k, this.place(p, "wall").z * .94, 60 * 454 / (2 * p.r)); this.cam.x = X - (x - W() / 2) / this.cam.z; this.cam.y = Y - (y - H() / 2) / this.cam.z; this.focus = this.near().id; this.keep(); this.touch(); },
      tap: (x, y) => { if (this.entry) return; const up = this.hit; this.hit = null; if (up) return this.see(this.at(up), "piece"); const X = wx(x), Y = wy(y), p = this.hang().p.find(p => Math.hypot(p.x - X, p.y - Y) < p.r); if (!p) return; if (p.id === this.focus && this.cam.z > this.place(p, "piece").z * .9) { if (p.id[0] !== "+") this.closer([X, Y]); } else this.see(p, "piece"); },
      key: k => { if (this.entry) { if (/^(Arrow|Enter| |-|\+|Escape)/.test(k)) { this.leave(); return true; } return false; } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (d) { const q = this.toward(...d); if (q) this.see(q, "piece", 400); return true; } if (k === "-" || k === "Escape") { this.back(); return true; } if (k === "+" || k === "=" || k === "Enter") { this.closer(); return true; } } });
  },
  /* The way in. You begin too close to see what it is, and there is one thing to do: a large button says it, the view
     leans back a little, once, and anything at all (a tap, a swipe, a scroll, a key) does it. The lean was a third of the
     screen, every four seconds, until you left; the owner, 2026-12-28: "That needs to be very subtle. It's way too long" */
  fresh() { const q = DATA.new, k = this.turn === undefined ? 0 : this.turn + 1; let n = k; if (this.turn === undefined) try { n = +(localStorage.getItem("came") || 0); localStorage.setItem("came", n + 1); } catch (e) {} this.turn = n; return q[n % q.length]; },
  leave() { this.leant = true; if (!this.fly_ || this.fly_.k > .8) this.back(); },
  /* a scroll on the way in is one step back: a trackpad goes on saying it for a second, and went on from the material to the piece */
  roll() { const t = performance.now(), on = t - (this.rolled || 0) < 220; this.rolled = t; if (!on) this.leave(); },
  cued(k) {
    const on = this.entry && (k === "dots" || k === "stuff"), words = k === "dots" ? "You’re standing too close." : "Still too close.";
    if (cue.hidden === !on && (!on || cue.said === words)) return;
    const had = cue.contains(document.activeElement); cue.said = words; cue.hidden = !on; if (!on) { if (had) this.c.focus({ preventScroll: true }); return; }
    cue.replaceChildren(el("h2", { textContent: words }), el("p", { textContent: k === "dots" ? "This is a Garmin watch face, dot by dot." : "Now you can see what it’s made of." }), el("button", { type: "button", className: this.leant ? "big" : "big once", textContent: "Step back", onclick: () => this.leave() }),
      el("button", { type: "button", className: "plain", textContent: `See all ${FACES.length}`, onclick: () => { this.entry = false; this.from = null; this.stepped = true; this.fly(this.place(this.at(this.focus), "wall"), 900, "wall"); } }));
    this.arrived = performance.now(); if (had) cue.querySelector(".big").focus({ preventScroll: true });
  },
  /* the hang for this screen's shape */
  hang() { const a = clamp((W() - 8) / (H() - wallTop() - 71), .5, 2.6), key = a.toFixed(2); if (this.key !== key) { this.key = key; this.H = hangWall([...FACES.filter(f => !f.shelf), ...DATA.shelf.map(i => piece[i]), ...Object.values(HOOKS)], [...DATA.families.map(f => f.id), "next"], a); } return this.H; },
  at(id) { return this.hang().p.find(p => p.id === id); },
  bounds(q) { return [Math.min(...q.map(p => p.x - p.r)), Math.max(...q.map(p => p.x + p.r)), Math.min(...q.map(p => p.y - p.r)), Math.max(...q.map(p => p.y + p.r))]; },
  group(id, pro) { const q = this.hang().p.filter(p => piece[p.id].f === id && (!pro || piece[p.id].p)); return q.length ? q : this.hang().p; },
  /* the places to stand, near to far: the screen's own dots, the material, the piece, its family, the whole wall */
  place(p, k) {
    const m = room(), h = this.hang(), centre = (x, y, z) => ({ x: x - (m.x - W() / 2) / z, y: y - (m.y - H() / 2) / z, z });
    if (k === "piece") return centre(p.x, p.y, m.size / (2 * p.r));
    if (k === "family" || k === "pros") { const [a, b, c, d] = this.bounds(this.group(piece[p.id].f, k === "pros")); const z = Math.min((m.wide ? W() - 500 : W() - 20) / (b - a), (m.wide ? H() < 560 ? H() - 110 : H() - ways() - 48 : H() - ways() - 216) / (d - c), m.size / (1.2 * p.r)); return centre((a + b) / 2, (c + d) / 2, z); }
    if (k === "wall") { const z = Math.min((W() - 8) / h.w, (H() - wallTop() - 71) / h.h); return { x: h.w / 2, y: h.h / 2 + (71 - wallTop()) / 2 / z, z }; }
    /* never nearer the piece's own stand than this: on a screen over 1150 high the piece stood as large as its material
       did, so the first step back went past "Still too close" and left the face cut off, its label on it */
    const e = piece[p.id].e || [0, 0], stuff = Math.max(3.9 * 454, m.size * 1.7); return { x: p.x + e[0] * p.r, y: p.y + e[1] * p.r, z: (k === "dots" ? Math.max(8.5 * 454, stuff * 1.8) : stuff) / (2 * p.r) };
  },
  near() { const m = room(), a = this.cam, far = this.place(this.hang().p[0], "wall").z * 2.2 > a.z, X = a.x + (far ? 0 : (m.x - W() / 2) / a.z), Y = a.y + (far ? 0 : (m.y - H() / 2) / a.z); let b = null, s = 1e9; for (const p of this.hang().p) { const d = Math.hypot(p.x - X, p.y - Y) - p.r; if (d < s) { s = d; b = p; } } return b; },
  toward(x, y) { const o = this.at(this.focus), l = Math.hypot(x, y); let b = null, s = 1e9; for (const p of this.hang().p) { if (p === o) continue; const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), c = (dx * x + dy * y) / (d * l); if (c < .45) continue; const v = d / (c * c); if (v < s) { s = v; b = p; } } return b; },
  see(p, k, ms = 600) { this.focus = p.id; this.fly(this.place(p, k), ms, k); },
  /* Rest the mouse on a piece, from far enough back to see several, and it comes to you: it swells a little at once,
     so you know it has noticed, and in two seconds it is large, with its label. It goes back when you move off it; on
     the way to its label it stays. No click, and the rest of the wall holds still */
  drop() { this.up = null; this.mouse = null; pick.off(); this.touch(); },
  lent(x, y) { const u = this.up; return u && u.d && Math.hypot(u.d.X - x, u.d.Y - y) < u.d.R ? u.id : null; },
  /* where the mouse is by the label: on it, and how far from its button */
  aims(x, y) { const go = card.hidden ? null : card.querySelector(".go"); if (!go) return { far: 1e9, on: false }; const o = this.c.getBoundingClientRect(), X = x + o.left, Y = y + o.top, b = go.getBoundingClientRect(), c = card.getBoundingClientRect(); return { far: Math.hypot(X - clamp(X, b.left, b.right), Y - clamp(Y, b.top, b.bottom)), on: X > c.left && X < c.right && Y > c.top && Y < c.bottom }; },
  /* Is the visitor on the way to the label's button? Getting nearer it, a moment ago at the latest; or resting on the
     label with no face beneath. Before, the first bare wall the mouse crossed took the label away, button and all */
  going(x, y, t, bare) { const u = this.up, a = this.aims(x, y); if (u.far === undefined) { u.far = a.far; u.left = t; u.aim = t - 60; } else if (a.far < u.far - 1) { u.far = a.far; u.aim = t; } u.rests = bare && a.on; return u.rests || t - u.aim < 140 && t - u.left < 2500; },
  lift(t, dt) {
    const a = this.cam, z = a.z, far = this.kind === "wall" || this.kind === "family"; if (this.fly_ || this.entry || !far && this.kind !== "piece") { this.up = null; pick.off(); return null; }
    const [x, y] = this.mouse || [-1e4, -1e4], over = this.mouse && this.hang().p.find(p => Math.hypot((p.x - a.x) * z + W() / 2 - x, (p.y - a.y) * z + H() / 2 - y) < p.r * z), ring = p => pick.on(p.id, (p.x - a.x) * z + W() / 2, (p.y - a.y) * z + H() / 2, p.r * z, undefined, far || p.id !== this.focus);
    if (!far) { this.up = null; this.c.style.cursor = over ? "pointer" : ""; over ? ring(over) : pick.off(); return null; }
    if (this.mouse) { const on = this.lent(x, y) || (over && over.id[0] !== "+" ? over.id : null), u = this.up;
      if (u && u.id === on) { u.off = false; u.far = undefined; } else if (u && !u.off && u.k > .5 && this.going(x, y, t, !on)) { if (!u.rests) this.touch(); } else if (on) this.up = { id: on, s: t, k: 0 }; else if (u) u.off = true; }
    if (!this.up || this.up.off) { this.c.style.cursor = over ? "pointer" : ""; over ? ring(over) : pick.off(); }
    const u = this.up; if (!u) return null;
    const s = (t - u.s) / 1000, want = u.off ? 0 : calm.matches ? +(s > 2) : s < .4 ? .1 * s / .4 : s < 1.5 ? .1 : 1; u.k = calm.matches ? want : mix(u.k, want, 1 - Math.exp(-dt * (want === 1 ? 5 : 8))); if (u.off && u.k < .01) { this.up = null; this.touch(); return null; }
    if (Math.abs(want - u.k) > .002 || s < 2.6) this.touch();
    const p = this.at(u.id), X = (p.x - a.x) * z + W() / 2, Y = (p.y - a.y) * z + H() / 2, r = p.r * z, big = Math.max(r * 1.25, Math.min(H() * .3, W() * .2, 230)), R = mix(r, big, u.k), top = wallTop() + 11 + R, low = H() - 18 - R, side = broad() && Y + R > H() - 250 ? 452 + R : 14 + R, in_ = clamp(u.k, 0, 1);
    u.d = { R, X: mix(X, clamp(X, Math.min(side, W() - 14 - R), W() - 14 - R), in_), Y: mix(Y, clamp(Y, Math.min(top, low), low), in_) };
    if (!u.off) pick.on(u.id, u.d.X, u.d.Y, u.d.R, undefined, u.k < .5);
    return { ...p, x: a.x + (u.d.X - W() / 2) / z, y: a.y + (u.d.Y - H() / 2) / z, r: R / z, shelf: p.shelf && u.k < .5, k: u.k };
  },
  fly(to, ms, k) { this.up = null; this.stood = k; this.fly_ = { a: { ...this.cam }, b: to, s: performance.now(), ms: calm.matches ? 0 : ms }; this.touch(); },
  /* a family as wide as a phone's wall is seen from as far as the wall is: stepping back from it must still let the others return */
  back() { const p = this.at(this.focus), z = (this.fly_ ? this.fly_.b : this.cam).z; this.stepped = true; for (const k of ["stuff", "piece", "family", "wall"]) { const s = this.place(p, k); if (s.z >= z * .93 && !(k === "wall" && (this.stood === "family" || this.stood === "pros"))) continue; if (k === "piece" && this.entry && this.from) return go(...this.from); return this.fly(s, 600, k); } },
  closer(at) { const p = this.at(this.focus), z = (this.fly_ ? this.fly_.b : this.cam).z; for (const k of ["family", "piece", "stuff", "dots"]) { if (p.id[0] === "+" && k !== "piece" && k !== "family") return; const s = this.place(p, k); if (s.z > z * 1.07) { if (at && k !== "piece") { s.x = at[0]; s.y = at[1]; } return this.fly(s, 600, k); } } },
  keep() { const h = this.hang(); this.cam.x = clamp(this.cam.x, 0, h.w); this.cam.y = clamp(this.cam.y, 0, h.h); },
  touch() { this.dirty = true; },
  /* put away, a view gives back the memory its picture took */
  rest() { this.fly_ = null; this.size = false; this.c.width = this.c.height = 1; for (const s of this.rings) s.hidden = true; if (this.S) this.S.trim(4); },
  /* arg: nothing (nose to the first piece), "all", { family, pro } or a piece's id; near: at its material */
  show(arg, near) {
    this.bBack = el("button", { type: "button", className: "main", textContent: "Step back", onclick: () => this.back() });
    this.bNear = el("button", { type: "button", textContent: "Closer", onclick: () => this.closer() });
    bar.append(this.bBack, this.bNear, motion());
    const first = DATA.new[0]; if (arg) { this.entry = false; this.fly_ = null; }      // a flight under way ended where it was going, whatever the address now said
    if (arg === "all") { this.focus = this.focus || first; this.cam = this.place(this.at(this.focus), this.stood = "wall"); this.stepped = true; }
    else if (arg && arg.family) { const q = this.group(arg.family, arg.pro); this.focus = q.reduce((a, b) => b.r > a.r ? b : a).id; this.cam = this.place(this.at(this.focus), this.stood = arg.pro ? "pros" : "family"); this.stepped = true; }
    else if (arg && this.at(arg)) { this.focus = arg; this.cam = this.place(this.at(arg), this.stood = "piece"); this.stepped = true; if (near) { this.stepped = false; this.entry = true; address("#face-" + arg); this.see(this.at(arg), "dots", 900); } }
    else { this.focus = this.fresh(); this.fly_ = null; this.cam = this.place(this.at(this.focus), this.stood = "dots"); this.entry = true; this.stepped = false; this.paint = null; this.arrived = performance.now(); address(location.pathname + location.search); }
    const f = piece[this.focus]; if (!this.paint) this.paint = rgb(f.w); this.touch();
  },
  frame(t) {
    const dt = clamp((t - (this.last || t)) / 1000, 0, .2); this.last = t;
    if (fit(this.c)) { if (this.size) { this.fly_ = null; this.cam = this.place(this.at(this.focus), this.stood || this.kind || "wall"); } this.size = true; this.touch(); }
    if (this.fly_) { const { a, b, s, ms } = this.fly_, k = ms ? clamp((t - s) / ms, 0, 1) : 1, e = quick(k), z = Math.exp(mix(Math.log(a.z), Math.log(b.z), e)), r = Math.abs(Math.log(a.z / b.z)) > .15 ? (1 / z - 1 / a.z) / (1 / b.z - 1 / a.z) : e; this.cam = { x: mix(a.x, b.x, r), y: mix(a.y, b.y, r), z }; this.touch(); this.fly_.k = k; if (k === 1) { this.fly_ = null; this.arrived = performance.now(); } }
    // walk up to a piece and the wall takes its colour; step back and it is white again
    const f = this.fly_ || this.stood ? this.at(this.focus) : this.near(), zp = this.place(f, "piece").z, zw = this.place(f, "wall").z, a = this.cam, up = clamp((Math.log(a.z) - Math.log(mix(zw, zp, .35))) / (Math.log(zp * .92) - Math.log(mix(zw, zp, .35))), 0, 1);
    const want = [.955, .957, .953].map((v, i) => mix(v, rgb(piece[f.id].w)[i], up)), far = Math.max(...want.map((v, i) => Math.abs(v - this.paint[i])));
    if (far > .002) { const k = calm.matches ? 1 : 1 - Math.exp(-dt * 9); this.paint = this.paint.map((v, i) => mix(v, want[i], k)); this.touch(); }
    { const s = this.sheet || (this.sheet = { id: f.id, t: paperOf(piece[f.id]), x: f.x, y: f.y, k: 0 }), w = s.id === f.id && f.id[0] !== "+" ? PAPER * up : 0; if (Math.abs(w - s.k) > .004) { s.k = calm.matches ? w : mix(s.k, w, 1 - Math.exp(-dt * 10)); this.touch(); } else s.k = w; if (s.id !== f.id && s.k < .02) { this.sheet = { id: f.id, t: paperOf(piece[f.id]), x: f.x, y: f.y, k: 0 }; this.touch(); } else if (s.id === f.id) { s.x = f.x; s.y = f.y; } }
    const vids = {}; for (const i of playing) { const v = live(i); if (v) { vids[i] = v; if (shot(v) !== v.seen) { v.seen = shot(v); this.touch(); } } }
    let lean = 1; if (this.entry && !this.fly_ && !paused && !calm.matches && this.arrived && !this.leant) { const s = (t - this.arrived) / 1000 - .5; if (s > 0) { if (s < 1) lean = 1 - .06 * Math.sin(s * Math.PI) ** 2; else this.leant = true; this.touch(); } }
    const lent = this.lift(t, dt);
    if (!this.dirty) return; this.dirty = false;
    const d = dpr(), m = room(), zoomed = this.place(f, "piece").z; this.S.paint = this.paint; this.S.paper = this.sheet && this.sheet.id !== "+" ? { ...this.sheet, tile: sheetOf(this.sheet.t) / zoomed } : null;
    /* at a family's address, or its Pros', the other pieces stand back until you drag or step away: hung among their
       neighbours, nothing said which they were */
    { const only = this.stood === "family" || this.stood === "pros", to = +only; if (only) this.of = [piece[this.focus].f, this.stood === "pros"];
      this.dim = calm.matches || this.dim === undefined ? to : mix(this.dim, to, 1 - Math.exp(-dt * 5)); if (Math.abs(to - this.dim) > .01) this.touch(); else this.dim = to;
      this.S.fade = this.dim && this.of ? id => lent && lent.id === id ? 1 : 1 - this.dim * (piece[id].f !== this.of[0] ? .88 : this.of[1] && !piece[id].p ? .6 : 0) : null; }
    const vis = this.S.draw({ x: a.x, y: a.y, z: a.z * d * lean }, this.c.width, this.c.height, lent ? { ...this.hang(), p: [...this.hang().p.filter(p => p.id !== lent.id), lent] } : this.hang(), vids);
    if (lent) this.c.style.cursor = "pointer"; if (lent && lent.k > .6) film([lent.id]); else film(vis.filter(v => v.R / d > 48).sort((p, q) => Math.hypot(p.X / d - m.x, p.Y / d - m.y) - Math.hypot(q.X / d - m.x, q.Y / d - m.y)).map(v => v.p.id));
    const zs = this.place(f, "stuff").z, k = !this.fly_ && (this.stood === "family" || this.stood === "pros") ? "family" : a.z > zs * 1.5 ? "dots" : a.z > zp * 1.5 ? "stuff" : a.z > zp * .62 ? "piece" : a.z > zw * 1.22 ? "family" : "wall", x = piece[f.id], g = family[x.f];
    for (const s of this.rings) { const v = !this.fly_ && !this.entry && k === "wall" && vis.find(v => v.p.id === s.id_); s.hidden = !v; if (v) { s.style.left = v.X / d + "px"; s.style.top = v.Y / d + v.R / d * .26 + "px"; } }
    this.kind = k; if (this.entry && !this.fly_ && k !== "dots" && k !== "stuff") this.entry = false; /* on the way in to the dots (Closer, from Sixty or a room) the card waits for them: "Still too close" showed for a moment as the material went by */
    this.cued(this.entry && this.fly_ && this.fly_.b.z > a.z ? "" : k); this.bNear.hidden = this.entry; this.bBack.hidden = this.entry || k === "wall";
    card.classList.toggle("thru", !!(lent && lent.k > .5));      // this label lies on other faces: only its button takes the mouse
    if (lent && lent.k > .5) { const p = piece[lent.id], q = family[p.f]; label(p.id, q ? `${q.n}, ${isNew(q) ? "new in " : ""}${q.when}` : ""); }
    else if (k === "piece") label(f.id, g ? `${g.n}, ${isNew(g) ? "new in " : ""}${g.when}` : ""); else if (k === "family" && g) this.stood === "pros" && g.pro ? label(null, "", { n: `${g.n} Pro`, d: `The same faces with your readings on them, ${g.pro} each, bought once through Garmin’s store` }) : label(null, "", { n: g.n, d: g.sub, meta: isNew(g) ? "New in " + g.when : "" }); else if (k === "wall" && !this.fly_) label(null, "", null); else label(null, "", null);
    if (!this.fly_ && this.stepped) address(k === "piece" && x.f !== "next" ? "#face-" + f.id : k === "family" && g ? `#family-${g.id}${this.stood === "pros" ? "-pro" : ""}` : k === "wall" ? "#wall" : said);      // at the dots and the material the address stays as it was: "#wall" written there was a wall nobody had seen, one Back away
  }
};

/* ---------- the clock ---------- */
const pad = n => String(n).padStart(2, "0");
const clock = {
  hung: DATA.clock.map(i => piece[i]),
  /* the families, each a run of minutes */
  fam: DATA.clock.reduce((q, i, m) => { const f = family[piece[i].f], l = q[q.length - 1]; if (l && l.id === f.id) l.b = m; else q.push({ id: f.id, n: f.s || f.n, a: m, b: m }); return q; }, []),
  make() {
    this.c = surface("The clock: a watch face for each minute. Left and right arrows change the minute, up and down the family."); this.g = this.c.getContext("2d");
    this.min = this.prev = new Date().getMinutes(); this.follow = true; this.since = 0; this.open = 0; this.at = this.min; this.dir = 1; this.span = 1; this.sheets = {}; this.on = {};
    const minute = (x, y) => ((Math.atan2(y - this.L.cy, x - this.L.cx) + Math.PI / 2) / (Math.PI * 2) * 60 + 60) % 60;
    const turn = (x, y) => { this.at = minute(x, y); this.set(Math.round(this.at) % 60); };
    /* take hold anywhere round the middle and it turns with you; on the ring it comes to your finger. Across the
       middle of the face, a swipe is the next one */
    const round = (x, y) => Math.hypot(x - this.L.cx, y - this.L.cy), onRing = (x, y) => { const r = round(x, y); return r > this.L.R - 36 && r < this.L.R + 46; };
    hands(this.c, {
      hover: (x, y) => { if (!this.L) return; const r = onRing(x, y); if (r) this.at = minute(x, y); this.over = r; this.mid = !r && round(x, y) < this.L.rc && this.min < this.hung.length; this.c.style.cursor = this.mid ? "pointer" : round(x, y) < this.L.R + 60 ? "grab" : ""; },
      down: (x, y) => { this.over = this.mid = false; pick.off(); const r = round(x, y); this.held = onRing(x, y); this.turning = !this.held && r > this.L.rc * .45 && r < this.L.R + 90; this.last = minute(x, y); this.c.style.cursor = "grabbing"; this.run = 0; if (this.held) turn(x, y); else this.at = this.min; },
      drag: (dx, dy, x, y) => { hint.done("clock"); if (this.held && !this.turning) return turn(x, y);
        if (this.turning) { const m = minute(x, y); let d = m - this.last; if (d > 30) d -= 60; if (d < -30) d += 60; this.last = m; this.held = true; this.at = (this.at + d + 60) % 60; return this.set(Math.round(this.at) % 60); }
        this.run += dx; const n = Math.trunc(this.run / 36); if (n) { this.run -= n * 36; this.set(this.min - n); } },
      up: () => { const was = this.held; this.held = this.turning = false; this.c.style.cursor = "grab"; if (this.L) this.at = this.min; if (was) { card.setAttribute("aria-live", "polite"); shown = undefined; this.words(); } }, tap: (x, y) => { if (round(x, y) < this.L.rc && this.min < this.hung.length) this.closer(); },
      zoom: k => { this.spin = (this.spin || 0) + Math.log(k); if (Math.abs(this.spin) > .3) { this.set(this.min + (this.spin < 0 ? 1 : -1)); this.spin = 0; } },
      /* A scroll turns the ring as far as it goes: a face for every 40 px, so a flick runs through a family or two. The
         first comes after a few px, and one notch of a mouse's wheel, however long it says it is, is one face. (It was one
         face for each event at most, and the rest thrown away: five notches were two faces) */
      wheel: d => { const t = performance.now(), gap = t - (this.rolled || 0); this.rolled = t; if (gap > 60 && Math.abs(d) >= 30) { this.roll = 0; return this.set(this.min + Math.sign(d)); }
        this.roll = (gap > 250 ? 28 * Math.sign(d) : this.roll || 0) + d; const n = Math.trunc(this.roll / 40); if (n) { this.roll -= n * 40; this.set(this.min + n); } },
      key: k => { if (k === "ArrowRight") this.set(this.min + 1); else if (k === "ArrowLeft") this.set(this.min - 1); else if (k === "ArrowDown" || k === "ArrowUp") this.other(k === "ArrowDown" ? 1 : -1); else if (k === "Enter" || k === "+") this.closer(); else return false; return true; } });
  },
  piece(m) { return this.hung[m] || (m === this.hung.length ? HOOKS["+soon"] : HOOKS["+ideas"]); },
  other(k) { const n = this.fam.length, i = this.fam.findIndex(f => this.min >= f.a && this.min <= f.b); this.set(this.fam[i < 0 ? (k > 0 ? 0 : n - 1) : (i + k + n) % n].a); },
  /* The wall never jumps: its paint follows the finger between one piece and the next, and one material melts into
     another as you pass from family to family. Only the materials in sight are held */
  lay(t) {
    const u = "walls/" + t + ".webp", old = this.sheets[t], im = old || bit(u); if (old || !im) return old;
    const c = document.createElement("canvas"), g = c.getContext("2d"), n = c.width = c.height = Math.min(im.width, 1024); g.drawImage(im, 0, 0, n, n); unbit(u);
    return this.sheets[t] = { p: this.g.createPattern(c, "repeat"), n };
  },
  drift(dt) {
    const a = this.held ? this.at : this.min, i = Math.floor(a) % 60, k = a - Math.floor(a), p = rgb(this.piece(i).w), q = rgb(this.piece((i + 1) % 60).w), want = p.map((v, n) => mix(v, q[n], k)), t = paperOf(this.piece(this.min)), first = !this.tint; let moving = false;
    const go = first || calm.matches ? 1 : 1 - Math.exp(-dt * 16), melt = first || calm.matches ? 1 : 1 - Math.exp(-dt * 12);
    this.tint = first ? want : this.tint.map((v, n) => { const x = mix(v, want[n], go); if (Math.abs(want[n] - x) > .002) moving = true; return x; });
    if (!(t in this.on) && this.lay(t)) this.on[t] = 0;
    for (const n in this.on) { const to = n === t ? 1 : 0; this.on[n] = mix(this.on[n], to, melt); if (Math.abs(this.on[n] - to) > .01) moving = true; else if (to) this.on[n] = 1; else { delete this.on[n]; delete this.sheets[n]; } }
    return moving;
  },
  wall() {
    const g = this.g; g.fillStyle = `rgb(${this.tint.map(v => Math.round(v * 255))})`; g.fillRect(0, 0, W(), H()); g.save(); g.globalCompositeOperation = "hard-light";
for (const t in this.on) { const c = this.lay(t); if (!c) continue; const k = sheetOf(t) / c.n, o = this.L0, z = sheetOf(t) / 2; g.save(); g.globalAlpha = PAPER * this.on[t]; g.translate(o.x - z, o.y - z); g.scale(k, k); g.fillStyle = c.p; g.fillRect((z - o.x) / k, (z - o.y) / k, W() / k, H() / k); g.restore(); } g.restore();
  },
  closer() { if (this.min < this.hung.length && wallWorks) nearer(this, this.piece(this.min).id); },
  set(m, itself) {
    m = (m % 60 + 60) % 60; if (!itself) { this.follow = false; this.told = true; tip.hidden = true; }
    if (m !== this.min) { const d = (m - this.min + 60) % 60, t = performance.now(), run = !itself && (this.held || t - this.since < 220); this.dir = d <= 30 ? 1 : -1; this.soft = !itself; this.prev = this.min; this.min = m;
      /* One press: the old face goes and the new one comes, in the time of a blink, so two are never read through each
         other. In a run of them each face is there whole, at once. (Faded each time, a drag round the ring showed the
         large face at less than half its strength for most of the way: that was what felt slow) */
      this.span = itself ? 1100 : 130; this.since = run ? t - this.span : t; if (!this.held) this.at = m;
      this.ready(); }
    this.words();
  },
  words() { card.setAttribute("aria-live", this.held ? "off" : "polite"); const p = this.piece(this.min); const f = family[p.f]; label(p.id, `${f ? f.n + ". " : ""}Hangs at :${pad(this.min)}, every hour`); this.bNow.hidden = this.follow; this.bNear.hidden = this.min >= this.hung.length || !wallWorks; },
  show(arg) {
    this.bNow = el("button", { type: "button", textContent: "Now", aria: "Back to this minute", onclick: () => { this.set(new Date().getMinutes()); this.follow = true; this.words(); } });
    this.bNear = el("button", { type: "button", className: "main", textContent: "Closer", onclick: () => this.closer() });
    bar.append(el("button", { type: "button", textContent: "‹", aria: "A minute earlier", onclick: () => this.set(this.min - 1) }), this.bNear, el("button", { type: "button", textContent: "›", aria: "A minute later", onclick: () => this.set(this.min + 1) }), this.bNow, broad() ? el("button", { type: "button", textContent: "Next family", onclick: () => this.other(1) }) : "", motion());
    oclock.hidden = false; this.follow = true; this.min = this.prev = this.at = new Date().getMinutes(); 
    /* the piece itself; a Pro the sixty minutes had no room for comes as the face it is the Pro of; or a family's
       first. A piece is looked for by its name before a family is: "garden" is a face and its family, and the face
       brought here from the wall was hung as the family's first, Terrarium */
    const at = i => this.hung.findIndex(p => p.id === i), fam = arg && arg.family, id = fam ? null : arg;
    const m = fam ? this.hung.findIndex(p => p.f === fam) : !id ? -1 : at(id) >= 0 ? at(id) : at(id.replace(/-pro$/, "")) >= 0 ? at(id.replace(/-pro$/, "")) : this.hung.findIndex(p => p.f === (piece[id] || {}).f);
    if (m >= 0) { this.min = this.prev = this.at = m; this.follow = false; }
    this.state = null; this.since = 0; this.words(); address("#clock");
    /* The first time, the red grip calls once, softly, with its words beside it. A hand used to come and turn the ring for
       six seconds; the owner, 2026-12-28: "I almost would not include that beginning animation for first-time visitors" */
    this.call = this.told || this.called || hint.seen("clock") || paused || calm.matches ? 0 : performance.now() + 500; this.called = true; this.ready();
  },
  /* the faces of the minutes either side are ready before they are wanted, and those further off are let go of */
  ready() { this.hung.forEach((p, i) => { const d = Math.abs(i - this.min), far = Math.min(d, 60 - d), u = "faces/" + p.id + ".webp"; if (far <= 12) bit(u); else if (far > 16) unbit(u); }); },
  touch() {},
  rest() { this.c.width = this.c.height = 1; this.sheets = {}; this.on = {}; for (const u in bits) unbit(u); },
  frame(t) {
    const resized = fit(this.c), dt = clamp((t - (this.was || t)) / 1000, 0, .1), n = new Date(), m = n.getMinutes(), d = dpr(); this.was = t; if (this.follow && !paused && m !== this.min) this.set(m, true);
    const wants = this.held || this.over; if (!wants) this.at = this.min;
    this.open = calm.matches ? +!!wants : clamp(this.open + (wants ? dt / .09 : -dt / .15), 0, 1);      // by the clock, not by the frame: a slow screen opened it slowly
    const k = calm.matches ? 1 : clamp((t - this.since) / this.span, 0, 1), id = this.piece(this.min).id; film(id[0] === "+" || this.held || t - this.since < 300 ? [] : [id]);      // a face passed on the way is a picture: its film is begun once you have stopped at it
    const beat = this.call && !this.told && !paused && !this.held && !this.over ? clamp((t - this.call) / 1300, 0, 1) % 1 : 0, moving = this.drift(dt);
    const v = live(id), state = [moving ? t : beat, this.min, k, this.open, this.at, v ? shot(v) : 0, paused, paused ? 0 : calm.matches ? n.getSeconds() : this.follow ? Math.floor(n / 50) : 0, !!bit("gallery/all.webp"), id[0] === "+" || !!bit("faces/" + id + ".webp"), hint.seen("clock"), !!this.mid].join();
    if (state === this.state && !resized) return; this.state = state;
    const q = room(), g = this.g; g.setTransform(d, 0, 0, d, 0, 0);
    const y = q.wide ? q.y : q.y + 12, R = (q.wide ? q.size - 44 : Math.min(W() - 46, H() - ways() - 8 - 194 - 44)) / 2; this.L0 = { x: q.x, y: q.y };
    this.L = drawClock(g, { W: W(), H: H(), x: q.x, y, R }, { min: this.min, prev: this.prev, k: this.soft ? k : quick(k), dir: this.dir, sec: n.getSeconds() + (calm.matches ? 0 : n.getMilliseconds() / 1000), now: m, open: ease(this.open), at: this.at, soft: this.soft, beat },
      { n: this.hung.length, grip: q.wide ? 44 : 37, wall: () => this.wall(), fam: this.fam, names: q.wide, cell: i => { const j = FACES.indexOf(this.hung[i]); return [j % ACROSS / ACROSS, Math.floor(j / ACROSS) / ACROSS, 1 / ACROSS]; }, sheet: bit("gallery/all.webp"), pic: i => live(this.hung[i].id) || bit("faces/" + this.hung[i].id + ".webp") });
    if (this.over && !this.held) { const m = Math.round(this.at) % 60, s = this.L.spot(m); m === this.min ? pick.off() : pick.on(this.piece(m).id, s[0], s[1], Math.max(s[2], 9)); } else if (this.mid) pick.on(id, this.L.cx, this.L.cy, this.L.rc, undefined, false); else pick.off();
    const h = n.getHours(); oclock.firstChild.textContent = `${h % 12 || 12}:${pad(this.min)}`; oclock.lastChild.textContent = this.hung.length < FACES.length ? `${this.hung.length} of ${FACES.length}, one a minute` : `All ${FACES.length}, one a minute`;      // past sixty the Pros of the oldest families have no minute: "All" would not be so
    if (!hint.seen("clock") && !this.told) { hint.say("clock", mouse ? "Hold and drag round the ring" : "Drag round the ring"); const half = tip.textContent.length * 4.6 + 22, c = Math.cos(this.L.ka), s = Math.sin(this.L.ka), r = 26 + Math.min(Math.abs(c) * half + Math.abs(s) * 24, half) + 8 + 16 * this.open; hint.at(clamp(this.L.kx - c * r, half + 6, W() - half - 6), this.L.ky - s * r); }
  }
};

/* ---------- the building ---------- */
const NUM = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen"], head = $("title"), title = words => { head.textContent = words; head.hidden = !words; };
const roomTags = $("rooms"), hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const say = h => { const m = Math.round(h * 60), q = Math.floor(m / 60) % 24; return `${q % 12 || 12}:${pad(m % 60)} ${q < 12 ? "AM" : "PM"}`; };
const script = u => new Promise((yes, no) => document.head.append(el("script", { src: versed(u), onload: yes, onerror: no })));
const three = () => window.THREE && window.buildMuseum ? Promise.resolve() : Promise.all([script("gallery/three.min.js"), script("gallery/building.js")]);
const building = {
  make() {
    this.c = surface("The building: a room for each family. Choose a room with the buttons; in a room, left and right go from face to face; Escape steps back.");
    this.broken = false; this.c.addEventListener("webglcontextrestored", () => { this.shadow = true; this.touch(); });
    three().then(() => this.open()).catch(e => { console.error(e); this.c.remove(); this.c = null; if (this.R) this.R.dispose(); this.R = null; this.broken = true; if (now === this) this.controls(); });
  },
  open() {
    const T = window.THREE, R = this.R = new T.WebGLRenderer({ canvas: this.c, antialias: true, powerPreference: "low-power" });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    R.localClippingEnabled = true;
    this.cam = new T.PerspectiveCamera(26, 1, 1, 200); this.ray = new T.Raycaster(); this.h = hour();
    const cv = (w, h, fn) => { const k = document.createElement("canvas"); k.width = w; k.height = h; fn(k.getContext("2d")); return new T.CanvasTexture(k); };
    this.env = { across: ACROSS, texture: u => { const t = new T.Texture(); pic(u, im => { t.image = im; t.needsUpdate = true; this.touch(); }); return t; }, canvas: cv,
      paper: u => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), t = new T.CanvasTexture(c), flat = () => { g.globalAlpha = 1; g.fillStyle = "#c8c8c8"; g.fillRect(0, 0, 256, 256); }; flat(); pic(u, im => { g.globalCompositeOperation = "hard-light"; g.globalAlpha = .3; g.drawImage(im, 0, 0, 256, 256); t.needsUpdate = true; this.touch(); }); return t; },
      /* the colour each face gives off: its own picture, the brightest and strongest of it counted most */
      glow: () => { let c = null; const late = [], set = (i, to) => to.setRGB(...c[i]); pic("gallery/all.webp", im => { const A = ACROSS, N = 16 * A, k = document.createElement("canvas"); k.width = k.height = N; const g = k.getContext("2d"); g.drawImage(im, 0, 0, N, N); const p = g.getImageData(0, 0, N, N).data; c = [];
        for (let i = 0; i < A * A; i++) { const s = [1e-6, 1e-6, 1e-6]; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = ((Math.floor(i / A) * 16 + y) * N + i % A * 16 + x) * 4, q = [p[o], p[o + 1], p[o + 2]], hi = Math.max(...q), w = hi * (5 + (hi - Math.min(...q)) ** 2 / 90); for (let n = 0; n < 3; n++) s[n] += q[n] * w; } const hi = Math.max(...s), k = .5 + .5 * Math.min(1, (hi - Math.min(...s)) / hi * 1.6); c.push(s.map(v => k * Math.pow(v / hi, 1.7))); }
        for (const [i, to] of late) set(i, to); this.touch(); }); return (i, to) => c ? set(i, to) : late.push([i, to]); },
      halo: () => cv(128, 128, g => { const r = g.createRadialGradient(64, 64, 24, 64, 64, 64); r.addColorStop(0, "#fff"); r.addColorStop(.45, "#5a5a5a"); r.addColorStop(1, "#000"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }) };
    hands(this.c, {
      down: () => { if (!this.piece) hint.done("building"); },
      hover: (x, y) => { this.mouse = x < -999 ? null : [x, y]; this.look_ = true; },
      /* outside, a drag walks you round it; once you have gone in closer it slides you along */
      drag: (dx, dy) => { if (!this.at || this.piece) return; this.mouse = null; pick.off(); this.look_ = true; const a = this.at, u = a.v / H(), P = this.M;
        /* along the room, from its start to its end. On a phone held sideways the room stands to the right of its label,
           off the middle of the screen: its ends are reckoned from that part (inside(), the same edges), where they were
           reckoned about the middle and the first touch jumped the room by a third of the screen. A room that fits stays put */
        if (this.room) { if (this.fly_) return; const r = P.rooms[this.room], e = Math.min(r.w / 2, a.v * W() / H() / 2 - .15); let lo = r.x + e, hi = r.x + r.w - e;
          if (broad() && H() < 560) { lo = r.x + W() * .06 * u; hi = r.x + r.w - (W() / 2 - 12) * u; if (lo > hi) lo = hi = a.x; }
          a.x = clamp(a.x - dx * u, Math.min(lo, a.x), Math.max(hi, a.x)); return this.touch(); }
        this.free(); const k = clamp((this.outside().v / a.v - 1.15) / .7, 0, 1); a.yaw = clamp(a.yaw - dx * mix(.0046, 0, k), -1.05, 1.05); a.tilt = clamp(a.tilt + dy * mix(.0036, 0, k), .3, 1.3); this.slide(-dx * u * k, -dy * u * k / Math.sin(a.tilt)); this.touch(); },
      up: (dx, dy, dragged) => { if (dragged && this.piece && Math.abs(dx) > 40) this.step(dx < 0 ? 1 : -1); },
      /* one scroll steps back once: a trackpad goes on saying it for a second after the fingers have left, and that took
         the visitor from a piece out through its room to the street. A new scroll is one that comes after a pause */
      zoom: (k, x, y) => { const t = performance.now(), on = t - (this.wheeled || 0) < 220, flying = this.fly_ && t - this.fly_.s < 700; this.wheeled = t; if (!on && !flying) this.spent = false;      // a frame that took long (the step back redraws the shadows) is not a pause of the hand
        if (this.spent) { if (k < 1) return; this.turned = (this.turned || 0) + Math.log(k); if (this.turned > .1) this.spent = false; }      // two fingers that open again have turned round: the next closing is theirs
        if (!this.at || this.fly_ && t - this.fly_.s < 700) return; if (this.piece) { this.out = Math.min(0, (this.out || 0) + Math.log(k)); if (this.out < -.25) { this.out = 0; this.spent = true; this.turned = 0; this.back(); } return; } /* counted up: two fingers closing say it a little at a time */ hint.done("building"); this.fly_ = null; const a = this.at, o = this.room ? this.inside(this.room) : this.outside();
        if (this.room && k < 1 && a.v > o.v * .97) { this.spent = true; this.turned = 0; return this.back(); } const v = clamp(a.v / k, this.room ? 2.4 : 3.6, o.v * (this.room ? 1 : 1.5)), g = 1 - v / a.v, u = a.v / H(); a.v = v;
        /* in a room you face its wall, so the place under the mouse is along it and up it. Taken for a place on the
           floor, as it is outside, five turns of the wheel at a face put the view through the wall */
        if (this.room) { const r = this.M.rooms[this.room]; a.x = clamp(a.x + (x - W() / 2) * u * g, r.x, r.x + r.w); a.y = clamp(a.y - (y - H() / 2) * u * g * Math.cos(a.tilt), Math.min(WALL * .25, o.y), Math.max(WALL * .75, o.y));
          /* and the face nearest is never lost sight of: scrolled in at a bare corner of the One job room there was only wall */
          let f = null, s = 1e9; const c = Math.cos(a.tilt); for (const d of this.M.discs) if (piece[d.id].f === this.room) { const p = d.g.getWorldPosition(new window.THREE.Vector3()), X = p.x - a.x, Y = (p.y - a.y) * c - (p.z - a.z) * Math.sin(a.tilt), l = Math.hypot(X, Y); if (l < s) { s = l; f = [X, Y]; } }      // as the screen has it: seen from above, the wall behind stands higher
          if (f) { const h = v * .38, w = h * W() / H(); a.x += f[0] - clamp(f[0], -w, w); a.y += (f[1] - clamp(f[1], -h, h)) / c; } }
        else this.slide((x - W() / 2) * u * g, (y - H() / 2) * u * g / Math.sin(a.tilt));
        if (k < 1) { const out = clamp((v / o.v - .55) / .45, 0, 1) * .3; for (const q of ["x", "y", "z"]) a[q] = mix(a[q], o[q], out); } this.touch(); },
      tap: (x, y) => this.tap(x, y),
      key: k => { const n = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k]; if (k === "Escape" || k === "-") { this.back(); return true; } if (this.piece && n && n[0]) { this.step(n[0]); return true; } if (this.piece && (k === "Enter" || k === "+")) { this.closer(); return true; } if (this.room && !this.piece && (n && n[0] || k === "Enter" || k === "+")) { const q = FACES.filter(f => f.f === this.room), i = q.findIndex(f => f.id === this.mark), by = n ? n[0] : 0; this.look(q[i < 0 ? by < 0 ? q.length - 1 : 0 : (i + by + q.length) % q.length].id); return true; } if (n && !this.piece && this.at) { const o = this.at; this.fly({ ...o, yaw: clamp(o.yaw + n[0] * .22, -1.05, 1.05), tilt: clamp(o.tilt + n[1] * .1, .3, 1.3) }, 220); return true; } return false; } });
    this.build(); if (now === this) { this.arrive(); this.show(this.want); }
  },
  slide(x, z) { const a = this.at, c = Math.cos(a.yaw), s = Math.sin(a.yaw); a.x = clamp(a.x + x * c + z * s, 0, this.M.w); a.z = clamp(a.z - x * s + z * c, -2, this.M.d + 4); },
  /* the part of the screen that is free: left, top, right, bottom */
  view() { return broad() ? H() < 560 ? [10, 60, W() - 10, H() - 50] : [26, ways() + 16, W() - 26, H() - 74] : [8, ways() + 68, W() - 8, H() - 92]; },
  /* everything the old rooms held, given back before new ones are made */
  clear() { if (!this.M) return; this.dull(); this.M.S.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); if (this.M.sun.shadow.map) this.M.sun.shadow.map.dispose(); this.M.dry(); this.R.renderLists.dispose(); },
  /* the full pictures, kept only for the room you are in */
  dull(but) { if (this.M) for (const d of this.M.discs) if (d.sharp && piece[d.id].f !== but) { if (d.film) d.film.dispose(); d.film = null; d.sharp = false; if (!d.still) continue; d.m.geometry.dispose(); d.m.material.dispose(); d.still.dispose(); d.still = null; [d.m.geometry, d.m.material] = d.far; } },
  build() { this.clear(); this.P = this.rows(); this.M = buildMuseum(window.THREE, this.env, this.P, FACES, DATA.families); this.room = this.piece = this.mark = null; this.at = this.outside(); this.sun(); this.tags(); },
  rows() { const [a, b, c, d] = this.view(); return planRooms(DATA.families, FACES, c - a, d - b); },
  outside() { const M = this.M; return fitTo(window.THREE, this.cam, [0, M.w, 0, WALL, 0, M.d + (broad() ? 1.3 : 1.7)], this.view(), -.13, LEAN, W(), H()); },
  /* the first time, it turns to you a little as you come */
  arrive() { const o = this.outside(); if (!calm.matches && !this.been) { this.at = { ...o, yaw: o.yaw - .22, v: o.v * 1.1 }; this.fly(o, 800); } this.been = true; },
  /* one row of rooms, or all of them: what is put away throws no shadow either */
  only(id) { this.M.enter(id); this.shadow = true; this.touch(); },
  free() { if (this.fly_) this.fly_ = null; if (this.room) { this.room = this.mark = null; this.only(null); this.tags(); this.controls(); } },
  /* in a room: its whole wall and its floor; on a narrow screen its first pieces, the next one peeping in, and a drag goes along.
     With a piece marked, a narrow screen stands before that one */
  inside(id) { const r = this.M.rooms[id], low = H() < 560, w = Math.min(r.w, !broad() ? 3.5 : low ? 6 : 99), first = Math.min(...this.M.discs.filter(d => piece[d.id].f === id && !piece[d.id].p).map(d => d.g.position.x - d.r)), kept = this.mark && piece[this.mark].f === id && this.M.discs.find(d => d.id === this.mark), x0 = broad() && !low ? r.x : r.x + clamp(kept ? kept.g.position.x - w / 2 : first - .18, 0, r.w - w), f = broad() ? low ? [W() * .44, 26, W() - 12, H() - 12] : [40, ways() + 16, W() - 40, H() - 216] : [6, ways() + 58, W() - 6, H() - 190]; return fitTo(window.THREE, this.cam, [x0, x0 + w, 0, WALL, r.z, r.z + r.d * .5], f, 0, broad() ? .4 : .5, W(), H()); },
  before(id) { const d = this.M.discs.find(d => d.id === id), p = new window.THREE.Vector3(), m = room(), t = d.tilt; d.g.getWorldPosition(p); const v = 2 * d.r * H() / m.size, y = (m.y - H() / 2) * v / H(); return { x: p.x - (m.x - W() / 2) * v / H(), y: p.y + y * Math.cos(t), z: p.z - y * Math.sin(t), yaw: 0, tilt: t, v, near: .9 }; },
  fly(to, ms = 600) { this.fly_ = { a: { ...this.at, near: 0 }, b: to, s: performance.now(), ms: calm.matches ? 0 : ms }; this.touch(); },
  /* mark: the piece the visitor came with, or has just stepped back from. The room shows its whole family, and that one keeps its ring */
  enter(id, mark = null) { this.room = id; this.piece = null; this.mark = mark; this.only(id); this.sharp(id); this.fly(this.inside(id)); this.tags(); this.controls(); },
  look(id) { this.piece = id; this.out = 0; const f = piece[id].f; if (this.room !== f) { this.room = f; this.only(f); this.sharp(f); } this.only(f); this.fly(this.before(id), 500); this.tags(); this.controls(); },
  step(k) { const q = FACES.filter(f => f.f === this.room).map(f => f.id); this.look(q[(q.indexOf(this.piece) + k + q.length) % q.length]); },
  /* gone: the piece is let go of, not only stepped back from, and nothing in the room is ringed. (A phone's room still
     opens before it: the place you were at) */
  back(gone) { if (this.piece) { this.mark = this.piece; this.piece = null; this.only(this.room); this.fly(this.inside(this.room), 500); if (gone) this.mark = null; } else if (this.room) { this.room = this.mark = null; this.only(null); this.fly(this.outside()); } else this.fly(this.outside(), 500); this.tags(); this.controls(); },
  closer() { if (this.piece && wallWorks) nearer(this, this.piece); },
  /* the full picture, once you are in the room */
  sharp(f) { const T = window.THREE; this.dull(f); for (const d of this.M.discs) if (piece[d.id].f === f && !d.sharp) { d.sharp = true; pic("faces/" + d.id + ".webp", im => { if (!d.sharp || d.still) return; d.far = [d.m.geometry, d.m.material]; const t = new T.Texture(im); t.needsUpdate = true; t.minFilter = T.LinearFilter; d.still = t; d.m.geometry = new T.CircleGeometry(d.r, 128); d.m.material = new T.MeshBasicMaterial({ map: t }); this.touch(); }); } },
  /* what is at a place on the screen: a piece, or the room whose floor it is */
  spy(x, y) {
    const T = window.THREE, R = this.ray, M = this.M; R.setFromCamera(new T.Vector2(x / W() * 2 - 1, 1 - y / H() * 2), this.cam); const hit = R.intersectObjects(M.discs.filter(d => M.rooms[piece[d.id].f].G.visible).map(d => d.m))[0]; if (hit) return { id: hit.object.userData.id };
    const o = R.ray.origin, d = R.ray.direction; if (d.y > -.01) return {}; const at = h => { const k = (h - o.y) / d.y, X = o.x + d.x * k, Z = o.z + d.z * k, q = Object.entries(M.rooms).find(([, r]) => X > r.x && X < r.x + r.w && Z > r.z && Z < r.z + r.d); return q && q[0]; }; return { room: at(0) || at(WALL * .7) };
  },
  tap(x, y) {
    if (!this.M || this.fly_ && (this.room || this.piece) && performance.now() - this.fly_.s < 350) return; /* the second press of a double click is not another */ const T = window.THREE, { id, room } = this.spy(x, y), hovers = this.mouse && this.mouse[0] === x && this.mouse[1] === y;
    if (id && id === this.piece) return this.closer();
    /* a press away from the piece, on its wall or its floor, lets go of it: the whole room again (the owner, 2026-12-28:
       "I don't want to have to click a button. I want to just deselect the watch face") */
    if (this.piece && !id) { const M = this.M, r = M.rooms[this.room], { origin: o, direction: d } = this.ray.ray, X = o.x + d.x * (r.z - o.z) / d.z, next = Object.keys(M.rooms).find(k => k !== this.room && M.rooms[k].z === r.z && X > M.rooms[k].x && X < M.rooms[k].x + M.rooms[k].w); return next ? this.enter(next) : this.back(true); }
    if (id && this.room && piece[id].f !== this.room) return this.enter(piece[id].f, id);      // a face seen through to the next room: that room, and the face ringed in it
    if (this.room && !id) { const to = this.M.discs.filter(d => piece[d.id].f === this.room).map(d => { const p = d.g.getWorldPosition(new T.Vector3()).project(this.cam); return { id: d.id, d: Math.hypot((p.x + 1) / 2 * W() - x, (1 - p.y) / 2 * H() - y) }; }).sort((a, b) => a.d - b.d)[0]; if (to.d < 84) return this.look(to.id); }
    if (id && (this.room || hovers || this.at.v < this.outside().v * .75)) return this.look(id);      // a finger, from outside, goes to the room first
    const to = id ? piece[id].f : room; if (to && to !== this.room) this.enter(to); else if (this.room && this.mark) { this.mark = null; this.touch(); }
  },
  /* the piece under the mouse has its ring, or its room's name stands out */
  point() {
    const { id: under, room } = this.mouse && !this.fly_ ? this.spy(...this.mouse) : {}, id = under || (this.room && !this.piece ? this.mark : null); this.c.style.cursor = under || room && !this.room ? "pointer" : this.piece && this.mouse ? "zoom-out" : ""; for (const k in this.tag) this.tag[k].classList.toggle("on", k === (id ? piece[id].f : room));
    if (!id) return pick.off(); const T = window.THREE, d = this.M.discs.find(d => d.id === id), at = (x, y) => { const p = d.g.localToWorld(new T.Vector3(x, y, .04)).project(this.cam); return [(p.x + 1) / 2 * W(), (1 - p.y) / 2 * H()]; }, c = at(0, 0), a = at(d.r, 0), b = at(0, d.r); pick.on(id, ...c, Math.hypot(a[0] - c[0], a[1] - c[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), id !== this.piece);
  },
  sun() { this.M.light(this.h); head.classList.toggle("dark", this.h < 7.2 || this.h > 18.4); this.shadow = true; this.touch(); },
  tags() { roomTags.replaceChildren(); this.tag = {}; if (this.room || now !== this) return; for (const f of DATA.families) { const b = el("button", { type: "button", textContent: f.s || f.n, onclick: () => this.enter(f.id) }); roomTags.append(b); this.tag[f.id] = b; } },
  controls() {
    bar.replaceChildren(); title(""); tip.hidden = true; if (this.broken) { bar.append(el("button", { type: "button", className: "main", textContent: "Try again", onclick: () => go(this, this.want) })); return label(null, "", { n: "The building didn’t open.", d: "The other views have every piece" }); } if (!this.M) return label(null, "", null);
    const back = () => el("button", { type: "button", className: "main", textContent: "Step back", onclick: () => this.back() });
    if (this.piece) { const f = piece[this.piece], alone = FACES.filter(p => p.f === f.f).length < 2; label(f.id, `${family[f.f].n}, ${isNew(family[f.f]) ? "new in " : ""}${family[f.f].when}`); bar.append(back(), el("button", { type: "button", textContent: "‹", aria: "The piece before", onclick: () => this.step(-1), hidden: alone }), el("button", { type: "button", textContent: "›", aria: "The next piece", onclick: () => this.step(1), hidden: alone }), el("button", { type: "button", textContent: "Closer", onclick: () => this.closer(), hidden: !wallWorks }), motion()); }
    else if (this.room) { const f = family[this.room]; label(null, "", { n: f.n, d: f.sub }); bar.append(back(), el("button", { type: "button", textContent: "Closer", onclick: () => this.look(this.mark || FACES.find(p => p.f === this.room).id) })); }
    else { label(null, "", null); title(`${NUM[DATA.families.length] || DATA.families.length} families, a room each`); if (!hint.seen("building")) { hint.say("building", mouse ? "Drag to walk round it, scroll to go in" : "Drag to walk round it, pinch to go in"); hint.at(broad() ? Math.max(W() / 2, 655) : W() / 2, H() - (broad() ? 44 : 92)); } const o = el("span", { textContent: say(this.h) }), i = el("input", { type: "range", id: "hour", min: 5, max: 23.9, step: .05, value: this.h, aria: "Time of day", oninput: () => { this.h = +i.value; o.textContent = say(this.h); this.sun(); } }); bar.append(el("label", { className: "slide" }, i, o), motion(), el("button", { type: "button", textContent: "Now", aria: "The light as it is now", onclick: () => { this.h = hour(); i.value = this.h; o.textContent = say(this.h); this.sun(); } })); }
  },
  touch() { this.dirty = true; },
  rest() { if (!this.M) return; this.fly_ = null; this.left = [this.w, this.hh]; this.w = 0; this.R.setPixelRatio(1); this.R.setSize(1, 1, false); this.M.dry(); this.dull(); },
  show(arg) {
    address("#building"); this.want = arg; if (!this.M) return this.controls(); this.want = null;
    if (typeof arg === "string" && piece[arg] && this.M.discs.some(d => d.id === arg)) { const f = piece[arg].f; this.fly_ = null; this.w = 0; this.out = 0; this.room = f; this.piece = arg; this.only(f); this.sharp(f); this.at = this.before(arg); }
    /* the family is what the building shows (the owner, 2026-12-28). A piece brought here is where the view begins, as
       large as it was, and it draws back until the whole family is in sight */
    else if (arg && family[arg.family]) { const m = this.M.discs.some(d => d.id === arg.mark) ? arg.mark : null; this.fly_ = null; this.out = 0; this.room = arg.family; this.at = m ? this.before(m) : this.outside(); this.enter(arg.family, m); }
    else if (this.room) this.sharp(this.room);      // come back to as it was left: put away, its full pictures were given up
    this.tags(); this.controls(); this.touch();
  },
  frame(t) {
    if (!this.M) return; const T = window.THREE, d = dpr(2.6);
    if (this.w !== W() || this.hh !== H() || this.dp !== d) {
      const first = !this.w && !(this.left && (this.left[0] !== W() || this.left[1] !== H())); this.left = null; this.w = W(); this.hh = H(); /* put away and brought back at another size is a new size too */ this.dp = d; this.R.setPixelRatio(d); this.R.setSize(this.w, this.hh, false);
      if (!first) { if (this.P.key !== this.rows().key) { const r = this.room, p = this.piece, m = this.mark; this.build(); p ? this.look(p) : r ? this.enter(r, m) : this.controls(); } else { this.fly_ = null; this.at = this.piece ? this.before(this.piece) : this.room ? this.inside(this.room) : this.outside(); } } this.touch();
    }
    if (this.fly_) { const { a, b, s, ms } = this.fly_, k = ms ? clamp((t - s) / ms, 0, 1) : 1, e = quick(k), at = {}; for (const q of ["x", "y", "z", "yaw", "tilt"]) at[q] = mix(a[q], b[q], e); at.v = Math.exp(mix(Math.log(a.v), Math.log(b.v), e)); at.near = k === 1 ? b.near : 0; this.at = at; this.touch(); if (k === 1) this.fly_ = null; }
    film(this.piece && !this.fly_ ? [this.piece] : []);
    for (const q of this.M.discs) { if (!q.still) continue; const v = q.id === this.piece ? live(q.id) : null;
      if (v) { if (q.film && q.film.image !== v) { q.film.dispose(); q.film = null; } if (!q.film) { q.film = new T.Texture(v); q.film.minFilter = T.LinearFilter; q.film.generateMipmaps = false; q.film.format = T.RGBFormat; } q.m.material.map = q.film; if (shot(v) !== v.seen) { v.seen = shot(v); q.film.needsUpdate = true; this.touch(); } }
      else if (q.m.material.map !== q.still) { q.m.material.map = q.still; this.touch(); } }
    if (!paused && !this.room) { this.clock_ = (this.clock_ || 0) + Math.min(.05, (t - (this.last || t)) / 1000); if (!(t - this.stepped < 30)) { this.stepped = t; this.M.walk(this.clock_); this.strolled = true; } } this.last = t;
    const same = !this.dirty; if (same && !this.strolled) { if (this.look_) { this.look_ = false; this.point(); } return; } this.dirty = this.look_ = this.strolled = false; const M = this.M; if (!this.room) head.hidden = this.at.v < this.outside().v * .8; aim(this.cam, this.at, this.w, this.hh); this.point();
    if (this.shadow) { this.R.shadowMap.needsUpdate = true; this.shadow = false; this.R.render(M.S, this.cam); } if (!same) M.reflect(this.R, this.cam, this.at, this.w * d, this.hh * d); this.R.render(M.S, this.cam);
    /* A room's name stands on its floor, close under the wall, beside its neighbour and never on it. Where on the floor is
       asked of the picture: over the wall a name hid the first face, and at one set place on the floor it lay on the top
       of the first Pro standing there (Texture, Garden and Neon on a wide screen). So it takes the first place, of a few
       from the wall outwards, that is clear of its room's faces, and keeps it while it is. Where none is (a phone, whose
       faces out here are smaller than a name) it keeps the one it has unless another is better by a good deal: taking
       the best at every frame, a name hopped a pixel or two back and forth as the building turned */
    const put = {}, on = (x, y, z) => { const p = new T.Vector3(x, y, z).project(this.cam); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.hh]; };
    for (const { id } of this.P.rooms) { if (!this.tag[id]) continue; const r = this.M.rooms[id], b = this.tag[id], w = b.wide || (b.wide = b.offsetWidth || b.textContent.length * 7 + 14), h = b.high || (b.high = b.offsetHeight || 24);
      b.hidden = on(r.x + .12, .04, r.z + .32)[0] < 0 && on(r.x + r.w, .04, r.z + .32)[0] < w + 12; if (b.hidden) continue;      // a room gone off the left has no name on the screen: walked along, every name of the row gathered at the left edge. (Only one gone off: a narrow room in full sight keeps its name)
      const round = this.M.discs.filter(d => piece[d.id].f === id).map(d => { const at = (x, y) => { const p = d.g.localToWorld(new T.Vector3(x, y, .04)).project(this.cam); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.hh]; }, c = at(0, 0), a = at(d.r, 0), e = at(0, d.r); return [c[0], c[1], Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, Math.hypot(e[0] - c[0], e[1] - c[1]) || 1]; });
      const clear = z => { const [x, y] = on(r.x + .12, .04, r.z + z); return Math.min(9, ...round.map(([cx, cy, rx, ry]) => ((clamp(cx, x + 4, x + 4 + w) - cx) / rx) ** 2 + ((clamp(cy, y - h * .62, y + h * .38) - cy) / ry) ** 2)); };
      const has = b.z ? clear(b.z) : -1; if (has < 1.1) { const q = [.32, .44, .2, .56, .62, .1].map(z => [clear(z), z]); b.z = (q.find(c => c[0] >= 1.1) || q.reduce((a, c) => c[0] > a[0] + .15 ? c : a, b.z ? [has, b.z] : q[0]))[1]; }
      const [x, y] = on(r.x + .12, .04, r.z + b.z), l = Math.max(x, put[r.z] || 0); put[r.z] = l + w + 5; b.style.left = l + "px"; b.style.top = y + "px"; }
  }
};

/* ---------- between the wall, the building, the clock and the catalogue ---------- */
const has3d = () => { try { const g = document.createElement("canvas").getContext("webgl"), x = g && g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); return !!g; } catch (e) { return false; } };
let now = null, wallWorks = has3d();
if (!wallWorks) $("to-wall").hidden = $("to-building").hidden = true;
/* closer than a view can show it: the piece at its material, on the wall. Stepping back from there, or Back, returns to
   that view and the same piece */
function nearer(place, id) { place.told = turned = true; go(wall, id, true); wall.from = [place, id]; }
const came = place => wall.from && wall.from[0] === place ? wall.from[1] : undefined;
function go(place, arg, near) {
  wall.from = null;
  if (now && now.c) { now.c.hidden = true; if (now !== place) now.rest(); } film([]); pick.off(); shown = undefined; label(null); card.classList.remove("thru"); cue.hidden = true; roomTags.replaceChildren(); bar.replaceChildren(); oclock.hidden = tip.hidden = head.hidden = true; now = place;
  root.classList.toggle("gal", !!place); stage.hidden = !place; if ($("list")) $("list").hidden = !!place;      // one main at a time, said as well as shown
  for (const [a, p] of [["to-wall", wall], ["to-building", building], ["to-clock", clock], ["to-catalogue", null]]) if (p === place) $(a).setAttribute("aria-current", "page"); else $(a).removeAttribute("aria-current");
  if (!place) { dispatchEvent(new Event("resize")); return; }      // the list's bar can be measured only now
  scrollTo(0, 0);
  try { if (!place.c) place.make(); place.c.hidden = false; place.show(arg, near); }
  catch (e) { console.error(e); if (place === wall) { wallWorks = false; $("to-wall").hidden = $("to-building").hidden = true; const h = location.hash; h && h !== "#wall" ? go(null) : go(clock); } else go(null); }
}
function fromAddress() {
  said = null; under = [];
  let h = location.hash.slice(1), m; try { h = decodeURIComponent(h); } catch (e) {}
  if (h === "clock") go(clock, came(clock));
  else if (h === "building") wallWorks ? go(building, came(building)) : go(clock);
  else if (h === "wall" && wallWorks) go(wall, "all");
  else if (wallWorks && (m = /^face-(.+)$/.exec(h)) && piece[m[1]]) go(wall, m[1]);
  else if (wallWorks && (m = /^family-(.+?)(-pro)?$/.exec(h)) && family[m[1]]) go(wall, { family: m[1], pro: !!m[2] });
  else if (!h || h === "wall") go(wallWorks ? wall : clock);
  else if (wallWorks && /^(face|family)-/.test(h)) go(wall, "all");      // a piece that has gone
  else { go(null); const e = $(h); if (e) e.scrollIntoView(); else scrollTo(0, 0); }
}
/* what you were looking at comes with you: the same piece, at the same size, on the same wall */
const held = () => now === wall ? (wall.kind === "piece" && !wall.entry && wall.focus[0] !== "+" ? wall.focus : wall.kind === "family" && piece[wall.focus].f !== "next" ? { family: piece[wall.focus].f } : null) : now === clock ? (clock.min < clock.hung.length ? clock.piece(clock.min).id : null) : now === building ? building.piece || building.mark || (building.room ? { family: building.room } : null) : null;
/* to the building a piece comes with its family round it; so does the one you are standing too close to */
const housed = () => { const h = now === wall && (wall.entry || wall.kind === "stuff" || wall.kind === "dots") ? wall.focus : held(); return typeof h === "string" && family[piece[h].f] ? { family: piece[h].f, mark: h } : typeof h === "string" ? null : h; };
for (const [i, p] of [["to-building", building], ["to-clock", clock]]) $(i).addEventListener("click", e => { if (p === building && !wallWorks) return; e.preventDefault(); if (now !== p) { turned = !!now; go(p, p === building ? housed() : held()); } else if (p === building) while (building.M && (building.piece || building.room)) building.back(); });
$("to-wall").addEventListener("click", e => { e.preventDefault(); if (now === wall && wall.entry) return; const h = held(); turned = !!now && now !== wall; now !== wall && typeof h === "string" && piece[h] ? go(wall, h, true) : go(wall); });
if ($("to-gallery")) $("to-gallery").hidden = false;
/* the list's own bar and menu go to places in the list, not to the walls of the same name */
$("catalogue").addEventListener("click", e => { const a = !e.metaKey && !e.ctrlKey && e.target.closest('a[href^="#family-"], a[href^="#face-"]'), to = a && $(a.getAttribute("href").slice(1)); if (to) { e.preventDefault(); to.scrollIntoView(); } });
addEventListener("hashchange", () => { if (!(window.gallery && window.gallery.go)) return;      /* not begun, or broken: the list has the page (noGallery). The box of that name answers to window.gallery too */ const ours = performance.now() - quiet < 1500; quiet = 0; if (ours && location.hash === said) return; fromAddress(); });
addEventListener("resize", () => now && now.touch());
/* On the way in anything at all steps back, and that was so of the picture only: a key pressed before anything had been
   clicked went to the page, and a scroll or a tap on the card itself went to nothing */
const entering = () => now === wall && wall.c && wall.entry;
addEventListener("keydown", e => { if (!entering() || e.target === wall.c || e.ctrlKey || e.metaKey || e.altKey || !/^(Arrow|Escape$|Enter$| $|-$|\+$)/.test(e.key)) return;
  if (e.target.closest && e.target.closest("a, button, input, summary") && !/^(Arrow|Escape)/.test(e.key)) return;      // Enter on a button is that button
  e.preventDefault(); wall.leave(); });
cue.addEventListener("wheel", e => { if (!entering() || cue.scrollHeight > cue.clientHeight + 1) return;      /* a card too tall for its screen scrolls itself */ e.preventDefault(); wall.roll(); }, { passive: false });
cue.addEventListener("click", e => { if (entering() && !e.target.closest("button")) wall.leave(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) film([]); else now && now.touch(); });
/* The buttons are made again as the view changes. The one that had the keyboard's focus has it still, or the picture
   does, so a press never sends you back to the top of the page */
let kept = null;
addEventListener("pointerdown", () => { kept = null; }, true);
const hold = () => { const a = document.activeElement; if (a && a !== document.body) { kept = $("gallery").contains(a) ? a.textContent : null; return; } if (kept === null || !now || !now.c) return; (!cue.hidden && cue.querySelector(".big") || [...bar.querySelectorAll("button")].find(b => !b.hidden && b.textContent === kept) || now.c).focus({ preventScroll: true }); };
const loop = t => { requestAnimationFrame(loop); hold(); if (document.hidden || !now || !now.c || !W() || !H()) return; try { now.frame(t); } catch (e) { if (!now.told) { now.told = true; console.error(e); } } };
$("places").hidden = false; fromAddress(); requestAnimationFrame(loop);
window.gallery = { wall, building, clock, go, get now() { return now; }, playing: () => playing.filter(i => !films[i].paused).length };
}

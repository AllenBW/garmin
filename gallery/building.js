/* The building: a museum on a street, its front taken off, with a room for every family. Hills behind it, the
   earth under the road, and the hour's own light. Drawn with three.js r128 (gallery/three.min.js, MIT), which is
   fetched only when someone comes here. Lengths are in units of about a metre and a half; y = 0 is the pavement,
   z = 0 the open front, and the rooms go back from there. */
var FLOOR = 2.86, DEEP = 1.5, TOWER = 1.9, DISC = .57;
/* the rooms, worked out from the families: newest at the top, the useful ones by the street. Of the ways to stack
   them, the one that shows the faces largest in a view this wide and high (pixels) */
function planRooms(families, faces, w, h) {
  const useful = f => faces.some(x => x.f === f.id && x.shelf), order = [...families.filter(f => !useful(f)), ...families.filter(useful)];
  const list = order.map(f => { const n = faces.filter(x => x.f === f.id).length; return { id: f.id, n, need: n < 2 ? 2.3 : Math.ceil(n / 2) * (2 * DISC + .1) + .45 }; });
  let best = null;
  for (let cap = Math.max(...list.map(r => r.need)); cap < 44; cap += .5) {
    const rows = []; let sum = 99; for (const r of list) { if (sum + r.need > cap) { rows.push([]); sum = 0; } rows[rows.length - 1].push(r); sum += r.need; }
    const wide = Math.max(...rows.map(q => q.reduce((s, r) => s + r.need, 0))), high = rows.length * FLOOR, scale = Math.min(w / ((wide + TOWER) * 1.07 + 1.2), h / (high + 2.1));
    if (!best || scale > best.scale + 1e-6) best = { rows, w: wide, h: high, scale };
  }
  const rooms = []; best.rows.forEach((q, i) => { const all = q.reduce((s, r) => s + r.need, 0); let x = 0; for (const r of q) { const rw = best.w * r.need / all; rooms.push({ id: r.id, n: r.n, x, y: best.h - (i + 1) * FLOOR, w: rw }); x += rw; } });
  return { w: best.w, h: best.h, rooms, floors: best.rows.length, key: rooms.map(r => r.id + r.y).join() };
}
/* a floor for each (the wall is the family's own paint and material); a family not named here takes a pair of its own from ROOM */
const LOOK = { texture: '#8f83b8', neon: '#120f1a', garden: '#4fae62', terrain: '#7fb6c9', household: '#fff6e0', picture: '#d9566f', whole: '#2b2b30', sky: '#e9ecf5', everyday: '#ff7a45', jobs: '#8a5a34' };
const ROOM = ['#8f83b8', '#7fb6c9', '#d9566f', '#4fae62'];
const mid_of = q => q[q.length >> 1];
function buildMuseum(T, env, plan, FACES, families) {
  const S = new T.Scene(), rooms_lit = [], discs = [], rooms = {}, glow = [], front = [], movers = [], BW = plan.w, BH = plan.h, full = BW + TOWER;
  const mats = {}, mat = (c, o) => o ? new T.MeshLambertMaterial({ color: c, ...o }) : mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c }));
  const put = (g, m, x, y, z, par = S, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; par.add(o); return o; };
  const box = (x, y, z, w, h, d, c, par, o) => put(new T.BoxGeometry(w, h, d), typeof c === "string" ? mat(c, o) : c, x + w / 2, y + h / 2, z + d / 2, par);
  const flat = c => new T.MeshBasicMaterial({ color: c });
  const BRICK = '#c4573c', TRIM = '#f6efe2', back = -DEEP - 4.2;

  /* sky: a dome, two colours, stars and a moon after dark */
  const sky = new T.Mesh(new T.SphereGeometry(150, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
    uniforms: { top: { value: new T.Color() }, low: { value: new T.Color() }, night: { value: 0 }, sun: { value: new T.Vector3(0, 1, 0) }, warm: { value: new T.Color() } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;varying vec3 d;uniform vec3 top,low,sun,warm;uniform float night;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(d);vec3 c=mix(low,top,smoothstep(-.02,.42,n.y));float s=dot(n,normalize(sun));c=mix(c,warm,(1.-night)*(.75*smoothstep(.9965,.998,s)+.35*pow(max(s,0.),60.)));
vec3 g=floor(n*95.),f=fract(n*95.)-.5;float k=h(g);c+=night*step(.985,k)*smoothstep(.32,.05,length(f))*(.35+.65*h(g+3.))*smoothstep(.03,.2,n.y);
vec3 m=normalize(vec3(-.36,.30,-.88));float a=dot(n,m);c=mix(c,vec3(1.,.96,.86),night*smoothstep(.99905,.99915,a));gl_FragColor=vec4(c,1.);}` }));
  sky.position.set(full / 2, 0, 0); S.add(sky);
  /* hills, the far ones bluer */
  const hills = [[-34, 7.5, .11, 1, '#5f9a5c', '#17264a'], [-52, 12.5, .07, 4, '#5f8fae', '#1c2c5a'], [-74, 18, .045, 9, '#8fb3d6', '#25356b']].map(([z, h, f, p, day, night]) => {
    const s = new T.Shape(); s.moveTo(-130, -3); for (let x = -130; x <= 130; x += 2) s.lineTo(x, h * (.55 + .25 * Math.sin(x * f + p) + .13 * Math.sin(x * f * 2.3 + p * 2) + .05 * Math.sin(x * f * 5.1))); s.lineTo(130, -3);
    const m = new T.Mesh(new T.ShapeGeometry(s), flat(day)); m.position.set(full / 2, 0, z); S.add(m); return { m, day: new T.Color(day), night: new T.Color(night) }; });

  /* the ground: grass behind, a pavement, the road, the far kerb, and the earth cut open below */
  const SIDE = 75, X0 = full / 2 - SIDE, EDGE = 6.3;
  const plane = (y, z0, z1, c) => { const m = put(new T.PlaneGeometry(SIDE * 2, z1 - z0), mat(c), full / 2, y, (z0 + z1) / 2, S, false); m.rotation.x = -Math.PI / 2; return m; };
  plane(-.02, -74, .2, '#79b364'); plane(0, -.05, 1.75, '#d9d3c7'); plane(-.12, 1.75, 5.35, '#4a4a52'); plane(0, 5.35, EDGE, '#d9d3c7');
  box(X0, -.12, 1.7, SIDE * 2, .13, .09, '#b9b2a4'); box(X0, -.12, 5.31, SIDE * 2, .13, .09, '#b9b2a4');
  for (let x = X0; x < full / 2 + SIDE; x += 2.4) if (Math.abs(x + .55 - full) > 1.5) box(x, -.115, 3.5, 1.1, .006, .09, '#f3e7b0');
  for (let k = 0; k < 6; k++) box(full - TOWER / 2 - .95 + k * .36, -.115, 1.95, .2, .006, 3.2, '#f4f1ea');       // the crossing leads to the door
  const strata = env.canvas(1024, 512, g => { const L = ['#5b3d2a', '#6f4a31', '#86593a', '#6a4a37', '#94704c', '#5e473c', '#473732']; g.fillStyle = L[0]; g.fillRect(0, 0, 1024, 512);
    L.forEach((c, i) => { if (!i) return; g.fillStyle = c; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 1024; x += 8) g.lineTo(x, 26 + i * 62 + 9 * Math.sin(x / 1024 * 6.2832 * (1 + i % 3) + i * 2) + 4 * Math.sin(x / 1024 * 6.2832 * 7 + i)); g.lineTo(1024, 512); g.fill(); });
    for (let k = 0; k < 150; k++) { const x = (k * 379) % 1024, y = 34 + (k * 211) % 470, r = 2 + (k * 7) % 9; g.fillStyle = k % 3 ? 'rgba(255,235,205,.20)' : 'rgba(20,8,0,.25)'; g.beginPath(); g.ellipse(x, y, r * 1.5, r, k, 0, 7); g.fill(); } });
  strata.wrapS = T.RepeatWrapping; strata.repeat.set(6, 1); put(new T.PlaneGeometry(SIDE * 2, 13), new T.MeshLambertMaterial({ map: strata }), full / 2, -6.5, EDGE, S, false);

  /* the building: brick sides and back, a stair tower with the door, cream floors, a flat roof */
  const bricks = (w, h) => { const t = env.canvas(256, 256, g => { g.fillStyle = '#b04c33'; g.fillRect(0, 0, 256, 256); for (let r = 0; r < 16; r++) for (let c = -1; c < 5; c++) { const q = (r * 5 + c * 3) % 4; g.fillStyle = ['#cb5f42', '#c4573c', '#d06a4b', '#bd5238'][(q + 4) % 4]; g.fillRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 16 + 2, 60, 12.5); } }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / 1.9, h / 1.9); return new T.MeshLambertMaterial({ map: t }); };
  const wallIn = .14;
  box(-wallIn, 0, back, wallIn, BH + .5, -back, bricks(-back, BH)); box(0, 0, back, BW, BH + .3, -back - DEEP - .1, mat(BRICK));
  const tower = box(BW, 0, back, TOWER, BH + 1.15, -back + .22, bricks(TOWER, BH));
  box(BW - .06, BH + 1.15, back - .06, TOWER + .12, .14, -back + .34, TRIM);
  box(-wallIn - .06, BH + .39, back, BW + wallIn + .06, .24, -back + .1, TRIM); box(.1, BH + .62, back + .1, BW - .2, .03, -back - .1, '#8d8f96');
  for (let i = 0; i <= plan.floors; i++) { const y = i * FLOOR; if (i) box(0, y - .06, -DEEP, BW, .46 - (i === plan.floors ? .02 : 0), DEEP + .06, TRIM); }
  const pane = (x, y, z, w, h, turn) => { box(x - w / 2 - .06, y - .06, z - (turn ? w / 2 : .02), turn ? .05 : w + .12, h + .12, turn ? w + .12 : .05, TRIM); const m = new T.Mesh(new T.PlaneGeometry(w, h), flat('#24364a')); m.position.set(x - (turn ? w / 2 + .07 : 0), y + h / 2, z + (turn ? .06 : .036)); if (turn) m.rotation.y = -Math.PI / 2; S.add(m); glow.push({ m, day: new T.Color('#3b5a78'), night: new T.Color('#ffcf73'), on: ((x * 7 + y * 13 + z * 5) | 0) % 5 !== 0 }); };
  for (let i = 1; i < plan.floors; i++) for (const k of [-.42, .42]) pane(BW + TOWER / 2 + k, i * FLOOR + .7, .24, .5, 1.15);
  for (let i = 0; i < plan.floors; i++) for (let k = 0; k < 2; k++) { const z = -DEEP - .9 - k * 1.7, g = pane(-wallIn - .02 + .35, i * FLOOR + .75, z, .7, 1.1, true); }
  /* the door, its steps, its awning */
  const dx = BW + TOWER / 2; box(dx - .62, .16, .2, 1.24, 1.72, .06, TRIM); for (const k of [-.27, .27]) { const m = new T.Mesh(new T.PlaneGeometry(.5, 1.5), flat('#24364a')); m.position.set(dx + k, .16 + .8, .275); S.add(m); glow.push({ m, day: new T.Color('#2b4258'), night: new T.Color('#ffdf9a'), on: true }); }
  box(dx - .85, 0, .2, 1.7, .08, .62, '#efe9dd'); box(dx - .74, .08, .2, 1.48, .08, .36, '#efe9dd');
  const awn = put(new T.BoxGeometry(1.6, .05, .75), mat('#ffc93c'), dx, 2.12, .56); awn.rotation.x = .28;
  /* its name, down the tower and on the roof */
  const sign = (words, w, h, px, ink, ground, size) => { const t = env.canvas(px, Math.round(px * h / w), g => { const W = px, Hh = Math.round(px * h / w); if (ground) { g.fillStyle = ground; g.fillRect(0, 0, W, Hh); } g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${size}px "Helvetica Neue",Arial,sans-serif`; words(g, W, Hh); }); t.minFilter = T.LinearFilter; return t; };
  const big = Math.min(BW * .62, 7), roofSign = new T.Mesh(new T.PlaneGeometry(big, big * .125), new T.MeshBasicMaterial({ transparent: true, map: sign((g, w, h) => g.fillText('WATCH FACES', w / 2, h / 2 + 4), big, big * .125, 1024, '#ffffff', null, 132) })); roofSign.position.set(BW * .5, BH + .62 + big * .0625, -.35); S.add(roofSign);
  for (let k = 0; k < 5; k++) box(BW * .5 - big * .45 + k * big * .225, BH + .5, -.5, .05, big * .035 + .1, .05, '#3a3a42');
  /* on the roof: a skylight, a water tank, two trees */
  const tank = put(new T.CylinderGeometry(.62, .62, 1.05, 20), mat('#a8764a'), BW * .16, BH + 1.45, -3.4); put(new T.ConeGeometry(.72, .5, 20), mat('#6d4a30'), BW * .16, BH + 2.2, -3.4); for (const a of [-.4, .4]) for (const b of [-.4, .4]) box(BW * .16 + a - .04, BH + .5, -3.4 + b - .04, .08, .5, .08, '#3a3a42');
  const tree = (x, z, s = 1, y = 0) => { put(new T.CylinderGeometry(.06 * s, .09 * s, 1.1 * s, 8), mat('#6b4a35'), x, y + .55 * s, z); put(new T.IcosahedronGeometry(.62 * s, 1), mat('#3f9150'), x, y + 1.5 * s, z); put(new T.IcosahedronGeometry(.42 * s, 1), mat('#57ab5e'), x + .32 * s, y + 1.22 * s, z + .15 * s); };
  tree(BW * .84, -2.8, .7, BH + .5); tree(BW * .93, -2.2, .55, BH + .5);

  /* the rooms */
  const atlas = env.texture('gallery/all.webp'), halo = env.halo();
  const cellUV = (g, i) => { const u = i % 8 / 8, v = 1 - ((i >> 3) + 1) / 8, a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setXY(k, u + .0012 + a.getX(k) * .1226, v + .0012 + a.getY(k) * .1226); return g; };
  const disc = (f, x, y, z, r, par) => {
    const g = new T.Group(); g.position.set(x, y, z); par.add(g);
    const rim = new T.Mesh(new T.CylinderGeometry(r * 1.035, r * 1.035, .07, 48), mat('#1a1a1d')); rim.rotation.x = Math.PI / 2; rim.castShadow = true; g.add(rim);
    const m = new T.Mesh(cellUV(new T.CircleGeometry(r, 48), FACES.indexOf(f)), new T.MeshBasicMaterial({ map: atlas })); m.position.z = .041; g.add(m);
    const h = new T.Mesh(new T.PlaneGeometry(r * 3.6, r * 3.6), new T.MeshBasicMaterial({ map: halo, color: f.w, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); h.position.z = -.03; g.add(h); glow.push({ halo: h });
    m.userData.id = f.id; discs.push({ id: f.id, m, g, r }); };
  for (const R of plan.rooms) {
    const floor = LOOK[R.id] || ROOM[R.id.length % 4], wall = mid_of(FACES.filter(f => f.f === R.id)).w, G = new T.Group(); G.position.set(R.x, R.y, 0); S.add(G); const w = R.w, z = -DEEP, h = FLOOR - .06, base = R.y ? .4 : .1; rooms[R.id] = { ...R, h: FLOOR, G };
    const q = FACES.filter(f => f.f === R.id), fam = families.find(f => f.id === R.id), paper = env.paper('walls/' + fam.t + '.webp'); paper.wrapS = paper.wrapT = T.RepeatWrapping; if (fam.t === 'sky') { paper.repeat.set(w / 5, h / 5); paper.offset.set(.5 - w / 10, .5 - h / 10); } else paper.repeat.set(w / 2.2, h / 2.2);
    /* the paper of its first piece, tinted: light and shade about the room's own colour */
    const pm = new T.MeshLambertMaterial({ color: new T.Color(wall).multiplyScalar(1.28), map: paper, emissive: new T.Color(wall), emissiveMap: paper, emissiveIntensity: 0 }), lit = rooms_lit.push(pm), pw = put(new T.PlaneGeometry(w, h), pm, w / 2, h / 2, z + .005, G, false);
    box(0, .1, z, w, base - .1 + .004, DEEP + .03, floor, G); if (R.x > .1) box(-.05, base, z, .1, h - base, .62, TRIM, G);
    const n = q.length, cols = n < 2 ? 1 : Math.ceil(n / 2), rowsN = n < 2 ? 1 : 2, r = n < 2 ? .92 : Math.min(.575, (w - .3) / cols / 2 - .03), mid = base + (h - base) / 2;
    const free = q.filter(f => !f.p), pro = q.filter(f => f.p), order = free.length === pro.length ? [free, pro] : [q.slice(0, cols), q.slice(cols)];
    (rowsN === 1 ? [q] : order).forEach((row, k) => { const s = Math.min((w - .3) / cols, 1.62); row.forEach((f, i) => disc(f, w / 2 + (i - (row.length - 1) / 2) * s, rowsN === 1 ? mid : mid + (k ? -1 : 1) * (r + .02), z + .07, r, G)); });
  }
  /* the pavement and the road: trees, lamps, people, a bus */
  const lamps = []; for (let k = -4; k <= 4; k++) { const x = full / 2 + k * 8.6 + 3.1; if (x > -1.2 && x < full + .6) continue; lampAt(x); } lampAt(-1.05); lampAt(full + .75);
  function lampAt(x) { box(x - .035, 0, 1.45, .07, 2.5, .07, '#2c2c34'); box(x - .035, 2.44, 1.45, .07, .06, .5, '#2c2c34'); const m = new T.Mesh(new T.SphereGeometry(.13, 14, 10), flat('#fff')); m.position.set(x, 2.38, 1.88); S.add(m); const h = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: halo, color: '#ffc36b', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); h.position.set(x, 2.38, 1.9); S.add(h); lamps.push({ m, h }); }
  for (const x of [-2.6, -7.4, -12.5, full + 2.4, full + 7.1, full + 12.2, full + 17]) tree(x, 1.1, 1.05);
  for (let k = 0; k < 26; k++) tree(full / 2 + ((k * 47) % 97 - 48) * 1.1, -14 - (k * 31) % 17, 1.5 + (k % 4) * .3);
  /* the neighbours, lower, so the hills show */
  const TOWN = ['#e9d3a7', '#b9cfd6', '#e8b7a0', '#d8d4e6', '#c9d8b6', '#f0c58c'];
  for (const side of [-1, 1]) { let x = side < 0 ? -.9 : full + .75; for (let k = 0; k < 7; k++) { const w = 3.3 + (k * 7 + (side > 0 ? 3 : 0)) % 4 * .7, fl = Math.max(2, Math.round(plan.floors * [.55, .75, .5, .8, .6, .5, .7][(k + (side > 0 ? 2 : 0)) % 7])), h = fl * 1.95, c = TOWN[(k * 2 + (side > 0 ? 1 : 0)) % 6]; const a = side < 0 ? x - w : x;
    box(a, 0, -5, w, h, 5, c); box(a - .05, h, -5.05, w + .1, .16, 5.12, TRIM); const nw = Math.floor(w / 1.1); for (let f = 0; f < fl; f++) for (let j = 0; j < nw; j++) { const px = a + (j + .5) * w / nw; if (!f && j === (nw >> 1)) { box(px - .3, 0, 0, .6, 1.3, .05, ['#24506b', '#8a2f2a', '#2f6b46'][k % 3]); continue; } pane(px, f * 1.95 + .55, .0, .5, .95); } x += side * (w + (k === 2 ? 3.4 : .06)); } }
  const COATS = ['#ff5a36', '#2f57d6', '#ffc93c', '#1e1e20', '#38a169', '#d9566f', '#7a5bd0', '#ffffff'], SKIN = ['#8a5a3c', '#e5b48f', '#5a3a28', '#c98d64'];
  const person = (x, z, c, y = 0, s = 1) => { const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); S.add(g); put(new T.CylinderGeometry(.075, .15, .62, 14), mat(COATS[c % 8]), 0, .36, 0, g); put(new T.SphereGeometry(.105, 16, 12), mat(SKIN[c % 4]), 0, .79, 0, g); return g; };
  for (const [x, c] of [[dx - .2, 3], [dx + .25, 5], [BW * .62, 1], [BW * .655, 0], [BW * .2, 4]]) front.push(person(x, x > BW ? 1.05 : .9, c));
  plan.rooms.forEach((R, i) => { const g = person(R.x + (i % 2 ? .28 : R.w - .3), -.25, i * 3 + 1, R.y + (R.y ? .4 : .1), .8); front.push(g); });
  for (const [x, v, c] of [[-6, .55, 2], [full * .3, -.42, 6], [full + 5, -.6, 7], [full * .7, .5, 0]]) { const g = person(x, 1.28 + (v < 0 ? .22 : 0), c); g.traverse(o => o.castShadow = false); movers.push({ g, x, v, wrap: 16 }); front.push(g); }
  { const bus = new T.Group(); S.add(bus); const b = (x, y, z, w, h, d, c) => { const m = box(x, y, z, w, h, d, c, bus); m.castShadow = false; return m; }; b(-1.9, .1, -.55, 3.8, 1.15, 1.1, '#e23b2e'); b(-1.86, .62, -.57, 3.5, .42, 1.14, '#cfe6f2'); b(-1.9, 1.25, -.55, 3.8, .08, 1.1, '#ffffff'); for (const x of [-1.2, 1.2]) { const m = put(new T.CylinderGeometry(.24, .24, 1.16, 18), mat('#1d1d22'), x, .13, 0, bus, false); m.rotation.x = Math.PI / 2; } bus.position.set(-11, -.1, 4.3); movers.push({ g: bus, x: -11, v: 2.1, wrap: 34 }); front.push(bus); }
  { const car = new T.Group(); S.add(car); for (const [x, y, w, h, d, c] of [[-.95, .12, 1.9, .34, .84, '#2f57d6'], [-.55, .44, 1.05, .3, .74, '#cfe0ee']]) box(x, y, -d / 2, w, h, d, c, car); for (const x of [-.58, .58]) { const m = put(new T.CylinderGeometry(.17, .17, .88, 16), mat('#1d1d22'), x, .1, 0, car); m.rotation.x = Math.PI / 2; } car.position.set(-4.2, -.1, 2.3); front.push(car); }

  const sun = new T.DirectionalLight('#fff', 1); sun.castShadow = true; const q = Math.max(full, BH) * .75 + 3; Object.assign(sun.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 1, far: 100 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
  sun.target.position.set(full / 2, BH * .4, -1); S.add(sun, sun.target); const air = new T.HemisphereLight('#fff', '#fff', .6); S.add(air);
  const lerp = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k), cl = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  function light(h) {
    const e = Math.sin((h - 6.5) / 12.5 * Math.PI), day = h < 6.5 || h > 19 ? 0 : Math.max(0, e), up = cl(day, 0, .22), low = 1 - cl(day, 0, .55), a = (h - 6.5) / 12.5 * Math.PI, dir = new T.Vector3(-Math.cos(a) * 24, 7 + Math.max(0, e) * 22, 26);
    sun.position.copy(sun.target.position).add(dir); sun.color.copy(lerp('#fff4e2', '#ff9a4d', low)); sun.intensity = up * .62;
    air.color.copy(lerp('#6f7be0', '#ffffff', up)); air.groundColor.copy(lerp('#3a3470', '#f0dcc8', up)); air.intensity = .5 + .1 * up;
    const u = sky.material.uniforms; u.top.value.copy(lerp(lerp('#0c1138', '#3f8fe0', up), '#6a6fc8', up * low * .6)); u.low.value.copy(lerp(lerp('#2c3478', '#d5ecf8', up), '#ffb27a', up * low)); u.night.value = 1 - up; u.sun.value.set(-Math.cos(a) * .7, .06 + .62 * Math.max(0, e), -.62); u.warm.value.copy(lerp('#fffbe8', '#ffd09a', low));
    for (const o of hills) o.m.material.color.copy(o.night).lerp(o.day, up).lerp(new T.Color('#d98a6a'), up * low * .3);
    for (const o of glow) if (o.halo) o.halo.material.opacity = .42 * (1 - up); else o.m.material.color.copy(o.on ? o.night : new T.Color('#141c3c')).lerp(o.day, up);
    for (const m of rooms_lit) m.emissiveIntensity = .5 * (1 - up);
    for (const l of lamps) { l.m.material.color.copy(lerp('#ffe3ae', '#f2f2ee', up)); l.h.material.opacity = .6 * (1 - up); } roofSign.material.color.copy(lerp('#ffe9b8', '#7c2514', up));
  }
  /* in a room, nobody stands in the way */
  const enter = id => { for (const g of front) g.visible = !id; };
  /* the street goes about its day */
  const walk = t => { for (const m of movers) { const span = full + m.wrap * 2, x = ((m.x + m.v * t + m.wrap) % span + span) % span - m.wrap; m.g.position.x = x; if (m.wrap < 20) m.g.position.y = Math.abs(Math.sin(t * 5 + m.x)) * .035; } };
  /* what never moves is drawn in one go for each colour: a few dozen drawings a frame instead of a thousand */
  const lots = new Map(), still = o => { if (!o.isMesh || Array.isArray(o.material) || !o.material.isMeshLambertMaterial || o.material.map || o.children.length) return false; for (let p = o.parent; p; p = p.parent) if (front.includes(p) || movers.some(m => m.g === p)) return false; return true; };
  S.updateMatrixWorld(true); S.traverse(o => { if (still(o)) { const k = o.material.uuid + o.castShadow; lots.has(k) ? lots.get(k).push(o) : lots.set(k, [o]); } });
  for (const q of lots.values()) { if (q.length < 2) continue; const P = [], N = [], v = new T.Vector3(), nm = new T.Matrix3(); for (const o of q) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = g.attributes; nm.getNormalMatrix(o.matrixWorld); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); const m = new T.Mesh(g, q[0].material); m.castShadow = q[0].castShadow; m.receiveShadow = true; S.add(m); for (const o of q) { o.parent.remove(o); o.geometry.dispose(); } }
  return { S, sun, discs, rooms, light, enter, walk, plan, w: full, h: BH };
}
/* where to stand: x, y, z the point looked at, yaw and tilt in radians, v = how many units fill the height there */
function aim(cam, o, W, H) {
  const f = cam.fov * Math.PI / 360, D = o.v / 2 / Math.tan(f); cam.aspect = W / H; cam.near = o.near ? Math.max(.1, D - o.near) : .3; cam.far = D + 260;
  cam.position.set(o.x + Math.sin(o.yaw) * Math.cos(o.tilt) * D, Math.max(.35, o.y + Math.sin(o.tilt) * D), o.z + Math.cos(o.yaw) * Math.cos(o.tilt) * D); cam.lookAt(o.x, o.y, o.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
if (typeof module !== 'undefined') module.exports = { buildMuseum, aim, planRooms };

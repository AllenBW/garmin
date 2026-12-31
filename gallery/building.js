/* The building: a museum with its roof off, on a block of earth by a street. Every family has a room in its own two
   flat colours, with a thing in it to say what the family is about; the faces hang on the back wall, the Pros stand on
   plinths, and the polished floor gives all of them back. By day the sun of that hour rakes across it; after dark the
   faces are the light. Drawn with three.js r128 (gallery/three.min.js, MIT), which is fetched only when someone comes
   here. Lengths are about a metre and a half; y = 0 is the floor, x goes right and z towards you. */
var DEEP = 4, WALL = 2.3, STEP = 1.5, DISC = .67, LEAN = .84;
/* the rooms, worked out from the families in their order, newest at the back, the useful ones by the door. Of the ways
   to break them into rows, the one that shows the faces largest in a view this wide and high (pixels) */
function planRooms(families, faces, w, h) {
  const useful = f => faces.some(x => x.f === f.id && x.shelf), order = [...families.filter(f => !useful(f)), ...families.filter(useful)];
  const list = order.map(f => { const q = faces.filter(x => x.f === f.id), n = q.filter(x => !x.p).length || q.length; return { id: f.id, need: Math.max(2.3, n * STEP + .4) }; });
  let best = null;
  for (let cap = Math.max(...list.map(r => r.need)); cap < 70; cap += .5) {
    const rows = []; let sum = 99; for (const r of list) { if (sum + r.need > cap) { rows.push([]); sum = 0; } rows[rows.length - 1].push(r); sum += r.need; }
    const wide = Math.max(...rows.map(q => q.reduce((s, r) => s + r.need, 0))), loose = rows.reduce((s, q) => s + wide - q.reduce((s, r) => s + r.need, 0), 0) / rows.length / wide;
    const scale = Math.min(w / (wide * 1.12 + .6), h / 1.2 / ((rows.length * DEEP + 1.5) * Math.sin(LEAN) + WALL * Math.cos(LEAN))) * (1 - loose * .25);
    if (!best || scale > best.scale + 1e-6) best = { rows, w: wide, scale };
  }
  const rooms = []; best.rows.forEach((q, i) => { const all = q.reduce((s, r) => s + r.need, 0); let x = 0; for (const r of q) { const rw = best.w * r.need / all; rooms.push({ id: r.id, x, z: i * DEEP, w: rw, d: DEEP }); x += rw; } });
  return { w: best.w, d: best.rows.length * DEEP, rooms, rows: best.rows.length, key: rooms.map(r => r.id + r.z).join() };
}
/* wall and floor; a family not named here takes a pair from ROOM */
const LOOK = { seasons: ['#cfe3ef', '#d99a3c'], linger: ['#dcbcd8', '#33426b'], texture: ['#e6e2f0', '#9a8fc0'], neon: ['#1b1626', '#120f1a'], garden: ['#dff0e2', '#3f9f56'], terrain: ['#f1dfc8', '#6fabc2'], household: ['#ffcf33', '#fff6e0'], picture: ['#ff9fb6', '#d2506a'], whole: ['#f6f3ea', '#26262b'], sky: ['#2f57d6', '#dfe6f4'], everyday: ['#fff1dc', '#ff7340'], jobs: ['#e9b06a', '#f0dfc6'] };
const ROOM = [['#cfe6ee', '#2f7f96'], ['#ffd9c2', '#e0683c'], ['#e9dcf5', '#7a5bd0'], ['#e8efc9', '#7f9b3a']];
function buildMuseum(T, env, plan, FACES, families) {
  const S = new T.Scene(), discs = [], rooms = {}, halos = [], walkers = [], gloss = [], BW = plan.w, BD = plan.d, t = .12, F = .04;
  const mats = {}, mat = c => mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c })), flat = c => new T.MeshBasicMaterial({ color: c });
  const put = (g, m, x, y, z, par, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; par.add(o); return o; };
  const box = (par, x, y, z, w, h, d, c) => put(new T.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c, x + w / 2, y + h / 2, z + d / 2, par);

  /* a polished floor: what stands on it is seen in it, clearest where it meets the wall. The reflection is a second,
     smaller picture taken from under the floor; the floor looks itself up in that */
  const mirror = { map: { value: null }, m: { value: new T.Matrix4() }, k: { value: .3 }, soft: { value: 0 } };
  const polish = s => { Object.assign(s.uniforms, { mMap: mirror.map, mM: mirror.m, mK: mirror.k, mS: mirror.soft });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mM;varying vec4 vM;varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vM=mM*vec4(vW,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mMap;uniform float mK,mS;varying vec4 vM;varying vec3 vW;')
      .replace('#include <dithering_fragment>', `vec2 q=vM.xy/vM.w;float far=mod(vW.z,${DEEP.toFixed(1)})/${DEEP.toFixed(1)},b=mS*(.15+far*1.5),l=max(0.,log2(b*700.));vec3 r=vec3(0.);float n=0.;
for(int i=-2;i<=2;i++)for(int j=-1;j<=1;j++){float g=exp(-.4*float(i*i)-.7*float(j*j));r+=g*texture2D(mMap,q+b*vec2(float(j)*.5,float(i)*.55),l).rgb;n+=g;}r/=n;
vec3 v=normalize(cameraPosition-vW);float k=mK*(.62+.38*pow(1.-abs(v.y),1.5));gl_FragColor.rgb=gl_FragColor.rgb*(1.-k*.55)+r*k;`); };
  const shine = {}, floor = c => { if (!shine[c]) { shine[c] = new T.MeshLambertMaterial({ color: c }); shine[c].onBeforeCompile = polish; shine[c].userData.gloss = true; } return shine[c]; };

  /* the block of earth it stands on, the street in front, and the table under both */
  const land = new T.Group(); S.add(land); const X0 = -1.7, X1 = BW + 1.7, Z0 = -1.5, Z1 = BD + 4.5, THICK = 1.5, TOP = -.16, LW = X1 - X0, LD = Z1 - Z0;
  const table = put(new T.PlaneGeometry(260, 260), mat('#ffc93c').clone(), BW / 2, TOP - THICK, BD / 2, land, false); table.rotation.x = -Math.PI / 2; table.userData.keep = true;
  const strata = env.canvas(1024, 256, g => { const L = ['#6d4a30', '#84583a', '#9c6d47', '#7a5440', '#b08359', '#6b5145']; g.fillStyle = L[0]; g.fillRect(0, 0, 1024, 256);
    L.forEach((c, i) => { if (!i) return; g.fillStyle = c; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 1024; x += 8) g.lineTo(x, 6 + i * 40 + 7 * Math.sin(x / 1024 * 6.2832 * (1 + i % 3) + i * 2) + 3 * Math.sin(x / 1024 * 6.2832 * 7 + i)); g.lineTo(1024, 256); g.fill(); });
    for (let k = 0; k < 90; k++) { const x = (k * 379) % 1024, y = 18 + (k * 211) % 230, r = 2 + (k * 7) % 7; g.fillStyle = k % 3 ? 'rgba(255,235,205,.28)' : 'rgba(20,8,0,.25)'; g.beginPath(); g.ellipse(x, y, r * 1.5, r, k, 0, 7); g.fill(); } }); strata.wrapS = T.RepeatWrapping;
  const cut = new T.MeshLambertMaterial({ map: strata }), side = (w, x, z, turn) => { const g = new T.PlaneGeometry(w, THICK), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * w / 9); const m = put(g, cut, x, TOP - THICK / 2, z, land); m.rotation.y = turn; };
  side(LW, (X0 + X1) / 2, Z1, 0); side(LD, X0, (Z0 + Z1) / 2, -Math.PI / 2); side(LD, X1, (Z0 + Z1) / 2, Math.PI / 2);
  const sheet = (z0, z1, y, c) => box(land, X0, y - .2, z0, LW, .2, z1 - z0, c), K = BD + .25;                      // grass, pavement, road, kerb
  sheet(Z0, K, TOP, '#6fb364'); sheet(K, K + 1.35, TOP + .02, '#e6dfd2'); sheet(K + 1.35, Z1 - .45, TOP - .06, '#4a4a55'); sheet(Z1 - .45, Z1, TOP + .02, '#e6dfd2');
  const RZ = (K + 1.35 + Z1 - .45) / 2, door = BW * (BW > 14 ? .4 : .5); for (let x = X0 + .4; x < X1 - 1; x += 1.9) if (Math.abs(x + .45 - door) > 1.4) box(land, x, TOP - .06, RZ - .04, .9, .006, .08, '#f3e7b0');
  for (let k = 0; k < 6; k++) box(land, door - 1 + k * .36, TOP - .06, K + 1.45, .2, .006, Z1 - K - 2, '#f7f3ea');   // the crossing leads to the door
  const base = box(land, -.25, TOP, -.25, BW + .5, .16, BD + .5, floor('#efe9de'));
  box(land, door - .85, TOP, BD + .25, 1.7, .1, .55, '#f7f3ea');
  const tree = (x, z, s) => { put(new T.CylinderGeometry(.06 * s, .09 * s, 1.1 * s, 8), mat('#6b4a35'), x, TOP + .55 * s, z, land); put(new T.IcosahedronGeometry(.62 * s, 1), mat('#3f9150'), x, TOP + 1.5 * s, z, land); put(new T.IcosahedronGeometry(.42 * s, 1), mat('#57ab5e'), x + .32 * s, TOP + 1.22 * s, z + .15 * s, land); };
  tree(X0 + .75, BD * .22, .8); tree(X1 - .7, BD * .4, .9); tree(X0 + .7, BD * .72, .95); tree(X1 - .75, BD * .84, .75);
  const life = new T.Group(); land.add(life); const lamps = [], halo = env.halo(); for (const x of [X0 + .5, door - 2.6, door + 2.6, X1 - .5]) { box(life, x - .03, TOP, K + 1.1, .06, 1.75, .06, '#2c2c34'); const m = put(new T.SphereGeometry(.13, 14, 10), flat('#fff'), x, TOP + 1.85, K + 1.13, life, false), h = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: halo, color: '#ffc36b', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); h.position.copy(m.position); h.rotation.x = -LEAN; life.add(h); lamps.push({ m, h }); }

  /* the rooms */
  const atlas = env.texture('gallery/all.webp'), glowOf = env.glow();
  const A = env.across || 8, cell = (g, i) => { const u = i % A / A, v = 1 - (Math.floor(i / A) + 1) / A, a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setXY(k, u + .0012 + a.getX(k) * (1 / A - .0024), v + .0012 + a.getY(k) * (1 / A - .0024)); return g; };
  const inks = new T.MeshBasicMaterial({ map: atlas });
  const disc = (f, x, y, z, r, par, tilt = 0) => {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.x = -tilt; par.add(g);
    put(new T.CylinderGeometry(r * 1.035, r * 1.035, .07, 96), mat('#1a1a1d'), 0, 0, 0, g).rotation.x = Math.PI / 2;
    const m = new T.Mesh(cell(new T.CircleGeometry(r, 48), FACES.indexOf(f)), inks); m.position.z = .041; g.add(m); m.userData.id = f.id;
    /* its own light on whatever is behind it */
    const h = new T.Mesh(new T.PlaneGeometry(r * 4.4, r * 4.4), new T.MeshBasicMaterial({ map: halo, color: '#888', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); h.position.z = -.036; g.add(h); halos.push(h); glowOf(FACES.indexOf(f), h.material.color);
    discs.push({ id: f.id, m, g, r, tilt }); };
  const extrude = (s, d, c, par) => { const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), mat(c)); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  /* someone on a bench, looking at the wall */
  const sitter = (par, x, y, z) => { put(new T.CylinderGeometry(.08, .13, .4, 14), mat('#ffc93c'), x, y + .2, z, par); put(new T.SphereGeometry(.105, 16, 12), mat('#8a5a3c'), x, y + .51, z, par); const l = put(new T.CylinderGeometry(.055, .055, .26, 10), mat('#26262b'), x, y + .03, z - .16, par); l.rotation.x = Math.PI / 2; put(new T.CylinderGeometry(.05, .05, .3, 10), mat('#26262b'), x, y - .15, z - .29, par); };
  plan.rooms.forEach((R, at) => {
    const { id, x, z, w, d } = R, [wall, ground] = LOOK[id] || ROOM[id.length % 4], G = new T.Group(); G.position.set(x, 0, z); S.add(G); rooms[id] = { ...R, h: WALL, G };
    const q = FACES.filter(f => f.f === id), fam = families.find(f => f.id === id), free = q.filter(f => !f.p), pro = free.length ? q.filter(f => f.p) : [], row = free.length ? free : q, use = q.some(f => f.shelf), B = (...a) => box(G, ...a);
    B(0, 0, 0, w, F, d, floor(ground)); B(0, 0, 0, w, WALL, t, wall);
    /* the family's material, drawn into the paint and no louder than that */
    const paper = env.paper('walls/' + fam.t + '.webp'); paper.wrapS = paper.wrapT = T.RepeatWrapping; paper.repeat.set(w / 2.2, WALL / 2.2);
    put(new T.PlaneGeometry(w - t, WALL), new T.MeshLambertMaterial({ color: new T.Color(wall).multiplyScalar(1.24), map: paper }), w / 2, WALL / 2, t + .004, G, false);
    if (id !== 'garden') { B(0, 0, 0, t, WALL, d * .5, wall); B(0, 0, d * .5, t, .42, d * .5, wall); } else { B(0, 0, 0, t, WALL, d * .2, wall); B(0, 0, .1, .2, .5, d - .2, '#2f8f4a'); }
    if (x + w > BW - .1) { B(w - t, 0, 0, t, WALL, d * .4, wall); B(w - t, 0, d * .4, t, .42, d * .6, wall); }
    if (z + d > BD - .1) for (const [a, b] of [[x, Math.min(x + w, door - .55)], [Math.max(x, door + .55), x + w]]) if (b > a + .02) B(a - x, 0, d - t, b - a, .42, t, '#fbf8f1');
    const n = row.length, gap = Math.min((w - .3) / n, 1.75), r = n < 2 ? .82 : Math.min(DISC, gap * .455), y = use ? 1.5 : n < 2 ? 1.26 : 1.42;
    row.forEach((f, i) => disc(f, w / 2 + .03 + (i - (n - 1) / 2) * gap, y, t + .06, r, G));
    pro.forEach((f, i) => { const s = Math.min((w - .5) / pro.length, 1.6), a = Math.min(.43, s * .42), X = w / 2 + .03 + (i - (pro.length - 1) / 2) * s, Z = d * .56, side = a * 1.5; B(X - side / 2, F, Z - .16, side, .34, .32, id === 'neon' ? '#2b2438' : '#ffffff'); disc(f, X, .38 + a * 1.02, Z, a, G, .16); });
    if (use) { B(.3, .52, t + .02, w - .55, .07, .5, id === 'jobs' ? '#c98f4e' : '#ffffff'); for (const a of [.5, w - .6]) B(a, F, t + .1, .07, .48, .36, '#5b4630'); }

    /* the thing in the room */
    const mid = d * .62;
    if (id === 'texture') for (let k = 0; k < 7; k++) B(.35 + k * (w - .7) / 7, F, d - .82, (w - .7) / 7 - .1, .01, .34, floor(['#c8553a', '#e6e2f0', '#b3263c', '#5c5f78', '#26242e', '#2f8f86', '#f2b94b'][k]));      // a rack of swatches
    if (id === 'seasons') {                                                          // one tree with a season in each part of its crown, and the leaves it has dropped
      const X = w * .76, Z = d * .74; put(new T.CylinderGeometry(.045, .08, .46, 12), mat('#6b4a35'), X, F + .23, Z, G);
      ['#ffffff', '#ffb02e', '#4f9f4a', '#f7a8c4'].forEach((c, k) => put(new T.IcosahedronGeometry(.25, 1), mat(c), X + [-.15, .17, .19, -.17][k], F + [.86, .82, .62, .64][k], Z + [-.12, -.1, .13, .14][k], G));
      for (let k = 0; k < 16; k++) { const a = k * 2.4, R = .2 + .04 * k, m = put(new T.CylinderGeometry(.05, .05, .008, 7), mat(['#c8452e', '#ffcf33', '#a8551f'][k % 3]), X + Math.cos(a) * R, F + .006, Z + Math.sin(a) * R * .8, G); m.visible = m.position.x < w - t; } }
    if (id === 'linger') {                                                           // a bench, with the last of the sun on the floor, and the only visitor who has sat down
      const lean = .5, pane = (a, b) => { const s = new T.Shape(), X = u => w * .16 + u * .92, Y = v => v * .62; s.moveTo(X(a) + lean * Y(b), Y(b)); s.lineTo(X(a + .9) + lean * Y(b), Y(b)); s.lineTo(X(a + .9) + lean * Y(b + .9), Y(b + .9)); s.lineTo(X(a) + lean * Y(b + .9), Y(b + .9)); const m = new T.Mesh(new T.ShapeGeometry(s), floor('#ffcf8a')); m.rotation.x = -Math.PI / 2; m.position.set(0, F + .006, d - .5); m.receiveShadow = true; G.add(m); };
      for (const a of [0, 1, 2]) for (const b of [0, 1]) pane(a, b);
      const X = w * .62, Z = d - .72; B(X - .8, F + .27, Z, 1.6, .07, .34, '#ff7a59'); for (const a of [-.66, .58]) B(X + a, F, Z + .05, .08, .27, .24, '#26262b');
      sitter(G, X + .22, F + .34, Z + .15); }
    if (id === 'whole') ['#f3f1ea', '#ffb02e', '#f2589a', '#5aa6ff'].forEach((c, i) => B(t, F, 1.15 + i * .5, w - t, .01, .34, floor(c)));
    if (id === 'household') for (let a = 0; a < 4; a++) for (let b = 0; b < 6; b++) if ((a + b) % 2) B(t + a * (w - t) / 4, F, t + b * (d - t) / 6, (w - t) / 4, .008, (d - t) / 6, floor('#1e1e20'));
    if (id === 'terrain') for (let k = 0; k < 5; k++) { const s = new T.Shape(); for (let a = 0; a <= 60; a++) { const q = a / 60 * Math.PI * 2, R = (1.3 - k * .24) * (1 + .16 * Math.sin(q * 2 + k * .5) + .1 * Math.sin(q * 3 + 1)), X = Math.cos(q) * R * 1.2, Y = Math.sin(q) * R * .62; a ? s.lineTo(X, Y) : s.moveTo(X, Y); } const m = extrude(s, .13, ['#9ec9d6', '#c5dcc4', '#e6d9a8', '#e0b98a', '#ffffff'][k], G); m.rotation.x = -Math.PI / 2; m.position.set(w / 2, F + k * .13, mid + .1); }
    if (id === 'sky') { put(new T.CylinderGeometry(1.08, 1.08, .1, 64), mat('#ffffff'), w / 2, F + .05, mid + .1, G); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832, m = B(0, F + .1, 0, .05, .015, .17, '#2f57d6'); m.position.x = w / 2 + Math.sin(a) * .9; m.position.z = mid + .1 - Math.cos(a) * .9; m.rotation.y = -a; }
      const g = new T.Shape(); g.moveTo(0, 0); g.lineTo(1, 0); g.lineTo(0, .9); const m = extrude(g, .05, '#ffc93c', G); m.rotation.y = Math.PI / 2; m.position.set(w / 2 - .025, F + .1, mid + .6); }     // a sundial, and its shadow is right
    if (id === 'garden') { const c = ['#f38bb0', '#b58cf0', '#f6d047', '#ffffff', '#ff7a5c']; for (let k = 0; k < 34; k++) { const a = (k * 73 % 97) / 97, b = (k * 41 % 89) / 89, X = .5 + a * (w - .9), Z = 1.2 + b * (d - 1.6); if (Math.abs(Z - d * .56) < .34) continue; put(new T.SphereGeometry(.06 + .05 * b, 10, 8), mat(c[k % 5]), X, .17 + .16 * a, Z, G); B(X - .01, F, Z - .01, .02, .13 + .16 * a, .02, '#1f6f36'); } }
    if (id === 'neon') ['#ff6f91', '#58e0d0', '#ffb347'].forEach((c, i) => { const m = put(new T.BoxGeometry(w - .7, .04, .04), flat(c), w / 2, F + .05, 1 + i * .24, G, false); });
    if (id === 'picture') { B(w / 2 - 1, F, mid, 2, .32, .5, '#ffffff'); B(w / 2 - .55, F, mid + .9, .5, .5, .5, '#ffcf33'); put(new T.SphereGeometry(.26, 24, 16), mat('#2f57d6'), w / 2 + .5, F + .26, mid + 1.1, G); put(new T.ConeGeometry(.28, .56, 28), mat('#2f8f86'), w / 2 + 1.15, F + .28, mid + .8, G); }   // time as shapes
    if (id === 'everyday') { put(new T.CylinderGeometry(.62, .62, .07, 40), mat('#ffffff'), w / 2, .52, mid, G); put(new T.CylinderGeometry(.05, .26, .48, 16), mat('#26262b'), w / 2, .28, mid, G); for (const [a, c] of [[-1, '#ffcf33'], [1, '#2f57d6'], [0, '#ffffff']]) { const X = w / 2 + a * .98, Z = mid + (a ? 0 : .95); put(new T.CylinderGeometry(.24, .24, .07, 24), mat(c), X, .36, Z, G); put(new T.CylinderGeometry(.03, .14, .32, 12), mat('#26262b'), X, .2, Z, G); } }
    if (id === 'jobs') { const n = Math.max(2, Math.round(w / 2.6)); for (let k = 0; k < n; k++) { const X = w * (k + .5) / n; put(new T.CylinderGeometry(.22, .22, .07, 24), mat('#ff5a36'), X, .46, 1.35, G); put(new T.CylinderGeometry(.03, .12, .42, 12), mat('#333333'), X, .25, 1.35, G); }
      B(w * .3, F + .5, mid + .25, w * .4, .08, .8, '#c98f4e'); for (const a of [.32, .67]) B(w * a, F, mid + .4, .1, .5, .5, '#5b4630'); }
  });

  /* people, for scale: a few in the rooms, the rest walking by, and a bus */
  const COATS = ['#ff5a36', '#2f57d6', '#ffc93c', '#1e1e20', '#38a169', '#d9566f', '#7a5bd0', '#ffffff'], SKIN = ['#8a5a3c', '#e5b48f', '#5a3a28', '#c98d64'], ends = [new T.Plane(new T.Vector3(1, 0, 0), -X0), new T.Plane(new T.Vector3(-1, 0, 0), X1)];
  const own = {}, clipped = c => own[c] || (own[c] = new T.MeshLambertMaterial({ color: c, clippingPlanes: ends }));       // the street ends where the earth is cut
  const person = (par, x, z, c, m = mat) => { const g = new T.Group(); g.position.set(x, 0, z); par.add(g); put(new T.CylinderGeometry(.075, .15, .62, 14), m(COATS[c % 8]), 0, .36, 0, g); put(new T.SphereGeometry(.105, 16, 12), m(SKIN[c % 4]), 0, .79, 0, g); return g; };
  plan.rooms.forEach((R, i) => { if (R.w > 4) person(rooms[R.id].G, R.w * (i % 2 ? .05 : .95), R.d * (.8 + i % 3 * .04), i * 3 + 1); }); person(life, door + .3, BD + .75, 5); person(life, door + .55, BD + .7, 3);
  for (const [x, v, c, z] of [[.1, .5, 2, .55], [.42, -.42, 6, .95], [.7, .56, 0, .62], [.9, -.36, 7, 1]]) walkers.push({ g: person(life, 0, K + z, c, clipped), x: X0 + x * LW, v, wrap: .4, hop: 1 });
  for (const o of walkers) o.g.traverse(m => m.castShadow = false);
  const drive = (x, v, z, parts, wheels, r, wide) => { const g = new T.Group(); life.add(g); for (const [a, y, b, w, h, d, c] of parts) box(g, a, y, b, w, h, d, clipped(c)).castShadow = false; for (const a of wheels) put(new T.CylinderGeometry(r, r, wide, 18), clipped('#1d1d22'), a, r, 0, g, false).rotation.x = Math.PI / 2; g.position.set(0, TOP - .06, z); walkers.push({ g, x, v, wrap: 2.2 }); };
  drive(X0 + LW * .66, 1.5, RZ + .5, [[-1.7, .16, -.42, 3.4, .95, .84, '#e23b2e'], [-1.66, .56, -.44, 3.2, .36, .88, '#cfe6f2'], [-1.7, 1.1, -.42, 3.4, .07, .84, '#ffffff']], [-1.05, 1.05], .2, .88);
  drive(X0 + LW * .2, -1.1, RZ - .52, [[-.85, .12, -.36, 1.7, .3, .72, '#2f57d6'], [-.5, .42, -.32, .95, .27, .64, '#cfe0ee']], [-.52, .52], .16, .76);

  const sun = new T.DirectionalLight('#fff', 1); sun.castShadow = true; const reach = Math.hypot(LW, LD) * .56 + 1; Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 110 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .025;
  sun.target.position.set(BW / 2, 0, BD / 2 + 1); S.add(sun, sun.target); const air = new T.HemisphereLight('#fff', '#fff', .6); S.add(air);
  const lerp = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k), cl = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  function light(h) {
    const e = Math.sin((h - 6.5) / 12.5 * Math.PI), day = h < 6.5 || h > 19 ? 0 : Math.max(0, e), up = cl(day, 0, .22), low = 1 - cl(day, 0, .55), a = (h - 6.5) / 12.5 * Math.PI;
    sun.position.copy(sun.target.position).add(new T.Vector3(-Math.cos(a) * 32, 7 + Math.max(0, e) * 30, 17)); sun.color.copy(lerp('#fff4e2', '#ff9a4d', low)); sun.intensity = up * .72;
    air.color.copy(lerp('#7a80d6', '#ffffff', up)); air.groundColor.copy(lerp('#2a2766', '#f0dcc8', up)); air.intensity = .6 - .08 * up;
    table.material.color.copy(lerp('#2f3692', '#ffc93c', up)); S.background = lerp('#12153f', '#fbc638', up); mirror.k.value = .82 - .42 * up;
    for (const o of halos) { o.material.opacity = .6 * (1 - up); o.visible = up < 1; }
    for (const l of lamps) { l.m.material.color.copy(lerp('#ffe3ae', '#f2f2ee', up)); l.h.material.opacity = .7 * (1 - up); }
  }
  /* standing in a room, the rows before and behind it and the street are out of the way */
  const enter = id => { const r = id && rooms[id]; for (const k in rooms) rooms[k].G.visible = !r || rooms[k].z === r.z; life.visible = !r; };
  /* the street goes about its day */
  const walk = t => { for (const m of walkers) { const span = LW + m.wrap * 2; m.g.position.x = X0 - m.wrap + (((m.x - X0 + m.v * t + m.wrap) % span) + span) % span; if (m.hop) m.g.position.y = TOP + .02 + Math.abs(Math.sin(t * 5 + m.x)) * .035; } };
  /* what never moves is drawn in one go for each colour in each room: a couple of hundred drawings, not two thousand */
  S.updateMatrixWorld(true);
  for (const G of [life, land, ...Object.values(rooms).map(r => r.G)]) {
    const lots = new Map(), back = G.matrixWorld.clone().invert(); G.traverse(o => { if (!o.isMesh || !o.material.isMeshLambertMaterial || o.material.map || o.userData.keep) return; for (let p = o; p && p !== G; p = p.parent) if (p === life || walkers.some(m => m.g === p)) return; const k = o.material.uuid + o.castShadow; lots.has(k) ? lots.get(k).push(o) : lots.set(k, [o]); });
    for (const q of lots.values()) { const P = [], N = [], v = new T.Vector3(), nm = new T.Matrix3(), M = new T.Matrix4(); for (const o of q) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = g.attributes; M.multiplyMatrices(back, o.matrixWorld); nm.getNormalMatrix(M); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); const m = new T.Mesh(g, q[0].material); m.castShadow = q[0].castShadow && !q[0].material.userData.gloss; m.receiveShadow = true; G.add(m); if (m.material.userData.gloss) gloss.push(m); for (const o of q) { o.parent.remove(o); o.geometry.dispose(); } }
  }
  S.updateMatrixWorld(true);

  /* the picture from under the floor. Small: it is only ever seen softened */
  const eye = new T.PerspectiveCamera(), to = new T.Vector3(), half = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); let film = null;
  function reflect(R, cam, o, w, h) {                                          // sides of a power of two, so it can be softened
    const W = w > 700 ? 1024 : 512, H = h > 900 ? 1024 : 512; if (!film || film.width !== W || film.height !== H) { if (film) film.dispose(); film = new T.WebGLRenderTarget(W, H, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, stencilBuffer: false }); mirror.map.value = film.texture; }
    eye.projectionMatrix.copy(cam.projectionMatrix); eye.position.set(cam.position.x, 2 * F - cam.position.y, cam.position.z); eye.up.set(0, -1, 0); eye.lookAt(to.set(o.x, 2 * F - o.y, o.z)); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    mirror.m.value.copy(half).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse); mirror.soft.value = .045 / o.v;
    for (const g of gloss) g.visible = false; land.visible = false; R.setRenderTarget(film); R.render(S, eye); R.setRenderTarget(null); for (const g of gloss) g.visible = true; land.visible = true;
  }
  const dry = () => { if (film) film.dispose(); film = null; mirror.map.value = null; };
  return { S, sun, discs, rooms, light, enter, walk, reflect, dry, plan, w: BW, d: BD };
}
/* where to stand: x, y, z the point looked at, yaw and tilt in radians, v = how many units fill the height there */
function aim(cam, o, W, H) {
  const f = cam.fov * Math.PI / 360, D = o.v / 2 / Math.tan(f); cam.aspect = W / H; cam.near = o.near ? Math.max(.1, D - o.near) : Math.max(.3, D * .08); cam.far = D + 160;
  cam.position.set(o.x + Math.sin(o.yaw) * Math.cos(o.tilt) * D, Math.max(.2, o.y + Math.sin(o.tilt) * D), o.z + Math.cos(o.yaw) * Math.cos(o.tilt) * D); cam.lookAt(o.x, o.y, o.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
/* stand so that a box (x0, x1, y0, y1, z0, z1) just fills a frame (left, top, right, bottom, in pixels), seen from this side */
function fitTo(T, cam, b, frame, yaw, tilt, W, H) {
  const o = { x: (b[0] + b[1]) / 2, y: 0, z: (b[4] + b[5]) / 2, yaw, tilt, v: 14 }, p = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3();
  for (let n = 0; n < 9; n++) {
    aim(cam, o, W, H); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { p.set(b[i & 1], b[2 + (i >> 1 & 1)], b[4 + (i >> 2)]).project(cam); const X = (p.x + 1) / 2 * W, Y = (1 - p.y) / 2 * H; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    const k = Math.max((x1 - x0) / (frame[2] - frame[0]), (y1 - y0) / (frame[3] - frame[1])), u = o.v / H; cam.matrixWorld.extractBasis(right, up, p);
    const dx = ((x0 + x1) - (frame[0] + frame[2])) / 2 * u, dy = ((frame[1] + frame[3]) - (y0 + y1)) / 2 * u; o.x += right.x * dx + up.x * dy; o.y += up.y * dy; o.z += right.z * dx + up.z * dy; o.v *= k;
  }
  return o;
}
if (typeof module !== 'undefined') module.exports = { buildMuseum, aim, planRooms, fitTo };

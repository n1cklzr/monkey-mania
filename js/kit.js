// Cartoon rendering kit: stepped toon shading, ink outlines, canvas labels.
import * as T from '../vendor/three.min.js';
export { T };
export const INK = '#1b1033';
export const LAYER_DECOR = 1; // outlines, labels and glows: things a blind paw must never "see"

// Rounded shading steps: cartoony, but shapes still read as solid.
const soft = new T.DataTexture(new Uint8Array(64).map((_, i) => { const u = i / 63, s = (a, b) => { const t = Math.max(0, Math.min(1, (u - a) / (b - a))); return t * t * (3 - 2 * t); }; return 118 + 62 * s(0.02, 0.2) + 50 * s(0.38, 0.6) + 25 * s(0.8, 0.98); }), 64, 1, T.RedFormat);
soft.minFilter = soft.magFilter = T.LinearFilter; soft.needsUpdate = true;
const cache = new Map();
export function toon(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new T.MeshToonMaterial({ color, gradientMap: soft, ...o }));
  return cache.get(k);
}
export const freshToon = (color, o = {}) => new T.MeshToonMaterial({ color, gradientMap: soft, ...o });
export const glow = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o });

const inks = new Map();
function ink(w) {
  if (!inks.has(w)) {
    const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); };
    m.customProgramCacheKey = () => 'ink' + w;
    inks.set(w, m);
  }
  return inks.get(w);
}
// A mesh with an ink line round it. `line` 0 means no outline.
export function mesh(geo, mat, line = 0.012, shadow = true) {
  const m = new T.Mesh(geo, typeof mat === 'string' ? toon(mat) : mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  if (line) { const o = new T.Mesh(geo, ink(line)); o.layers.set(LAYER_DECOR); o.raycast = () => {}; m.add(o); }
  return m;
}
export const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
export const group = (...kids) => { const g = new T.Group(); if (kids.length) g.add(...kids); return g; };

const geos = new Map();
const geo = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
export const box = (w, h, d, r = 0.03) => geo(`b${w},${h},${d},${r}`, () => new T.RoundedBoxGeometry(w, h, d, Math.max(w, h) < 0.12 ? 1 : 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
export const ball = (r, sx = 1, sy = 1, sz = 1, n = r < 0.03 ? 8 : r < 0.07 ? 12 : r < 0.16 ? 16 : 24) => geo(`s${r},${sx},${sy},${sz},${n}`, () => new T.SphereGeometry(r, n, Math.round(n * 0.7)).scale(sx, sy, sz));
export const cyl = (r1, r2, h, n = 24) => geo(`c${r1},${r2},${h},${n}`, () => new T.CylinderGeometry(r1, r2, h, n));
export const pill = (r, l) => geo(`p${r},${l}`, () => new T.CapsuleGeometry(r, l, r < 0.04 ? 3 : 5, r < 0.04 ? 9 : 14));
export const ring = (r, t, arc = Math.PI * 2, n = 32) => geo(`t${r},${t},${arc},${n}`, () => new T.TorusGeometry(r, t, 10, n, arc));
export function tube(points, r, n = 24, seg = 8) { return new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), n, r, seg); }

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  t.redraw = (f) => { g.clearRect(0, 0, w, h); f(g, w, h); t.needsUpdate = true; };
  return t;
}
export function sticker(w, h, tex, decor = true) {
  const m = new T.Mesh(geo(`q${w},${h}`, () => new T.PlaneGeometry(w, h)), new T.MeshBasicMaterial({ map: tex, transparent: true }));
  if (decor) { m.layers.set(LAYER_DECOR); m.raycast = () => {}; }
  return m;
}
export const label = (text, w, h, { px = 128, fill = INK, bg = null, font = 'Lilita' } = {}) => sticker(w, h, canvasTex(Math.round(px * w / h), px, (g, W, H) => {
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, H * 0.22); g.fill(); }
  g.fillStyle = fill; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = H * 0.82; g.font = `${s}px ${font}`; while (g.measureText(text).width > W * 0.9 && s > 8) { s -= 2; g.font = `${s}px ${font}`; }
  g.fillText(text, W / 2, H * 0.54);
}));
let haloTex;
export function halo(color, size) {
  haloTex ||= canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#fff8'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(size); s.layers.set(LAYER_DECOR); s.raycast = () => {}; return s;
}
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// Melt a static group into a handful of meshes. Colours move into the vertices, so hundreds of little
// parts cost one draw call. Anything under an object with userData.live is left alone.
export function bake(root, tint = null) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), bins = new Map(), dead = [];
  const visit = (o) => {
    if (o !== root && o.userData.live) return;
    for (const c of o.children) visit(c);
    if (!o.isMesh || o === root) return;
    const m = o.material, line = o.layers.mask === 2 && m.side === T.BackSide;
    if (!line && !(m.isMeshToonMaterial && !m.map && !m.transparent && m.emissive.getHex() === 0)) return;
    const k = line ? m.customProgramCacheKey() : `toon${m.side}${o.castShadow}`;
    if (!bins.has(k)) bins.set(k, { m, line, cast: o.castShadow, geos: [] });
    let g = o.geometry.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!line) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) m.color.toArray(c, i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); }
    bins.get(k).geos.push(g); dead.push(o);
  };
  visit(root);
  for (const o of dead) { for (const c of [...o.children]) if (!dead.includes(c)) o.parent.attach(c); o.removeFromParent(); }
  for (const b of bins.values()) {
    const g = T.mergeGeometries(b.geos), mat = b.line ? b.m : tint && b.m.side === T.FrontSide ? tint : freshToon('#ffffff', { vertexColors: true, side: b.m.side }), o = new T.Mesh(g, mat);
    if (b.line) { o.layers.set(LAYER_DECOR); o.raycast = () => {}; } else { o.castShadow = b.cast; o.receiveShadow = true; }
    root.add(o);
  }
  return root;
}
export const live = (o) => { o.userData.live = true; return o; };

// ---------- the softer, glossier look for the Blender-made monkeys ----------
// Rounded shading steps, a lit rim and a small shine, so shapes read as solid toys rather than flat cut-outs.
export function vinyl(o = {}) {
  const m = new T.MeshToonMaterial({ color: '#ffffff', gradientMap: soft, ...o });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 vv = normalize(vViewPosition); float rim = pow(1. - clamp(dot(normal, vv), 0., 1.), 2.6) * smoothstep(-.35, .7, normal.y);
      float shine = smoothstep(.955, .985, dot(normal, normalize(normalize(vec3(-.35, .75, .55)) + vv)));
      outgoingLight += (diffuseColor.rgb * .75 + .12) * rim * .7 + shine * .16;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'vinyl';
  return m;
}
// Outlines tinted with a dark version of the surface colour. Vertex alpha scales their width.
const inks2 = new Map();
export function tintInk(w) {
  if (!inks2.has(w)) {
    const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide, vertexColors: true });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)} * color.a;`);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * vec3(.16, .1, .2), .55);');
    };
    m.customProgramCacheKey = () => 'tint' + w; inks2.set(w, m);
  }
  return inks2.get(w);
}

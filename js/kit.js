// Building blocks for the workshop: colours, a batch builder that merges
// many small shapes into one mesh, canvas screens, robots and tweens.
import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

export const C = {
  ink: '#12101f', night: '#1d1836', floor: '#5b4a72', floor2: '#6d5a86', wall: '#6a5c96', wall2: '#7a6aa8',
  trim: '#9b8cff', violet: '#8f7bf0', violet2: '#6b58c4', cyan: '#66e3ff', mint: '#65e6a4', amber: '#ffb45c',
  coral: '#ff7d6b', yellow: '#ffd34d', pink: '#ff9ed2', white: '#f3f1ff', grey: '#b9b3d6', grey2: '#827aa8',
  wood: '#c98b5b', wood2: '#a56a42', green: '#3fae6b', green2: '#2f8a55', red: '#e2503f', blue: '#4f7bff'
};

const tmp = new THREE.Color();

// Batch: collects shapes, then builds at most two meshes (lit and glowing)
export class Batch {
  constructor() { this.lit = []; this.glow = []; }
  add(geo, color, x, y, z, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    tmp.set(color);
    for (let i = 0; i < n; i++) { col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (o.glow ? this.glow : this.lit).push(g);
    return this;
  }
  // y is always the bottom of the shape
  box(w, h, d, c, x = 0, y = 0, z = 0, o = {}) {
    const r = Math.min(o.r ?? 0.05, w / 2.01, h / 2.01, d / 2.01);
    return this.add(new RoundedBoxGeometry(w, h, d, o.s ?? 2, r), c, x, y + h / 2, z, o);
  }
  cyl(rt, rb, h, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.n ?? 28), c, x, y + h / 2, z, o); }
  ball(r, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.SphereGeometry(r, o.n ?? 20, o.m ?? 14), c, x, y, z, o); }
  ring(r, t, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 10, o.n ?? 40, o.arc ?? Math.PI * 2), c, x, y, z, o); }
  shape(pts, depth, c, x, y, z, o = {}) {
    const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    return this.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 18 }), c, x, y, z, o);
  }
  build(shadow = true) {
    const group = new THREE.Group();
    if (this.lit.length) {
      const m = new THREE.Mesh(merge(this.lit), Batch.litMat);
      m.castShadow = m.receiveShadow = shadow;
      group.add(m);
    }
    if (this.glow.length) group.add(new THREE.Mesh(merge(this.glow), Batch.glowMat));
    this.lit = this.glow = null;
    return group;
  }
}
Batch.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
Batch.useMaterial = simple => {
  Batch.litMat = simple
    ? new THREE.MeshLambertMaterial({ vertexColors: true })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 });
};

function merge(list) {
  let n = 0;
  list.forEach(g => { n += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const a = new Float32Array(n * 3);
    let o = 0;
    list.forEach(g => { a.set(g.attributes[name].array, o); o += g.attributes[name].count * 3; });
    out.setAttribute(name, new THREE.BufferAttribute(a, 3));
  }
  list.forEach(g => g.dispose());
  return out;
}

// A flat screen drawn with a 2D canvas
export function screen(w, h, px, draw) {
  const cv = document.createElement('canvas');
  cv.width = px; cv.height = Math.round(px * h / w);
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true }));
  mesh.redraw = (...args) => { ctx.clearRect(0, 0, cv.width, cv.height); draw(ctx, cv.width, cv.height, ...args); tex.needsUpdate = true; };
  mesh.redraw();
  return mesh;
}

export function rounded(ctx, x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
}

// Soft glow that always faces the camera
let glowTex;
export function halo(color, size, opacity = 0.5) {
  if (!glowTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(cv);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
}

// Robot: body, a head that can look around, blinking eyes and two arms
export function robot(accent) {
  const root = new THREE.Group();
  const b = new Batch();
  b.box(0.62, 0.56, 0.5, C.white, 0, 0.14, 0, { r: 0.18, s: 4 });
  b.box(0.3, 0.2, 0.06, accent, 0, 0.3, 0.24, { r: 0.05 });
  b.cyl(0.2, 0.12, 0.12, C.grey2, 0, 0.04, 0);
  const body = b.build(); root.add(body);

  const head = new THREE.Group(); head.position.y = 0.76; root.add(head);
  const h = new Batch();
  h.box(0.86, 0.64, 0.68, C.white, 0, 0, 0, { r: 0.22, s: 5 });
  h.box(0.68, 0.4, 0.08, C.ink, 0, 0.11, 0.32, { r: 0.13, s: 4 });
  h.cyl(0.1, 0.1, 0.08, accent, 0.45, 0.28, 0, { rz: Math.PI / 2 });
  h.cyl(0.1, 0.1, 0.08, accent, -0.45, 0.28, 0, { rz: Math.PI / 2 });
  h.cyl(0.022, 0.022, 0.2, C.grey2, 0, 0.62, 0);
  h.ball(0.07, accent, 0, 0.86, 0, { glow: true });
  head.add(h.build());
  const e = new Batch();
  e.box(0.12, 0.17, 0.03, C.cyan, -0.15, -0.085, 0, { r: 0.05, s: 3, glow: true });
  e.box(0.12, 0.17, 0.03, C.cyan, 0.15, -0.085, 0, { r: 0.05, s: 3, glow: true });
  const eyes = e.build(); eyes.position.set(0, 0.31, 0.365); head.add(eyes);

  const arm = side => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.36, 0.56, 0);
    const a = new Batch();
    a.box(0.14, 0.38, 0.16, C.grey, 0, -0.36, 0, { r: 0.07, s: 3 });
    a.ball(0.095, accent, 0, -0.38, 0);
    pivot.add(a.build()); root.add(pivot);
    return pivot;
  };
  return { root, body, head, eyes, left: arm(-1), right: arm(1), blinkAt: 1 + Math.random() * 3 };
}

/* ---------- tweens ---------- */
const running = new Set();
export const ease = {
  out: t => 1 - (1 - t) ** 3,
  inOut: t => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  line: t => t
};
export const motion = { reduced: false };
export function tween(ms, fn, curve = ease.out) {
  return new Promise(done => {
    if (motion.reduced) { fn(1); done(); return; }
    running.add({ t: 0, ms, fn, curve, done });
  });
}
export function stepTweens(dt) {
  for (const w of running) {
    w.t = Math.min(1, w.t + dt * 1000 / w.ms);
    w.fn(w.curve(w.t));
    if (w.t >= 1) { running.delete(w); w.done(); }
  }
}
export const pause = ms => tween(ms, () => {}, ease.line);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export { THREE };

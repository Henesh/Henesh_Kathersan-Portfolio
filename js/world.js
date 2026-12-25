// The workshop: one floating room with seven places to visit.
import { THREE, C, Batch, screen, rounded, halo, robot, tween, stepTweens, pause, ease, damp, motion } from './kit.js';

const D2R = Math.PI / 180;
const FOV = 28;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Where the camera goes: target, azimuth, polar angle, and the width/height that must fit
const VIEWS = {
  home: { t: V(0, 1.15, 0), az: 45, pol: 58, w: 21.6, h: 15.6 },
  about: { t: V(-5.9, 2.05, 3), az: 66, pol: 70, w: 6, h: 4.9 },
  internship: { t: V(-3.9, 1.75, -3.7), az: 32, pol: 68, w: 7.6, h: 5.2 },
  smartsave: { t: V(4.9, 1.75, -4.1), az: 10, pol: 72, w: 5.6, h: 4.7 },
  projects: { t: V(3.4, 1.05, 2.7), az: 45, pol: 63, w: 5.4, h: 4 },
  lab: { t: V(-1.7, 1.35, 4.8), az: 10, pol: 62, w: 5, h: 3.3 },
  skills: { t: V(-6, 1.25, -0.2), az: 70, pol: 70, w: 5, h: 3.7 },
  contact: { t: V(6, 1.35, 0.7), az: 40, pol: 70, w: 4.6, h: 3.9 }
};
// Where the guide robot waits at each place
const GUIDE = {
  home: V(-0.5, 0, -0.1), about: V(-4, 0, 1.3), internship: V(-0.35, 0, -3.5), smartsave: V(6.75, 0, -5.5),
  projects: V(0.9, 0, 3.3), lab: V(-2.6, 0, 3.1), skills: V(-4.5, 0, 1.2), contact: V(4.5, 0, -0.5)
};
const PINS = {
  about: V(-6, 4.7, 3.6), internship: V(-3.4, 4.75, -5), smartsave: V(5, 4.35, -4.4), projects: V(3.4, 2.7, 2.7),
  lab: V(-1.7, 2.75, 4.8), skills: V(-6.2, 3.1, -0.3), contact: V(6.1, 3.1, 0.7)
};

export function createWorld(canvas, emit) {
  const phone = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  Batch.useMaterial(phone);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;           // shadows are drawn once, not every frame
  let ratio = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.75);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 220);
  const items = [];                                 // things that can be tapped
  const spin = [];                                  // per-frame animations: fn(time, dt)

  const hit = (id, station, parent, w, h, d, x, y, z, o = {}) => {
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
    proxy.position.set(x, y + h / 2, z);
    proxy.visible = false;
    parent.add(proxy);
    const it = { id, station, proxy, hint: o.hint, secret: o.secret, pop: o.pop };
    proxy.userData.item = it;
    items.push(it);
    return it;
  };
  const place = (parent, x, y, z, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g;
  };

  /* ================= light ================= */
  const hemi = new THREE.HemisphereLight('#d9d0ff', '#4a3a5c', 1.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#e6defa', 1.9);
  sun.position.set(9, 16, 7); sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const lamps = [];
  const lamp = (color, power, dist, x, y, z) => {
    const l = new THREE.PointLight(color, power, dist, 1.6); l.position.set(x, y, z); l.userData.p = power; scene.add(l); lamps.push(l); return l;
  };
  const deskLight = lamp(C.amber, 26, 8, -5.4, 2.5, 3.9);
  lamp('#c9b8ff', 15, 9, -4, 3, -3.4);
  if (!phone) { lamp('#a8ecff', 15, 8, 4.6, 3, -3); lamp('#ffc4dd', 13, 7, 3.4, 3.4, 2.7); }

  /* ================= room ================= */
  const room = new Batch();
  room.box(14.6, 0.5, 13.2, C.floor, 0, -0.5, 0, { r: 0.2, s: 3 });
  room.box(15, 0.24, 13.6, C.trim, 0, -0.78, 0, { r: 0.12, s: 3 });
  room.box(13.6, 0.7, 12.2, C.night, 0, -1.45, 0, { r: 0.3, s: 3 });
  room.box(10, 0.7, 8.6, C.ink, 0.2, -2.1, 0.2, { r: 0.3, s: 3 });
  // floor planks
  for (let i = -6; i <= 6; i++) room.box(0.03, 0.012, 12.6, '#322a57', i * 1.04, 0, 0, { r: 0.004, s: 1 });
  // walls
  room.box(0.3, 4.4, 13.2, C.wall, -7.15, 0, 0, { r: 0.1 });
  room.box(14.6, 4.4, 0.3, C.wall2, 0, 0, -6.45, { r: 0.1 });
  room.box(0.42, 0.14, 13.3, C.trim, -7.15, 4.38, 0, { r: 0.06 });
  room.box(14.7, 0.14, 0.42, C.trim, 0, 4.38, -6.45, { r: 0.06 });
  room.box(0.08, 0.2, 13, C.violet2, -6.97, 0, 0, { r: 0.03 });
  room.box(14.4, 0.2, 0.08, C.violet2, 0, 0, -6.27, { r: 0.03 });
  // rug
  room.cyl(1.9, 1.9, 0.03, C.violet2, 0.1, 0.005, 0.4, { n: 56 });
  room.cyl(1.6, 1.6, 0.03, C.violet, 0.1, 0.015, 0.4, { n: 56 });
  room.cyl(1.15, 1.15, 0.03, C.floor2, 0.1, 0.025, 0.4, { n: 56 });
  // window on the left wall
  room.box(0.1, 1.7, 2.3, C.white, -6.98, 2.35, -0.2, { r: 0.05 });
  scene.add(room.build());
  const pane = screen(2.05, 1.45, 256, (x, w, h, day) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    day ? (g.addColorStop(0, '#7cc7ff'), g.addColorStop(1, '#dff3ff')) : (g.addColorStop(0, '#1b1550'), g.addColorStop(1, '#5a3f9c'));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = day ? '#fff3b0' : '#fdf6d8'; x.beginPath(); x.arc(w * 0.7, h * 0.35, h * 0.17, 0, 7); x.fill();
    if (!day) { x.fillStyle = '#fff'; for (let i = 0; i < 22; i++) x.fillRect((i * 97) % w, (i * 53) % (h * 0.7), 2, 2); }
    x.fillStyle = day ? '#5fae7a' : '#2b2160'; x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= 8; i++) x.lineTo(i * w / 8, h * (0.8 - 0.14 * Math.abs(Math.sin(i * 1.7)))); x.lineTo(w, h); x.fill();
    x.fillStyle = '#f3f1ff'; x.fillRect(w / 2 - 4, 0, 8, h); x.fillRect(0, h / 2 - 4, w, 8);
  });
  pane.position.set(-6.91, 3.2, -0.2); pane.rotation.y = Math.PI / 2; scene.add(pane);

  // sky: stars and a soft glow under the island
  const starGeo = new THREE.BufferGeometry();
  { const n = phone ? 160 : 320, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = 45 + Math.random() * 40, t = Math.random() * 6.28, p = Math.acos(2 * Math.random() - 1); a.set([r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)], i * 3); }
    starGeo.setAttribute('position', new THREE.BufferAttribute(a, 3)); }
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#cfc8ff', size: 2, sizeAttenuation: false, transparent: true, opacity: 0.8 }));
  scene.add(stars);
  const under = halo(C.violet, 26, 0.35); under.position.set(0, -4, 0); scene.add(under);

  /* ================= about: Henesh's desk ================= */
  {
    const g = place(scene, -6, 0, 3);
    const b = new Batch();
    b.box(1.3, 0.12, 3, C.wood, 0, 0.98, 0, { r: 0.05 });
    for (const z of [-1.3, 1.3]) { b.box(1.1, 0.98, 0.12, C.wood2, 0, 0, z); }
    b.box(0.95, 0.62, 0.7, C.violet2, 0.02, 0.34, 0.85); b.box(0.04, 0.05, 0.3, C.white, 0.51, 0.62, 0.85, { r: 0.02 });
    b.box(0.3, 0.05, 0.62, C.ink, -0.3, 1.1, -0.3); b.box(0.08, 0.35, 0.12, C.ink, -0.34, 1.1, -0.3);
    b.box(0.1, 0.95, 1.6, C.ink, -0.3, 1.36, -0.3, { r: 0.05 });
    b.box(0.34, 0.05, 0.95, C.white, 0.25, 1.1, -0.3, { r: 0.025 });
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) b.box(0.075, 0.03, 0.08, j === 1 && i === 4 ? C.cyan : C.grey, 0.15 + j * 0.1, 1.145, -0.68 + i * 0.095, { r: 0.012, s: 1 });
    b.box(0.17, 0.06, 0.12, C.white, 0.3, 1.1, 0.42, { r: 0.03 });
    // picture frame
    b.box(0.1, 1.62, 1.32, C.wood, -0.92, 2.55, 0.95, { r: 0.04 });
    // chair
    b.box(0.85, 0.14, 0.85, C.violet, 1.25, 0.62, -0.3, { r: 0.07 }); b.box(0.14, 0.95, 0.8, C.violet, 1.68, 0.8, -0.3, { r: 0.07 });
    b.cyl(0.05, 0.05, 0.5, C.grey2, 1.25, 0.12, -0.3); b.cyl(0.36, 0.42, 0.08, C.grey2, 1.25, 0.03, -0.3);
    g.add(b.build());
    const mon = screen(1.46, 0.82, 384, (x, w, h, t = 0) => {
      x.fillStyle = '#0d0b1c'; x.fillRect(0, 0, w, h);
      const cols = ['#9b8cff', '#66e3ff', '#65e6a4', '#ffb45c', '#f3f1ff'];
      for (let r = 0; r < 9; r++) {
        let p = 22 + (r % 3) * 18;
        for (let k = 0; k < 4; k++) {
          const l = 24 + ((r * 37 + k * 53) % 70);
          if (r * 4 + k < t) rounded(x, p, 16 + r * 22, l, 10, 5, cols[(r + k) % 5]);
          p += l + 10;
        }
      }
    });
    mon.position.set(-0.235, 1.83, -0.3); mon.rotation.y = Math.PI / 2; g.add(mon);
    let typed = 0; spin.push((t, dt) => { typed += dt * 6; if (Math.floor(typed) !== mon.last && current !== 'projects') { mon.last = Math.floor(typed); mon.redraw(mon.last % 48); } });
    new THREE.TextureLoader().load('assets/henesh-frame.jpg', tex => {
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.38), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      m.position.set(-0.86, 3.36, 0.95); m.rotation.y = Math.PI / 2; g.add(m);
    });
    // lamp
    const l = new Batch();
    l.cyl(0.2, 0.24, 0.06, C.ink, 0, 0, 0); l.cyl(0.03, 0.03, 0.75, C.grey, 0, 0.05, 0);
    l.cyl(0.13, 0.32, 0.32, C.amber, 0, 0.72, 0, { glow: true });
    const lampG = place(g, -0.1, 1.1, 1.2); lampG.add(l.build());
    const lh = halo(C.amber, 2.6, 0.55); lh.position.y = 0.85; lampG.add(lh); lampG.halo = lh;
    api_lamp = lampG;
    hit('lamp', 'about', lampG, 0.8, 1.2, 0.8, 0, 0, 0, { secret: true, hint: 'Flip the light', pop: lampG });
    // mug of teh tarik
    const m = new Batch();
    m.cyl(0.12, 0.1, 0.24, C.coral, 0, 0, 0); m.cyl(0.1, 0.1, 0.02, '#c8854c', 0, 0.225, 0); m.ring(0.07, 0.02, C.coral, 0.13, 0.12, 0);
    m.ball(0.05, '#f3dfc8', 0.02, 0.25, 0.02); m.ball(0.04, '#f3dfc8', -0.04, 0.25, -0.02);
    const mug = place(g, 0.38, 1.1, 0.72); mug.add(m.build());
    const steam = [0, 1, 2].map(i => { const s = halo('#ffffff', 0.25, 0.16); mug.add(s); s.off = i / 3; return s; });
    spin.push(t => steam.forEach(s => { const p = (t * 0.35 + s.off) % 1; s.position.set(Math.sin(p * 6 + s.off * 9) * 0.05, 0.3 + p * 0.6, 0); s.material.opacity = 0.2 * Math.sin(p * Math.PI) * (mug.boost || 1); }));
    hit('mug', 'about', mug, 0.6, 0.7, 0.6, 0, 0, 0, { secret: true, hint: 'Still hot', pop: mug });
    parts.mug = mug;
    hit('frame', 'about', g, 0.4, 1.7, 1.5, -0.8, 2.5, 0.95);
    hit('desk', 'about', g, 1.8, 2.4, 3.2, 0, 0, 0);
    // plant
    const pl = place(scene, -6.25, 0, 5.5);
    const pb = new Batch();
    pb.cyl(0.42, 0.3, 0.6, C.coral, 0, 0, 0); pb.cyl(0.37, 0.37, 0.03, '#4a2f28', 0, 0.59, 0);
    pl.add(pb.build());
    const lv = new Batch();
    for (let i = 0; i < 9; i++) { const a = i * 0.7, t = 0.35 + (i % 3) * 0.22; lv.box(0.26, 1.15 - (i % 3) * 0.15, 0.05, i % 2 ? C.green : C.green2, Math.cos(a) * t * 0.7, 0.55, Math.sin(a) * t * 0.7, { r: 0.12, s: 3, rz: -Math.cos(a) * t, rx: Math.sin(a) * t }); }
    const leaves = new THREE.Group(); leaves.add(lv.build()); pl.add(leaves); parts.leaves = leaves;
    hit('plant', 'about', pl, 1.3, 1.9, 1.3, 0, 0, 0, { secret: true, hint: 'Water it', pop: pl });
  }

  /* ================= internship: agents at work ================= */
  const bots = [];
  {
    const g = place(scene, -4, 0, -3.8);
    const b = new Batch();
    b.box(5.6, 0.16, 4.4, C.violet2, 0, 0, 0, { r: 0.08 }); b.box(5.7, 0.06, 4.5, C.trim, 0, 0, 0, { r: 0.03 });
    for (let i = 0; i < 3; i++) {
      const x = -1.75 + i * 1.75;
      b.box(1.35, 0.08, 0.72, C.white, x, 0.86, 0.95, { r: 0.04 });
      b.box(1.2, 0.7, 0.08, C.violet, x, 0.18, 1.18, { r: 0.04 });
      b.box(0.08, 0.7, 0.5, C.grey, x - 0.58, 0.16, 0.95); b.box(0.08, 0.7, 0.5, C.grey, x + 0.58, 0.16, 0.95);
      b.box(0.62, 0.4, 0.04, C.ink, x, 0.95, 0.98, { r: 0.03, rx: 0.15 }); b.box(0.62, 0.03, 0.36, C.grey2, x, 0.94, 0.76, { r: 0.015 });
      b.ball(0.05, [C.cyan, C.mint, C.pink][i], x, 1.15, 1.02, { glow: true, n: 10, m: 8 });
    }
    // wall dashboard frame and ticket board frame
    b.box(3.7, 1.75, 0.1, C.ink, 0.6, 2.35, -2.38, { r: 0.06 });
    b.box(0.1, 1.75, 2.5, C.wood, -2.92, 1.75, -0.4, { r: 0.05 }); b.box(0.06, 1.58, 2.33, '#efe3cf', -2.86, 1.83, -0.4, { r: 0.02 });
    g.add(b.build());

    const board = screen(3.5, 1.58, 512, (x, w, h, t = 0) => {
      x.fillStyle = '#0d0b1c'; x.fillRect(0, 0, w, h);
      for (let k = 0; k < 2; k++) {
        const ox = 14 + k * (w / 2 - 4), cw = w / 2 - 24, col = k ? '#66e3ff' : '#9b8cff';
        rounded(x, ox, 14, cw, h - 28, 12, '#1a1633');
        x.fillStyle = col; x.beginPath(); x.arc(ox + 22, 38, 8, 0, 7); x.fill();
        rounded(x, ox + 40, 33, 80, 10, 5, '#b9b3d6');
        for (let r = 0; r < 6; r++) {
          const p = Math.min(1, Math.max(0, ((t * 0.35 + r * 0.31 + k * 0.4) % 1.6)));
          rounded(x, ox + 14, 62 + r * 24, cw - 28, 12, 6, '#2a2450');
          rounded(x, ox + 14, 62 + r * 24, Math.max(12, (cw - 28) * p), 12, 6, p >= 1 ? '#65e6a4' : col);
        }
      }
    });
    board.position.set(0.6, 3.22, -2.32); g.add(board);
    let bt = 0; spin.push((t, dt) => { bt += dt; if (bt > 0.12) { bt = 0; if (near('internship')) board.redraw(t); } });
    hit('dashboard', 'internship', g, 3.8, 1.9, 0.4, 0.6, 2.3, -2.3, { hint: 'Agent dashboard' });

    // tickets on the pin board
    const tickets = [];
    for (let i = 0; i < 6; i++) {
      const tb = new Batch(); tb.box(0.04, 0.5, 0.56, [C.yellow, C.pink, C.cyan, C.yellow, C.cyan, C.pink][i], 0, -0.25, 0, { r: 0.02 }); tb.ball(0.045, C.red, 0.04, 0.17, 0, { n: 10, m: 8 });
      const done = new Batch(); done.box(0.04, 0.5, 0.56, C.mint, 0, -0.25, 0, { r: 0.02 }); done.box(0.03, 0.24, 0.07, C.white, 0.03, -0.1, -0.06, { rx: -0.7, r: 0.01, s: 1 }); done.box(0.03, 0.14, 0.07, C.white, 0.03, -0.1, 0.1, { rx: 0.8, r: 0.01, s: 1 });
      const t = place(g, -2.8, 2.98 - Math.floor(i / 3) * 0.68, -1.14 + (i % 3) * 0.72); t.rotation.x = (i % 2 ? 1 : -1) * 0.05;
      const a = tb.build(false), d = done.build(false); d.visible = false; t.add(a, d); tickets.push({ t, a, d });
    }
    parts.tickets = tickets;
    hit('tickets', 'internship', g, 0.5, 1.9, 2.6, -2.8, 1.7, -0.4, { hint: 'Clear a ticket' });

    [C.violet, C.cyan, C.pink].forEach((col, i) => {
      const r = robot(col); r.root.position.set(-1.75 + i * 1.75, 0.42, 0.05); r.root.scale.setScalar(0.95); g.add(r.root);
      r.phase = i * 2.1; bots.push(r);
      hit('agent-' + i, 'internship', r.root, 1.2, 1.8, 1, 0, -0.2, 0, { hint: 'Approve the task' });
    });
    parts.bubble = screen(0.62, 0.62, 128, (x, w, h, kind = 'ask') => {
      rounded(x, 8, 6, w - 16, h - 30, 30, kind === 'ask' ? '#ffb45c' : '#65e6a4');
      x.beginPath(); x.moveTo(48, h - 28); x.lineTo(80, h - 28); x.lineTo(64, h - 6); x.fill();
      x.strokeStyle = '#12101f'; x.lineWidth = 13; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
      if (kind === 'ask') { x.moveTo(64, 26); x.lineTo(64, 56); x.stroke(); x.beginPath(); x.arc(64, 78, 8, 0, 7); x.fillStyle = '#12101f'; x.fill(); } else { x.moveTo(40, 54); x.lineTo(58, 72); x.lineTo(90, 34); x.stroke(); }
    });
    scene.add(parts.bubble);

    // data pipeline along the back wall
    const p = place(scene, 1.4, 0, -5.35);
    const pb = new Batch();
    pb.box(4.2, 0.5, 0.95, C.violet2, 0, 0.2, 0, { r: 0.1 }); pb.box(4.3, 0.1, 0.8, C.ink, 0, 0.7, 0, { r: 0.05 });
    for (const x of [-1.8, 1.8]) pb.box(0.2, 0.22, 0.8, C.grey2, x, 0, 0);
    for (let i = 0; i < 11; i++) pb.cyl(0.05, 0.05, 0.84, C.grey2, -1.95 + i * 0.39, 0.13, 0.42, { rx: Math.PI / 2, n: 10 });
    pb.box(1.05, 1.15, 1.15, C.white, 0, 0.72, 0, { r: 0.14, s: 3 }); pb.box(1.09, 0.62, 0.8, C.ink, 0, 0.8, 0, { r: 0.08 });
    pb.box(0.7, 0.1, 0.05, C.cyan, 0, 1.62, 0.57, { glow: true }); pb.ball(0.1, C.mint, 0.3, 1.95, 0, { glow: true });
    pb.cyl(0.03, 0.03, 0.1, C.grey2, 0.3, 1.84, 0);
    p.add(pb.build());
    const messy = () => { const q = new Batch(); q.box(0.38, 0.34, 0.38, '#8d7f9c', 0, 0, 0, { r: 0.03, rz: 0.06 }); q.box(0.2, 0.05, 0.4, '#6b5f7a', 0.02, 0.31, 0, { rz: 0.2 }); return q.build(false); };
    const clean = () => { const q = new Batch(); q.box(0.38, 0.38, 0.38, C.cyan, 0, 0, 0, { r: 0.08, s: 3 }); q.box(0.4, 0.09, 0.4, C.white, 0, 0.15, 0, { r: 0.03 }); return q.build(false); };
    const recs = [0, 1, 2, 3, 4].map(i => { const r = new THREE.Group(), m = messy(), c = clean(); r.add(m, c); r.m = m; r.c = c; r.off = i / 5; p.add(r); return r; });
    parts.belt = { speed: 1, pos: 0 };
    spin.push((t, dt) => {
      parts.belt.speed = damp(parts.belt.speed, 1, 0.8, dt); parts.belt.pos += dt * 0.085 * parts.belt.speed;
      recs.forEach(r => { const k = (parts.belt.pos + r.off) % 1, x = -2.05 + k * 4.1; r.position.set(x, 0.8, 0); r.m.visible = x < 0; r.c.visible = x >= 0; r.rotation.y = x < 0 ? Math.sin(r.off * 20) * 0.5 : 0; r.scale.setScalar(Math.min(1, k * 12, (1 - k) * 12)); });
    });
    hit('pipeline', 'internship', p, 4.4, 2.1, 1.3, 0, 0, 0, { hint: 'Speed up the belt' });
  }

  /* ================= SmartSave: phone, printer and jar ================= */
  {
    const g = place(scene, 5, 0, -4.5);
    const b = new Batch();
    b.cyl(1.25, 1.4, 0.22, C.violet, 0.2, 0, 0, { n: 48 }); b.cyl(1.28, 1.28, 0.04, C.cyan, 0.2, 0.2, 0, { n: 48, glow: true }); b.cyl(1.2, 1.2, 0.06, C.night, 0.2, 0.21, 0, { n: 48 });
    b.box(0.95, 0.85, 0.85, C.violet2, -1.55, 0, 1.15, { r: 0.08 }); b.box(0.85, 0.48, 0.72, C.white, -1.55, 0.85, 1.15, { r: 0.12, s: 3 });
    b.box(0.6, 0.06, 0.1, C.ink, -1.55, 1.3, 1.2, { r: 0.02 }); b.ball(0.05, C.mint, -1.25, 1.18, 1.52, { glow: true, n: 10, m: 8 });
    g.add(b.build());
    const ph = place(g, 0.2, 0.28, 0, 0.32); ph.rotation.x = -0.06;
    const pb = new Batch(); pb.box(1.72, 3.3, 0.2, C.ink, 0, 0, 0, { r: 0.1, s: 4 }); pb.box(1.78, 3.2, 0.12, C.grey, 0, 0.05, 0, { r: 0.06, s: 3 }); ph.add(pb.build());
    const ui = screen(1.56, 3.1, 320, (x, w, h, s = {}) => {
      const save = s.save ?? 24.6, spent = s.spent ?? 42.8, rows = s.rows ?? [['Lunch', '12.50', '#ffb45c'], ['Grab', '8.00', '#66e3ff']];
      const F = (z, k = 600) => { x.font = `${k} ${z}px "Space Grotesk", sans-serif`; };
      rounded(x, 0, 0, w, h, 34, '#0f1220'); rounded(x, w / 2 - 46, 12, 92, 20, 10, '#000');
      x.fillStyle = '#fff'; F(27, 700); x.fillText('SmartSave', 24, 82);
      const g2 = x.createLinearGradient(20, 100, w, 270); g2.addColorStop(0, '#6f5ff0'); g2.addColorStop(1, '#3fb9d8'); rounded(x, 20, 106, w - 40, 150, 24, g2);
      x.fillStyle = 'rgba(255,255,255,.85)'; F(18, 500); x.fillText('You can save', 42, 146); x.fillStyle = '#fff'; F(46, 700); x.fillText('RM ' + save.toFixed(2), 40, 204);
      x.fillStyle = '#aab'; F(18, 500); x.fillText('Spent today', 24, 304); x.fillStyle = '#fff'; F(27, 700); x.fillText('RM ' + spent.toFixed(2), 24, 338);
      rounded(x, 24, 356, w - 48, 12, 6, '#262b40'); rounded(x, 24, 356, (w - 48) * Math.min(1, spent / 90), 12, 6, '#65e6a4');
      rows.slice(0, 3).forEach((r, i) => { const y = 392 + i * 66; rounded(x, 20, y, w - 40, 56, 16, i === 0 && s.fresh ? '#25405a' : '#1a1f33'); rounded(x, 32, y + 12, 32, 32, 10, r[2]); x.fillStyle = '#fff'; F(20, 600); x.fillText(r[0], 78, y + 35); F(18, 600); x.textAlign = 'right'; x.fillText('-' + r[1], w - 34, y + 35); x.textAlign = 'left'; });
    });
    ui.position.set(0, 1.65, 0.106); ph.add(ui); parts.ui = ui; parts.phoneG = ph;
    const laser = new Batch(); laser.box(1.5, 0.05, 0.03, C.cyan, 0, 0, 0, { glow: true, r: 0.015 }); parts.laser = laser.build(); parts.laser.position.set(0, 0.3, 0.16); parts.laser.visible = false; ph.add(parts.laser);
    const rc = screen(0.6, 0.95, 160, (x, w, h) => { rounded(x, 0, 0, w, h - 10, 6, '#fbfaff'); x.fillStyle = '#12101f'; x.font = '700 21px "Space Grotesk", sans-serif'; x.fillText('Kedai Runcit', 14, 40); x.fillStyle = '#b9b3d6'; for (let i = 0; i < 5; i++) x.fillRect(14, 62 + i * 22, i % 2 ? 90 : 128, 8); x.fillStyle = '#12101f'; x.font = '700 27px "Space Grotesk", sans-serif'; x.fillText('RM 18.90', 14, 212); });
    rc.material.side = THREE.DoubleSide; rc.position.set(-1.55, 1.7, 1.2); g.add(rc); parts.receipt = rc; parts.saveG = g;
    // savings jar
    const j = place(g, 1.55, 0, 1.15);
    const jb = new Batch(); jb.cyl(0.42, 0.46, 0.5, C.violet2, 0, 0, 0); jb.cyl(0.36, 0.36, 0.08, C.wood, 0, 1.42, 0); jb.box(0.24, 0.03, 0.06, C.ink, 0, 1.49, 0, { r: 0.01, s: 1 });
    j.add(jb.build());
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.94, 28, 1, true), new THREE.MeshLambertMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); glass.position.y = 0.97; j.add(glass);
    parts.coins = [];
    const coin = () => { const c = new Batch(); c.cyl(0.13, 0.13, 0.04, C.yellow, 0, -0.02, 0, { n: 20 }); c.cyl(0.08, 0.08, 0.046, C.amber, 0, -0.023, 0, { n: 16 }); return c.build(false); };
    parts.addCoin = async instant => {
      const n = parts.coins.length; if (n >= 26) { parts.coins.forEach(c => j.remove(c)); parts.coins.length = 0; return parts.addCoin(instant); }
      const c = coin(), a = n * 2.4, layer = Math.floor(n / 5), end = V(Math.cos(a) * 0.19, 0.55 + layer * 0.075, Math.sin(a) * 0.19); j.add(c); parts.coins.push(c);
      if (instant) { c.position.copy(end); c.rotation.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3); return; }
      const from = V(-1.35, 2.4, -0.9);
      await tween(650, e => { c.position.lerpVectors(from, V(0, 1.6, 0), e); c.position.y += Math.sin(e * Math.PI) * 0.9; c.rotation.x = e * 14; }, ease.line);
      await tween(260, e => c.position.lerpVectors(V(0, 1.6, 0), end, e), t => t * t); c.rotation.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3);
    };
    for (let i = 0; i < 7; i++) parts.addCoin(true);
    hit('scan', 'smartsave', g, 1.2, 1.6, 1.2, -1.55, 0, 1.15, { hint: 'Scan a receipt' });
    hit('bigphone', 'smartsave', g, 2.2, 3.7, 0.9, 0.2, 0, 0, { hint: 'Scan a receipt' });
    hit('jar', 'smartsave', g, 1, 1.7, 1, 1.55, 0, 1.15, { hint: 'Savings jar' });
  }

  /* ================= projects: turntable ================= */
  const turn = { group: null, pads: [], angle: 0, goal: 0, pick: 0 };
  {
    const g = place(scene, 3.4, 0, 2.7);
    const b = new Batch();
    b.cyl(2.3, 2.45, 0.3, C.violet2, 0, 0, 0, { n: 64 }); b.cyl(2.33, 2.33, 0.05, C.pink, 0, 0.27, 0, { n: 64, glow: true }); b.cyl(2.2, 2.2, 0.08, C.night, 0, 0.28, 0, { n: 64 });
    b.cyl(0.5, 0.62, 0.5, C.violet, 0, 0.3, 0); b.ball(0.34, C.pink, 0, 1.02, 0, { glow: true });
    g.add(b.build());
    const ring = new THREE.Group(); g.add(ring); turn.group = ring;
    const make = [
      b => { // CareerSeer: resume under a magnifier
        b.box(0.75, 1, 0.06, C.white, -0.05, 0.05, 0, { r: 0.03, rz: 0.05 }); b.ball(0.12, C.violet, -0.22, 0.83, 0.05); for (let i = 0; i < 4; i++) b.box(i ? 0.5 : 0.28, 0.05, 0.02, i ? C.grey : C.violet, i ? -0.05 : 0.12, 0.6 - i * 0.13 + (i ? 0 : 0.2), 0.035, { r: 0.01, s: 1 });
        b.ring(0.24, 0.045, C.amber, 0.24, 0.42, 0.2); b.cyl(0.035, 0.045, 0.36, C.amber, 0.43, -0.02, 0.2, { rz: 0.7 }); b.add(new THREE.CircleGeometry(0.22, 24), '#bfeaff', 0.24, 0.42, 0.19, { glow: true });
      },
      b => { // Movie genre: clapperboard
        b.box(1, 0.66, 0.1, C.ink, 0, 0.02, 0, { r: 0.04 }); for (let i = 0; i < 3; i++) b.box(0.7 - i * 0.15, 0.05, 0.02, C.grey, -0.06 - i * 0.05, 0.46 - i * 0.14, 0.055, { r: 0.01, s: 1 });
        for (let i = 0; i < 5; i++) b.box(0.2, 0.14, 0.11, i % 2 ? C.ink : C.white, -0.4 + i * 0.2, 0.69, 0, { r: 0.01, s: 1 });
      },
      b => { // House price
        b.box(0.9, 0.6, 0.75, C.white, 0, 0, 0, { r: 0.03 }); b.shape([[-0.6, 0], [0.6, 0], [0, 0.5]], 0.9, C.coral, 0, 0.58, -0.45); b.box(0.2, 0.36, 0.04, C.violet, 0.2, 0, 0.375, { r: 0.02 });
        b.box(0.24, 0.22, 0.03, C.yellow, -0.2, 0.22, 0.375, { r: 0.02, glow: true }); b.box(0.14, 0.34, 0.14, C.grey, 0.28, 0.75, -0.1); b.box(0.36, 0.2, 0.04, C.mint, 0.52, 0.52, 0.42, { r: 0.04, rz: -0.25 });
      },
      b => { // Trash type: three bins
        [[C.blue, -0.4], [C.yellow, 0], [C.green, 0.4]].forEach(([c, x]) => { b.cyl(0.17, 0.14, 0.52, c, x, 0, 0, { n: 20 }); b.cyl(0.19, 0.19, 0.06, C.white, x, 0.5, 0, { n: 20 }); b.cyl(0.13, 0.13, 0.065, C.ink, x, 0.502, 0, { n: 20 }); });
      },
      b => { // Clinic
        b.box(1, 0.7, 0.6, C.white, 0, 0, 0, { r: 0.05 }); b.box(1.06, 0.08, 0.66, C.cyan, 0, 0.7, 0, { r: 0.03 }); b.box(0.26, 0.09, 0.05, C.red, 0, 0.94, 0.1, { r: 0.02 }); b.box(0.09, 0.26, 0.05, C.red, 0, 0.855, 0.1, { r: 0.02 }); b.cyl(0.02, 0.02, 0.1, C.grey2, 0, 0.77, 0.1);
        b.box(0.26, 0.4, 0.03, C.violet, 0, 0, 0.3, { r: 0.02 }); for (const x of [-0.32, 0.32]) b.box(0.2, 0.2, 0.03, C.cyan, x, 0.3, 0.3, { r: 0.02, glow: true });
      },
      b => { // Tnet Gadget: shopping bag with phone
        b.box(0.72, 0.74, 0.36, C.pink, 0, 0, 0, { r: 0.04 }); b.ring(0.17, 0.025, C.white, 0, 0.74, 0.12, { arc: Math.PI }); b.ring(0.17, 0.025, C.white, 0, 0.74, -0.12, { arc: Math.PI });
        b.box(0.32, 0.56, 0.05, C.ink, 0.06, 0.45, 0, { r: 0.025, rz: -0.18 }); b.box(0.26, 0.44, 0.01, C.cyan, 0.07, 0.52, 0.028, { r: 0.004, s: 1, rz: -0.18, glow: true }); b.box(0.28, 0.28, 0.02, C.white, 0, 0.2, 0.18, { r: 0.06, s: 3 });
      },
      b => { // Snooker
        b.box(1.4, 0.12, 0.85, C.wood2, 0, 0.32, 0, { r: 0.05 }); b.box(1.24, 0.03, 0.69, C.green, 0, 0.42, 0, { r: 0.01, s: 1 }); for (const x of [-0.58, 0.58]) for (const z of [-0.32, 0.32]) { b.cyl(0.05, 0.04, 0.32, C.wood2, x, 0, z, { n: 12 }); }
        for (const x of [-0.6, 0, 0.6]) for (const z of [-0.33, 0.33]) b.cyl(0.055, 0.055, 0.035, C.ink, x, 0.421, z, { n: 14 });
      }
    ];
    make.forEach((fn, i) => {
      const a = i / make.length * Math.PI * 2, pad = new THREE.Group();
      pad.position.set(Math.sin(a) * 1.55, 0.36, Math.cos(a) * 1.55); pad.rotation.y = a; ring.add(pad);
      const obj = new THREE.Group(); obj.scale.setScalar(0.72); pad.add(obj); const q = new Batch(); fn(q); obj.add(q.build());
      pad.obj = obj; turn.pads.push(pad);
      hit('project-' + i, 'projects', pad, 1.1, 1.15, 0.95, 0, 0, 0, {});
    });
    // moving parts
    const clap = new THREE.Group(); clap.position.set(-0.48, 0.86, 0); { const q = new Batch(); for (let i = 0; i < 5; i++) q.box(0.2, 0.13, 0.11, i % 2 ? C.white : C.ink, 0.1 + i * 0.2, 0, 0, { r: 0.01, s: 1 }); clap.add(q.build()); } clap.rotation.z = 0.35; turn.pads[1].obj.add(clap); parts.clap = clap;
    const trash = new THREE.Group(); { const q = new Batch(); q.cyl(0.06, 0.06, 0.2, C.cyan, 0, -0.1, 0, { n: 12 }); q.cyl(0.03, 0.03, 0.07, C.white, 0, 0.1, 0, { n: 10 }); trash.add(q.build()); } trash.position.set(0.05, 0.85, 0.25); turn.pads[3].obj.add(trash); parts.trash = trash;
    const balls = []; const rack = [[0.25, 0], [0.34, -0.05], [0.34, 0.05], [0.43, -0.1], [0.43, 0], [0.43, 0.1]];
    const ball = (c, x, z) => { const q = new Batch(); q.ball(0.045, c, 0, 0, 0, { n: 14, m: 10 }); const m = q.build(false); m.home = [x, z]; m.position.set(x, 0.495, z); m.v = [0, 0]; turn.pads[6].obj.add(m); balls.push(m); };
    ball(C.white, -0.42, 0.02); rack.forEach(p => ball(C.red, ...p)); ball(C.ink, 0.54, 0); ball(C.blue, 0, 0); ball(C.pink, 0.16, 0); ball(C.yellow, -0.35, 0.16); ball(C.green2, -0.35, -0.16);
    parts.balls = balls;
    spin.push((t, dt) => {
      if (!balls.live) return;
      const s = Math.min(dt, 0.033) / 3; let e = 0;
      for (let k = 0; k < 3; k++) {
        balls.forEach(b => { b.position.x += b.v[0] * s; b.position.z += b.v[1] * s; b.v[0] *= 1 - 0.75 * s; b.v[1] *= 1 - 0.75 * s; if (Math.abs(b.position.x) > 0.565) { b.position.x = Math.sign(b.position.x) * 0.565; b.v[0] *= -0.8; } if (Math.abs(b.position.z) > 0.29) { b.position.z = Math.sign(b.position.z) * 0.29; b.v[1] *= -0.8; } });
        for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i], b = balls[j], dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, d = Math.hypot(dx, dz);
          if (d < 0.09 && d > 0) { const nx = dx / d, nz = dz / d, o = (0.09 - d) / 2; a.position.x -= nx * o; a.position.z -= nz * o; b.position.x += nx * o; b.position.z += nz * o; const p = (a.v[0] - b.v[0]) * nx + (a.v[1] - b.v[1]) * nz; if (p > 0) { a.v[0] -= p * nx; a.v[1] -= p * nz; b.v[0] += p * nx; b.v[1] += p * nz; } }
        }
      }
      balls.forEach(b => { e += Math.abs(b.v[0]) + Math.abs(b.v[1]); }); if (e < 0.02) balls.live = false;
    });
  }

  /* ================= lab bench ================= */
  const lab = [];
  {
    const g = place(scene, -1.7, 0, 4.8);
    const b = new Batch();
    b.box(4.4, 0.14, 1.35, C.wood, 0, 0.9, 0, { r: 0.05 }); b.box(4.2, 0.12, 1.15, C.wood2, 0, 0.3, 0, { r: 0.04 });
    for (const x of [-2, 2]) for (const z of [-0.5, 0.5]) b.box(0.16, 0.9, 0.16, C.wood2, x, 0, z, { r: 0.03 });
    b.box(0.7, 0.4, 0.6, C.coral, -1.4, 0.42, 0, { r: 0.05 }); b.box(0.3, 0.06, 0.08, C.ink, -1.4, 0.84, 0); b.cyl(0.16, 0.16, 0.5, C.cyan, -0.5, 0.42, 0.1); b.box(0.9, 0.3, 0.55, C.violet, 0.7, 0.42, 0);
    // flask
    b.cyl(0.05, 0.05, 0.2, '#d6f3ff', 1.95, 1.32, -0.42, { n: 14 }); b.cyl(0.05, 0.19, 0.28, C.mint, 1.95, 1.04, -0.42, { n: 20 });
    g.add(b.build());
    const status = [C.red, C.mint, C.mint, C.amber, C.mint, C.mint];
    const make = [
      b => { b.box(0.62, 0.42, 0.12, C.grey, 0, 0, 0, { r: 0.05, s: 3 }); b.box(0.62, 0.12, 0.13, C.wood2, 0, 0.13, 0, { r: 0.01, s: 1 }); b.cyl(0.14, 0.14, 0.14, C.ink, 0, 0.14, 0.1, { rx: Math.PI / 2 }); b.cyl(0.09, 0.09, 0.02, C.blue, 0, 0.205, 0.18, { rx: Math.PI / 2 }); b.box(0.12, 0.05, 0.08, C.red, 0.2, 0.42, 0, { r: 0.02 }); b.box(0.1, 0.07, 0.03, C.white, -0.22, 0.32, 0.06, { r: 0.01, s: 1 }); },
      b => { b.box(0.7, 0.5, 0.05, C.white, 0, 0.02, 0, { r: 0.02, rx: -0.15 }); b.box(0.6, 0.42, 0.01, C.amber, 0, 0.08, 0.028, { r: 0.004, s: 1, rx: -0.15, glow: true }); b.box(0.6, 0.14, 0.012, C.violet2, 0, 0.08, 0.047, { r: 0.004, s: 1, rx: -0.15 }); b.cyl(0.07, 0.07, 0.014, C.white, 0.14, 0.32, 0.022, { rx: Math.PI / 2 - 0.15, glow: true, n: 20 }); },
      b => { b.box(0.86, 0.44, 0.06, C.ink, 0, 0.1, 0, { r: 0.03, rx: -0.22, s: 3 }); b.box(0.5, 0.05, 0.3, C.violet, 0, 0, -0.02, { r: 0.02 }); b.box(0.08, 0.14, 0.08, C.violet, 0, 0.02, -0.08); },
      b => { b.box(0.95, 0.09, 0.42, C.ink, 0, 0, 0, { r: 0.03 }); for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) if (i < 7 || j > 1) b.box(0.066, 0.04, 0.066, [C.white, C.grey, C.violet][(i * 3 + j) % 7 === 0 ? 2 : (i + j) % 2], -0.41 + i * 0.09, 0.08, -0.14 + j * 0.09, { r: 0.012, s: 1 }); b.box(0.26, 0.03, 0.2, C.ink, 0.32, 0.08, -0.1, { r: 0.01, s: 1 }); },
      b => { b.box(0.38, 0.72, 0.06, C.white, 0, 0.02, 0, { r: 0.03, rx: -0.15, s: 3 }); b.box(0.34, 0.66, 0.01, C.blue, 0, 0.05, 0.03, { r: 0.004, s: 1, rx: -0.15, glow: true }); b.box(0.28, 0.26, 0.012, C.white, 0, 0.38, 0.04, { r: 0.005, s: 1, rx: -0.15, glow: true }); b.box(0.13, 0.03, 0.013, C.blue, 0, 0.5, 0.04, { r: 0.004, s: 1, rx: -0.15, glow: true }); b.box(0.2, 0.04, 0.24, C.grey, 0, 0, -0.02); for (let i = 0; i < 6; i++) b.box(0.07, 0.07, 0.012, [C.mint, C.amber, C.pink][i % 3], -0.1 + (i % 3) * 0.1, 0.12 + Math.floor(i / 3) * 0.1, 0.062 - Math.floor(i / 3) * 0.015, { r: 0.005, s: 1, rx: -0.15, glow: true }); },
      b => { b.box(0.8, 0.52, 0.06, C.ink, 0, 0.14, 0, { r: 0.03 }); b.box(0.72, 0.44, 0.01, '#241b52', 0, 0.18, 0.03, { r: 0.004, s: 1, glow: true }); b.box(0.1, 0.16, 0.05, C.grey2, 0, 0, -0.02); b.box(0.34, 0.03, 0.22, C.grey2, 0, 0, 0); b.shape([[-0.22, 0], [0, -0.12], [0.22, 0], [0, 0.12]], 0.01, C.trim, 0, 0.32, 0.036, { glow: true }); b.box(0.08, 0.1, 0.012, C.white, 0, 0.33, 0.045, { r: 0.004, s: 1, glow: true }); }
    ];
    make.forEach((fn, i) => {
      const o = place(g, -1.72 + (i % 3) * 1.55 + (i > 2 ? 0.36 : 0), 1.04, i > 2 ? 0.34 : -0.32);
      const q = new Batch(); fn(q); const m = new THREE.Group(); m.add(q.build()); m.scale.setScalar(1.05); o.add(m);
      const s = new Batch(); s.cyl(0.05, 0.05, 0.03, status[i], 0, 0, 0, { glow: true, n: 16 }); const led = s.build(false); led.position.set(0.34, 0, 0.26); o.add(led);
      o.body = m; o.led = led; lab.push(o);
      hit('lab-' + i, 'lab', o, 1, 0.95, 0.62, 0, 0, 0, {});
    });
    // PhoneDash's live screen
    const dash = screen(0.78, 0.37, 256, (x, w, h) => { const d = new Date(); rounded(x, 0, 0, w, h, 12, '#0f0d20'); x.fillStyle = '#fff'; x.font = '700 58px "Space Grotesk", sans-serif'; x.fillText(d.toTimeString().slice(0, 5), 14, 70); [['#9b8cff', 0.7], ['#66e3ff', 0.45], ['#65e6a4', 0.85]].forEach(([c, v], i) => { rounded(x, 176, 18 + i * 22, 66, 10, 5, '#2a2450'); rounded(x, 176, 18 + i * 22, 66 * v, 10, 5, c); }); rounded(x, 14, 92, 110, 12, 6, '#3a3163'); });
    dash.position.set(0, 0.325, 0.036); dash.rotation.x = -0.22; lab[2].body.add(dash);
    // 7x7 keyboard display
    const pics = ['0000000011011011111111111110111110001110000010000', '1100011110001111000111111111110001111000111100011', '0000000010001001000100000000100000101000100011100', '0001000001110001111100001000000100000010000001000'];
    const dots = screen(0.2, 0.16, 84, (x, w, h, k = 0) => { x.fillStyle = '#0b0918'; x.fillRect(0, 0, w, h); for (let i = 0; i < 49; i++) { x.fillStyle = pics[k][i] === '1' ? '#ffb45c' : '#241d40'; x.beginPath(); x.arc(9 + (i % 7) * 11, 7 + Math.floor(i / 7) * 9, 3.6, 0, 7); x.fill(); } });
    dots.position.set(0.32, 0.115, -0.1); dots.rotation.x = -Math.PI / 2; lab[3].body.add(dots); parts.dots = dots; parts.dotK = 0;
    let dt0 = 0; spin.push((t, dt) => { dt0 += dt; if (dt0 > 1.2) { dt0 = 0; dots.redraw(parts.dotK = (parts.dotK + 1) % 4); } });
    parts.smoke = [0, 1, 2, 3].map(() => { const s = halo('#c9c2e6', 0.4, 0); lab[0].add(s); return s; });
  }

  /* ================= skills: drawer cabinet ================= */
  const drawers = [];
  {
    const g = place(scene, -6.25, 0, -0.2);
    const b = new Batch();
    b.box(1.1, 0.1, 2.3, C.wood2, 0, 0, 0, { r: 0.04 }); b.box(1.1, 0.12, 2.3, C.wood, 0, 2.02, 0, { r: 0.05 }); b.box(0.1, 2, 2.3, C.wood2, -0.5, 0.05, 0);
    for (const z of [-1.1, 1.1]) b.box(1.1, 2, 0.1, C.wood, 0, 0.05, z, { r: 0.03 });
    b.box(0.5, 0.12, 0.5, C.violet, 0.1, 2.14, 0.6, { r: 0.03 }); b.box(0.44, 0.1, 0.46, C.coral, 0.1, 2.26, 0.6, { r: 0.03, ry: 0.2 }); b.box(0.4, 0.1, 0.4, C.cyan, 0.1, 2.36, 0.6, { r: 0.03, ry: -0.15 });
    g.add(b.build());
    [C.violet, C.cyan, C.pink, C.mint].forEach((c, i) => {
      const d = place(g, 0, 1.55 - i * 0.48, 0);
      const q = new Batch(); q.box(0.1, 0.42, 2.02, c, 0.5, 0, 0, { r: 0.04 }); q.box(0.06, 0.07, 0.5, C.white, 0.58, 0.18, 0, { r: 0.03 });
      q.box(0.92, 0.05, 1.9, C.wood2, 0, 0, 0, { r: 0.02, s: 1 }); for (const z of [-0.95, 0.95]) q.box(0.92, 0.26, 0.05, C.wood2, 0, 0, z, { r: 0.02, s: 1 });
      d.add(q.build());
      d.cubes = [0, 1, 2, 3, 4].map(k => { const w = new Batch(); w.box(0.24, 0.24, 0.24, k % 2 ? C.white : c, 0, -0.12, 0, { r: 0.05, s: 3, glow: k % 2 === 0 }); const m = w.build(false); m.position.set(0, 0.18, -0.7 + k * 0.35); m.visible = false; d.add(m); return m; });
      d.open = 0; d.goal = 0; drawers.push(d);
      hit('drawer-' + i, 'skills', d, 0.4, 0.46, 2.1, 0.55, -0.02, 0, { hint: ['AI and machine learning', 'Building products', 'Cloud and data', 'Working with people'][i] });
    });
    spin.push((t, dt) => drawers.forEach((d, i) => {
      d.open = damp(d.open, d.goal, 7, dt); d.position.x = d.open * 0.85;
      d.cubes.forEach((c, k) => { c.visible = d.open > 0.05; c.position.y = 0.18 + d.open * (0.5 + 0.08 * Math.sin(t * 2 + k)); c.position.x = 0.05 + d.open * 0.1; c.rotation.set(t * 0.5 + k, t * 0.7 + k, 0); c.scale.setScalar(0.3 + d.open * 0.7); });
    }));
  }

  /* ================= contact: mailbox and paper plane ================= */
  {
    const g = place(scene, 6.1, 0, 0.7, 0.6);
    const b = new Batch();
    b.cyl(0.6, 0.7, 0.12, C.violet2, 0, 0, 0, { n: 36 }); b.box(0.16, 1, 0.16, C.wood, 0, 0.1, 0, { r: 0.03 });
    b.box(0.72, 0.5, 1.1, C.coral, 0, 1.05, 0, { r: 0.05 }); b.cyl(0.36, 0.36, 1.1, C.coral, 0, 1, 0, { rx: Math.PI / 2 }); b.box(0.5, 0.42, 0.04, C.ink, 0, 1.18, 0.55, { r: 0.02 }); b.box(0.42, 0.3, 0.05, C.white, 0, 1.2, 0.57, { r: 0.02, rx: -0.2 });
    g.add(b.build());
    parts.mailG = g;
    const flag = place(g, 0.4, 1.35, -0.1); const f = new Batch(); f.box(0.05, 0.5, 0.05, C.white, 0, 0, 0, { r: 0.01, s: 1 }); f.box(0.05, 0.2, 0.3, C.yellow, 0, 0.34, 0.14, { r: 0.02 }); flag.add(f.build()); parts.flag = flag; flag.rotation.x = 1.4;
    const pg = new THREE.BufferGeometry();
    const T = [[0, 0, 0.6], [-0.42, 0.06, -0.4], [-0.05, 0, -0.35], [0, 0, 0.6], [0.05, 0, -0.35], [0.42, 0.06, -0.4], [0, 0, 0.6], [-0.05, 0, -0.35], [0, -0.17, -0.35], [0, 0, 0.6], [0, -0.17, -0.35], [0.05, 0, -0.35]];
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T.flat()), 3)); pg.computeVertexNormals();
    const plane = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: C.white, side: THREE.DoubleSide, emissive: '#6d64a8', emissiveIntensity: 0.5 }));
    scene.add(plane); parts.plane = plane; plane.home = V(6.1, 2.35, 0.7);
    plane.position.copy(plane.home); plane.rotation.y = 0.9;
    spin.push(t => { if (!plane.busy) { plane.position.y = plane.home.y + Math.sin(t * 1.6) * 0.08; plane.rotation.set(-0.12, 0.9 + Math.sin(t * 0.7) * 0.2, Math.sin(t * 1.3) * 0.08); } });
    plane.path = new THREE.CatmullRomCurve3([plane.home, V(3.4, 3.8, 3.6), V(-1.5, 3.4, 5), V(-5, 4.4, 2), V(-4, 5, -2.6), V(0.5, 4.4, -4), V(4.6, 5, -3), V(7, 3.6, -0.4), plane.home], false, 'centripetal');
    hit('mail', 'contact', g, 1.3, 2.9, 1.5, 0, 0, 0, { hint: 'Send the plane' });
  }

  /* ================= wau kite outside ================= */
  {
    const k = place(scene, 2.6, 6.6, -6.6); k.rotation.set(-0.15, 0.5, 0.12);
    const wing = new THREE.Shape(); wing.moveTo(0, 0.35); wing.bezierCurveTo(0.6, 0.75, 1.5, 0.6, 1.8, 0); wing.bezierCurveTo(1.4, -0.25, 0.6, -0.35, 0, -0.35); wing.bezierCurveTo(-0.6, -0.35, -1.4, -0.25, -1.8, 0); wing.bezierCurveTo(-1.5, 0.6, -0.6, 0.75, 0, 0.35);
    const moon = new THREE.Shape(); moon.absarc(0, 0, 0.95, Math.PI * 1.02, Math.PI * 1.98, false); moon.bezierCurveTo(0.6, -0.5, -0.6, -0.5, Math.cos(Math.PI * 1.02) * 0.95, Math.sin(Math.PI * 1.02) * 0.95);
    const b = new Batch();
    b.shape(wing, 0.07, C.coral, 0, 0, 0); b.shape(moon, 0.07, C.yellow, 0, -0.5, 0); b.box(0.07, 2.3, 0.09, C.wood, 0, -1.35, -0.02, { r: 0.02, s: 1 });
    for (const s of [-1, 1]) { b.ball(0.13, C.yellow, s * 0.75, 0.12, 0.07); b.ball(0.08, C.cyan, s * 1.25, 0.08, 0.07); b.ball(0.07, C.white, s * 0.42, 0.08, 0.07); b.box(0.05, 0.5, 0.03, C.cyan, s * 1.78, -0.5, 0.03, { r: 0.01, s: 1 }); }
    b.ball(0.16, C.cyan, 0, 0.85, 0.05);
    k.add(b.build(false)); parts.kite = k;
    k.home = k.position.clone();
    spin.push(t => { if (k.busy) return; k.position.x = k.home.x + Math.sin(t * 0.5) * 0.5; k.position.y = k.home.y + Math.sin(t * 0.9) * 0.22; k.rotation.z = 0.12 + Math.sin(t * 0.7) * 0.12; });
    hit('kite', 'home', k, 3.8, 2.8, 0.6, 0, -1.6, 0, { secret: true, hint: 'A wau from Malaysia' });
  }

  /* ================= guide robot ================= */
  const guide = robot(C.mint);
  guide.root.position.copy(GUIDE.home); scene.add(guide.root);
  guide.goal = GUIDE.home.clone(); guide.hop = 0; guide.spin = 0;
  hit('guide', 'home', guide.root, 1.2, 1.9, 1.1, 0, 0, 0, { secret: true, hint: 'Say hi', pop: guide.root });

  /* ================= confetti ================= */
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.02, 0.07), new THREE.MeshBasicMaterial({ toneMapped: false }), 90);
  bits.frustumCulled = false; bits.visible = false; scene.add(bits);
  const bit = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = V(1, 1, 1);
  const pal = [C.violet, C.cyan, C.mint, C.amber, C.pink, C.yellow].map(c => new THREE.Color(c));
  for (let i = 0; i < 90; i++) { bit.push({ p: V(0, 0, 0), v: V(0, 0, 0), r: Math.random() * 6 }); bits.setColorAt(i, pal[i % 6]); }
  let party = 0;
  function confetti(at) {
    if (motion.reduced) return;
    party = 2.4; bits.visible = true;
    bit.forEach(b => { b.p.copy(at); const a = Math.random() * 6.28, s = 1 + Math.random() * 2.6; b.v.set(Math.cos(a) * s, 3.5 + Math.random() * 3.5, Math.sin(a) * s); });
  }

  /* ================= camera ================= */
  let current = 'home', W = 1, H = 1, inset = { l: 0, r: 0, t: 0, b: 0 };
  const cam = { t: VIEWS.home.t.clone(), az: VIEWS.home.az + 28, pol: 50, d: 60, ox: 0, oy: 0, daz: 0, dpol: 0, zoom: 1 };
  function near(id) { return current === id || current === 'home'; }
  function fit(v) {
    const k = 2 * Math.tan(FOV * D2R / 2), fw = Math.max(80, W - inset.l - inset.r), fh = Math.max(80, H - inset.t - inset.b);
    return Math.max(v.h * H / (k * fh), v.w * H / (k * fw)) * cam.zoom;
  }
  function moveCamera(dt) {
    const v = VIEWS[current], k = motion.reduced ? 1e3 : 3.4;
    cam.t.set(damp(cam.t.x, v.t.x, k, dt), damp(cam.t.y, v.t.y, k, dt), damp(cam.t.z, v.t.z, k, dt));
    cam.az = damp(cam.az, v.az + cam.daz, k * 1.15, dt);
    cam.pol = damp(cam.pol, v.pol + cam.dpol, k * 1.15, dt);
    cam.d = damp(cam.d, fit(v), k * 0.9, dt);
    const cx = (inset.l + W - inset.r) / 2, cy = (inset.t + H - inset.b) / 2;
    cam.ox = damp(cam.ox, W / 2 - cx, k, dt); cam.oy = damp(cam.oy, H / 2 - cy, k, dt);
    const a = cam.az * D2R, p = cam.pol * D2R;
    camera.position.set(cam.t.x + cam.d * Math.sin(p) * Math.sin(a), cam.t.y + cam.d * Math.cos(p), cam.t.z + cam.d * Math.sin(p) * Math.cos(a));
    camera.lookAt(cam.t);
    camera.setViewOffset(W, H, cam.ox, cam.oy, W, H);
  }

  /* ================= actions ================= */
  let asking = 0, approvals = 0, busy = false, day = false, hovered = null;
  const hopUp = (obj, h = 0.35, ms = 520) => { const y = obj.userData.y ?? (obj.userData.y = obj.position.y); return tween(ms, e => { obj.position.y = y + Math.sin(e * Math.PI) * h; }, ease.line); };
  const pop = obj => tween(420, e => obj.scale.setScalar((obj.userData.s ?? (obj.userData.s = obj.scale.x)) * (1 + 0.22 * Math.sin(e * Math.PI))), ease.line);

  const act = {
    lamp() { setDay(!day); pop(api_lamp); emit('secret', 'lamp'); emit('day', day); },
    mug() { parts.mug.boost = 5; tween(2500, e => { parts.mug.boost = 5 - 4 * e; }, ease.line); hopUp(parts.mug, 0.2); emit('secret', 'mug'); },
    plant() { tween(900, e => parts.leaves.scale.set(1, 1 + 0.35 * Math.sin(e * Math.PI) + 0.12 * e, 1), ease.line); emit('secret', 'plant'); },
    kite() { const k = parts.kite; if (!k.busy) { k.busy = true; const z = k.rotation.z; tween(1900, e => { k.position.x = k.home.x - Math.sin(e * 6.28) * 2.6; k.position.y = k.home.y + 0.9 * (1 - Math.cos(e * 6.28)); k.rotation.z = z + e * 6.283; }, ease.inOut).then(() => { k.busy = false; k.rotation.z = z; }); } emit('secret', 'kite'); },
    guide() { guide.spin = 1; guide.hop = 1; emit('secret', 'guide'); },
    approve() {
      if (busy) return; busy = true;
      const r = bots[asking]; parts.bubble.redraw('ok'); approvals++;
      emit('approve', approvals);
      hopUp(r.root, 0.5); tween(650, e => { r.root.rotation.y = e * Math.PI * 2; }, ease.inOut).then(() => { r.root.rotation.y = 0; });
      const p = new THREE.Vector3(); r.root.getWorldPosition(p); p.y += 1.6; if (approvals % 3 === 0) confetti(p);
      pause(900).then(() => { asking = (asking + 1) % 3; parts.bubble.redraw('ask'); busy = false; });
    },
    tickets() { const n = parts.tickets.find(t => !t.d.visible); if (n) { n.d.visible = true; n.a.visible = false; pop(n.t); } else parts.tickets.forEach(t => { t.d.visible = false; t.a.visible = true; pop(t.t); }); emit('did', 'tickets'); },
    pipeline() { parts.belt.speed = 11; emit('did', 'pipeline'); },
    dashboard() { emit('did', 'dashboard'); },
    async scan() {
      if (act.scanning) return; act.scanning = true; emit('did', 'scan');
      const r = parts.receipt, s = V(-1.55, 1.7, 1.2), m = V(0.1, 2.1, 0.75);
      parts.ui.redraw(); r.visible = true; r.material.opacity = 1;
      await tween(420, e => { r.position.set(s.x, s.y + e * 0.5, s.z); r.scale.setScalar(1); });
      const from = r.position.clone(); await tween(620, e => { r.position.lerpVectors(from, m, e); r.rotation.y = 0.32 * e; r.scale.setScalar(1 + 0.7 * e); }, ease.inOut);
      parts.laser.visible = true; await tween(900, e => { parts.laser.position.y = 0.7 + 2 * (e < 0.5 ? e * 2 : 2 - e * 2); }, ease.line); parts.laser.visible = false;
      await tween(300, e => { r.scale.setScalar(1.7 * (1 - e) + 0.01); r.material.opacity = 1 - e; });
      parts.ui.redraw({ save: 22.7, spent: 61.7, fresh: true, rows: [['Groceries', '18.90', '#65e6a4'], ['Lunch', '12.50', '#ffb45c'], ['Grab', '8.00', '#66e3ff']] }); pop(parts.phoneG);
      emit('did', 'scanned'); await parts.addCoin();
      r.position.copy(s); r.rotation.y = 0; r.scale.setScalar(1); r.material.opacity = 0; await tween(400, e => { r.material.opacity = e; }); act.scanning = false;
    },
    bigphone() { act.scan(); }, jar() { parts.addCoin(); emit('did', 'coin'); },
    mail() {
      const p = parts.plane; if (p.busy) return; p.busy = true; emit('did', 'mail');
      tween(500, e => { parts.flag.rotation.x = 1.4 * (1 - e); }, ease.back);
      const a = new THREE.Vector3(), b = new THREE.Vector3();
      tween(5200, e => { p.path.getPointAt(e, a); p.path.getPointAt(Math.min(1, e + 0.012), b); p.position.copy(a); if (e < 0.985) p.lookAt(b); }, ease.inOut).then(() => { p.busy = false; tween(600, e => { parts.flag.rotation.x = 1.4 * e; }); });
    },
    frame() {}, desk() {}
  };
  const special = [
    () => {}, () => { tween(180, e => { parts.clap.rotation.z = 0.35 + 0.35 * e; }).then(() => tween(130, e => { parts.clap.rotation.z = 0.7 * (1 - e); }, t => t * t)).then(() => pause(500)).then(() => tween(400, e => { parts.clap.rotation.z = 0.35 * e; })); },
    () => {}, () => { const t = parts.trash; tween(700, e => { t.position.set(0.05 - 0.45 * e, 0.85 + Math.sin(e * Math.PI) * 0.4 - 0.45 * e, 0.25 * (1 - e)); t.rotation.z = e * 7; }, ease.line).then(() => pause(700)).then(() => { t.rotation.z = 0; tween(300, e => { t.position.set(0.05, 0.6 + 0.25 * e, 0.25); }); }); },
    () => {}, () => {},
    () => { const b = parts.balls; b.forEach(m => { m.position.set(m.home[0], 0.495, m.home[1]); m.v = [0, 0]; }); b[0].v = [3.6, (Math.random() - 0.5) * 0.25]; b.live = true; emit('secret', 'snooker'); }
  ];
  function project(i, fromTap) {
    const again = i === turn.pick && fromTap;
    turn.pick = i; const a = -i / turn.pads.length * Math.PI * 2 + 45 * D2R;
    turn.goal = a + Math.round((turn.angle - a) / (Math.PI * 2)) * Math.PI * 2;
    pause(again ? 0 : 450).then(() => { special[i](); if (i !== 6) hopUp(turn.pads[i].obj, 0.3); });
  }
  let labPick = -1;
  function experiment(i) {
    labPick = i; hopUp(lab[i], 0.4);
    if (i === 0) { parts.smoke.forEach((s, k) => pause(k * 130 + 1).then(() => tween(1500, e => { s.position.set(Math.sin(k * 2 + e * 3) * 0.14, 0.45 + e * 0.9, 0.05); s.scale.setScalar(0.25 + e * 0.6); s.material.opacity = 0.22 * Math.sin(e * Math.PI); }, ease.line))); tween(600, e => { lab[0].body.rotation.z = Math.sin(e * 22) * 0.1 * (1 - e); }, ease.line); }
    if (i === 3) parts.dots.redraw(parts.dotK = 1);
    if (i === 5) tween(900, e => { lab[5].body.rotation.y = e * Math.PI * 2; }, ease.inOut);
  }
  function drawer(i) { drawers.forEach((d, k) => { d.goal = k === i ? 1 : 0; }); }

  function setDay(on) { day = on; pane.redraw(on); }

  /* ================= pointer ================= */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(9, 9), look = new THREE.Vector2();
  const touches = new Map(); let drag = null, pinch = 0;
  const pickAt = e => {
    const r = canvas.getBoundingClientRect();
    mouse.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1));
    ray.setFromCamera(mouse, camera);
    return ray.intersectObjects(items.map(i => i.proxy), false)[0]?.object.userData.item || null;
  };
  canvas.addEventListener('pointerdown', e => {
    touches.set(e.pointerId, e); canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, az: cam.daz, pol: cam.dpol, moved: false, ta: turn.goal };
    if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) * cam.zoom; }
    emit('touch');
  });
  canvas.addEventListener('pointermove', e => {
    look.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e);
    if (touches.size === 2) { const [a, b] = [...touches.values()]; cam.zoom = Math.min(1.35, Math.max(0.6, pinch / Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))); drag.moved = true; return; }
    if (drag && touches.size) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 7) { drag.moved = true; canvas.classList.add('grabbing'); emit('drag'); }
      if (drag.moved) {
        if (current === 'projects') turn.goal = drag.ta + dx * 0.008;
        else { const v = VIEWS[current], lim = current === 'home' ? 38 : 24; cam.daz = Math.min(88 - v.az, Math.max(2 - v.az, Math.min(lim, Math.max(-lim, drag.az - dx * 0.16)))); cam.dpol = Math.min(14, Math.max(-24, drag.pol - dy * 0.1)); }
      }
      return;
    }
    const it = pickAt(e); if (it !== hovered) { hovered = it; canvas.classList.toggle('point', !!it); emit('hover', it && (it.station === current || it.secret) ? it.hint : null); }
  });
  const up = e => {
    touches.delete(e.pointerId); canvas.classList.remove('grabbing');
    if (!drag || touches.size) return;
    const moved = drag.moved; drag = null;
    if (moved) { if (current === 'projects') { const n = turn.pads.length, i = ((Math.round((45 * D2R - turn.goal) / (Math.PI * 2 / n)) % n) + n) % n; emit('project', i); } return; }
    if (e.type === 'pointercancel') return;
    const it = pickAt(e); emit('tap', it);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { hovered = null; emit('hover', null); });

  /* ================= frame loop ================= */
  const tmp = new THREE.Vector3(); let last = 0, time = 0, on = true, slow = 0, frames = 0, light = 0;
  const night = { hemi: 1.75, sun: 1.9 }, noon = { hemi: 2.6, sun: 3.4 };
  const nightSun = new THREE.Color('#e6defa'), noonSun = new THREE.Color('#fff1d6');
  function frame(now) {
    if (!on) return;
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 0.05); time += dt;
    // lower the resolution if this device struggles
    if (raw < 0.5) { slow = slow * 0.95 + raw * 0.05; if (++frames > 90 && slow > 0.03 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); frames = 0; renderer.setPixelRatio(ratio); } }
    const idle = motion.reduced ? 0 : time;
    stepTweens(dt); spin.forEach(f => f(idle, motion.reduced ? 0.0001 : dt));
    if (motion.reduced) drawers.forEach(d => { d.open = d.goal; });

    light = damp(light, day ? 1 : 0, 3.5, dt);
    hemi.intensity = night.hemi + (noon.hemi - night.hemi) * light; sun.intensity = night.sun + (noon.sun - night.sun) * light; sun.color.lerpColors(nightSun, noonSun, light);
    lamps.forEach(l => { l.intensity = l.userData.p * (1 - light * 0.92); }); api_lamp.halo.material.opacity = 0.55 * (1 - light);
    stars.material.opacity = 0.8 * (1 - light); under.material.opacity = 0.35 * (1 - light); stars.rotation.y = idle * 0.006;

    // agents
    bots.forEach((r, i) => {
      const ask = i === asking && !busy, w = idle * 5 + r.phase;
      r.right.rotation.z = damp(r.right.rotation.z, ask ? 2.7 + Math.sin(idle * 7) * 0.22 : 0.15, 8, dt); r.right.rotation.x = ask ? 0 : -0.9 + Math.sin(w * 1.7) * 0.16; r.left.rotation.x = -0.9 + Math.cos(w * 1.7) * 0.16; r.left.rotation.z = -0.15;
      r.head.rotation.set(ask ? -0.1 : 0.16 + Math.sin(w * 0.4) * 0.04, ask ? 0.35 : Math.sin(w * 0.23) * 0.25, 0); blink(r, dt);
    });
    bots[asking].root.getWorldPosition(tmp); parts.bubble.position.set(tmp.x + 0.35, 2.75 + Math.sin(idle * 4) * 0.07, tmp.z + 0.1); parts.bubble.quaternion.copy(camera.quaternion); parts.bubble.visible = near('internship');

    // turntable
    turn.angle = damp(turn.angle, turn.goal, 5, dt); if (current !== 'projects' && !motion.reduced) turn.goal += dt * 0.12; turn.group.rotation.y = turn.angle;
    turn.pads.forEach((p, i) => { const sel = current === 'projects' && i === turn.pick; p.s = damp(p.s ?? 0.72, sel ? 1.12 : 0.72, 6, dt); p.obj.scale.setScalar(p.s); });
    lab.forEach((o, i) => { o.k = damp(o.k ?? 1, current === 'lab' && i === labPick ? 1.22 : 1, 7, dt); o.body.scale.setScalar(1.05 * o.k); });

    // the mailbox steps aside when it would block the SmartSave view
    const m = parts.mailG, ms = damp(m.scale.x, current === 'smartsave' ? 0.001 : 1, 7, dt); m.scale.setScalar(ms); if (!parts.plane.busy) parts.plane.scale.setScalar(ms);

    // guide robot
    const gp = guide.root.position; gp.x = damp(gp.x, guide.goal.x, 2.6, dt); gp.z = damp(gp.z, guide.goal.z, 2.6, dt);
    guide.hop = Math.max(0, guide.hop - dt * 1.4); guide.spin = Math.max(0, guide.spin - dt * 1.1);
    gp.y = 0.32 + Math.sin(idle * 2.2) * 0.08 + Math.sin(guide.hop * Math.PI) * 0.7;
    const face = Math.atan2(camera.position.x - gp.x, camera.position.z - gp.z); guide.root.rotation.y = face + ease.inOut(guide.spin) * Math.PI * 4;
    guide.head.rotation.y = damp(guide.head.rotation.y, look.x * 0.6, 6, dt); guide.head.rotation.x = damp(guide.head.rotation.x, look.y * 0.35, 6, dt);
    const wave = Math.max(guide.hop, 0); guide.right.rotation.z = 0.25 + wave * 2.3 + Math.sin(idle * 9) * 0.25 * wave; guide.left.rotation.z = -0.25 - Math.sin(idle * 2) * 0.08; blink(guide, dt);

    if (party > 0) { party -= dt; bit.forEach((b, i) => { b.v.y -= 9 * dt; b.v.multiplyScalar(1 - 0.9 * dt); b.p.addScaledVector(b.v, dt); if (b.p.y < 0.2) { b.p.y = 0.2; b.v.set(0, 0, 0); } E.set(b.r + time * 6, b.r * 2, time * 5); M.compose(b.p, Q.setFromEuler(E), S1); bits.setMatrixAt(i, M); }); bits.instanceMatrix.needsUpdate = true; if (party <= 0) bits.visible = false; }

    moveCamera(dt); renderer.render(scene, camera); emit('frame');
  }
  function blink(r, dt) { r.blinkAt -= dt; r.eyes.scale.y = r.blinkAt < 0.12 ? 0.12 : 1; if (r.blinkAt < 0) r.blinkAt = 2 + Math.random() * 4; }

  function resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize(); renderer.shadowMap.needsUpdate = true;
  cam.d = fit(VIEWS.home) * 1.5;

  const toScreen = v => { tmp.copy(v).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H, ok: tmp.z < 1 }; };
  requestAnimationFrame(t => { last = t; frame(t); });

  return {
    go(id) { current = id; cam.daz = cam.dpol = 0; cam.zoom = 1; guide.goal.copy(GUIDE[id]); guide.hop = 1; if (id !== 'skills') drawer(-1); if (id !== 'lab') labPick = -1; },
    act: id => act[id]?.(), project, experiment, drawer, confetti: () => confetti(V(3.4, 3, 2.7)),
    inset(v) { inset = { l: 0, r: 0, t: 0, b: 0, ...v }; },
    setDay, pins: () => Object.fromEntries(Object.entries(PINS).map(([k, v]) => [k, toScreen(v)])),
    asking: () => { bots[asking].root.getWorldPosition(tmp); return toScreen(V(tmp.x, 2.9, tmp.z)); },
    guide: () => toScreen(V(guide.root.position.x, 2.05, guide.root.position.z)),
    pause(v) { if (on === !v) return; on = !v; if (on) requestAnimationFrame(t => { last = t; frame(t); }); },
    refreshText() { parts.ui.redraw(); }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ratio, slow, at: current })
  };
}

// Shared references to moving parts, filled while the room is built
const parts = {};
let api_lamp;

// The hero scene: a small isometric office drawn as SVG, and a scripted robot
// that fetches an answer and then asks for approval before acting.
(() => {
  const svg = document.getElementById('office');
  const NS = 'http://www.w3.org/2000/svg';
  const U = 46;                       // pixels per floor tile
  const OX = 372, OY = 142;           // screen position of the back corner
  const W = 8, D = 7, H = 2.7;        // floor size and wall height, in tiles
  const C = {
    floor: '#2b2150', floorEdge: '#8b74ff', floorEdge2: '#6a55d8', wallL: '#362a66', wallR: '#3f3176',
    dot: '#6f5fb0', rug: '#3b2d74', paper: '#efeef6', paper2: '#cfcbe4', paper3: '#aaa3cc',
    violet: '#8b74ff', violet2: '#6a55d8', violet3: '#5443b5', lime: '#cdf24b', lime2: '#a9cc2f', lime3: '#87a51f',
    ink: '#1a1430', dark: '#251c45'
  };

  const pt = (x, y, z = 0) => [OX + (x - y) * 0.866 * U, OY + (x + y) * 0.5 * U - z * U];
  const pts = list => list.map(p => pt(...p).map(n => n.toFixed(1)).join(',')).join(' ');

  function el(name, attrs, parent = svg) {
    const node = document.createElementNS(NS, name);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    parent.append(node);
    return node;
  }
  const poly = (list, fill, parent) => el('polygon', { points: pts(list), fill }, parent);

  // Box with its three visible faces: top, left (facing +y) and right (facing +x)
  function box(x, y, z, dx, dy, dz, [top, left, right], parent) {
    poly([[x, y + dy, z], [x + dx, y + dy, z], [x + dx, y + dy, z + dz], [x, y + dy, z + dz]], left, parent);
    poly([[x + dx, y, z], [x + dx, y + dy, z], [x + dx, y + dy, z + dz], [x + dx, y, z + dz]], right, parent);
    poly([[x, y, z + dz], [x + dx, y, z + dz], [x + dx, y + dy, z + dz], [x, y + dy, z + dz]], top, parent);
  }
  // A thin bar lying on a face that looks towards +y
  const bar = (x, y, z, w, h, fill, parent) => poly([[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]], fill, parent);

  /* ---------- room ---------- */
  box(0, 0, -0.35, W, D, 0.35, [C.floor, C.floorEdge, C.floorEdge2]);
  poly([[0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]], C.wallL);
  poly([[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]], C.wallR);
  poly([[3.1, 3.1, 0], [6.6, 3.1, 0], [6.6, 6, 0], [3.1, 6, 0]], C.rug);
  for (let x = 0.5; x < W; x += 0.5) {
    for (let y = 0.5; y < D; y += 0.5) {
      const [cx, cy] = pt(x, y);
      el('ellipse', { cx, cy, rx: 1.5, ry: 0.95, fill: C.dot });
    }
  }

  /* ---------- Henesh's portrait on the left wall ---------- */
  const station = (id, labelAt, text) => {
    const g = el('g', { class: 'station', 'data-station': id });
    return { g, label: () => {
      const [lx, ly] = pt(...labelAt);
      const t = el('text', { x: lx, y: ly, class: 'tag', 'text-anchor': 'middle' }, g);
      t.textContent = text;
    } };
  };

  const me = station('henesh', [0, 1.95, 2.9], 'Henesh');
  poly([[0, 0.75, 0.45], [0, 3.15, 0.45], [0, 3.15, 2.5], [0, 0.75, 2.5]], C.violet, me.g);
  {
    const [ex, ey] = pt(0, 3.03, 2.39);
    const w = 2.16 * U, h = 1.83 * U;
    el('image', {
      href: 'assets/henesh-poster.jpg', width: w, height: h, preserveAspectRatio: 'xMidYMin slice',
      transform: `matrix(0.866 -0.5 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)})`
    }, me.g);
  }
  me.label();

  /* ---------- post box, front left ---------- */
  const post = station('email', [0.95, 5.45, 2.35], 'Post');
  box(0.8, 5.3, 0, 0.3, 0.3, 0.75, [C.paper3, C.violet2, C.violet3], post.g);
  box(0.45, 4.95, 0.75, 1, 1, 1.1, [C.lime, C.lime2, C.lime3], post.g);
  bar(0.62, 5.95, 1.42, 0.66, 0.13, C.ink, post.g);
  post.label();

  /* ---------- internship desk, right wall ---------- */
  const desk = station('internship', [2.35, 0.7, 2.75], 'Internship');
  box(1.15, 0.35, 0, 0.14, 1.1, 0.85, [C.paper2, C.paper2, C.paper3], desk.g);
  box(3.4, 0.35, 0, 0.14, 1.1, 0.85, [C.paper2, C.paper2, C.paper3], desk.g);
  box(1.05, 0.3, 0.85, 2.6, 1.2, 0.12, [C.paper, C.paper2, C.paper3], desk.g);
  for (const x of [1.25, 2.45]) {
    box(x + 0.38, 0.62, 0.97, 0.24, 0.14, 0.18, [C.violet, C.violet2, C.violet3], desk.g);
    box(x, 0.62, 1.12, 1.02, 0.12, 0.82, [C.violet, C.ink, C.violet3], desk.g);
  }
  [[1.36, 0.62, 0.5, C.lime], [1.36, 0.42, 0.72, C.violet], [1.36, 0.22, 0.34, C.paper2],
   [2.56, 0.62, 0.7, C.violet], [2.56, 0.42, 0.4, C.lime], [2.56, 0.22, 0.6, C.paper2]]
    .forEach(([x, z, w, c]) => bar(x, 0.745, 1.12 + z, w, 0.08, c, desk.g));
  box(1.75, 1.0, 0.97, 0.95, 0.3, 0.05, [C.violet, C.violet2, C.violet3], desk.g);
  desk.label();

  /* ---------- SmartSave receipt printer, far right ---------- */
  const save = station('smartsave', [6.3, 0.7, 2.95], 'SmartSave');
  box(5.45, 0.35, 0, 1.7, 1.15, 0.8, [C.violet, C.violet2, C.violet3], save.g);
  box(5.65, 0.5, 0.8, 1.3, 0.85, 0.42, [C.paper, C.paper2, C.paper3], save.g);
  bar(5.95, 0.9, 1.22, 0.72, 1.18, C.paper, save.g);
  [[1, C.ink], [0.82, C.paper3], [0.66, C.paper3], [0.5, C.paper3]].forEach(([z, c], i) =>
    bar(6.05, 0.905, 1.24 + z, i ? 0.52 : 0.36, 0.06, c, save.g));
  bar(6.05, 0.905, 1.42, 0.52, 0.14, C.lime2, save.g);
  save.label();

  /* ---------- robot ---------- */
  const bot = el('g', { class: 'robot' });
  const HOME = { x: 4.6, y: 4.4 };
  const STOPS = { internship: { x: 2.7, y: 2.4 }, smartsave: { x: 6.3, y: 2.3 }, email: { x: 2.3, y: 5.4 } };
  const at = { ...HOME };
  let facing = 'front', bubble = '', carrying = false;

  function drawRobot(lift = 0) {
    bot.replaceChildren();
    const { x, y } = at;
    const [sx, sy] = pt(x, y);
    el('ellipse', { cx: sx, cy: sy, rx: 31, ry: 17, fill: C.ink, opacity: 0.45 }, bot);
    const z = 0.12 + lift;
    box(x - 0.34, y - 0.1, z - 0.1, 0.26, 0.3, 0.22, [C.violet3, C.violet3, C.dark], bot);
    box(x + 0.08, y - 0.1, z - 0.1, 0.26, 0.3, 0.22, [C.violet3, C.violet3, C.dark], bot);
    box(x - 0.38, y - 0.3, z + 0.12, 0.76, 0.6, 0.62, [C.paper, C.paper2, C.paper3], bot);
    box(x - 0.46, y - 0.42, z + 0.8, 0.92, 0.84, 0.66, [C.paper, C.paper2, C.paper3], bot);
    if (facing !== 'back') {
      bar(x - 0.36, y + 0.425, z + 0.92, 0.72, 0.4, C.ink, bot);
      bar(x - 0.22, y + 0.43, z + 1.03, 0.13, 0.19, C.lime, bot);
      bar(x + 0.09, y + 0.43, z + 1.03, 0.13, 0.19, C.lime, bot);
      bar(x - 0.14, y + 0.305, z + 0.36, 0.28, 0.16, C.lime2, bot);
    }
    const [ax, ay] = pt(x, y, z + 1.46);
    el('line', { x1: ax, y1: ay, x2: ax, y2: ay - 15, stroke: C.paper2, 'stroke-width': 3 }, bot);
    el('circle', { cx: ax, cy: ay - 18, r: 5, fill: C.lime }, bot);
    if (carrying) {
      const [px, py] = pt(x, y + 0.5, z + 0.5);
      el('rect', { x: px - 24, y: py - 12, width: 20, height: 26, rx: 2, fill: C.lime, transform: `rotate(-8 ${px} ${py})` }, bot);
    }
    if (bubble) {
      const w = bubble.length > 1 ? 52 : 40;
      el('rect', { x: ax + 14, y: ay - 60, width: w, height: 36, rx: 6, fill: C.lime }, bot);
      el('polygon', { points: `${ax + 18},${ay - 30} ${ax + 34},${ay - 26} ${ax + 10},${ay - 14}`, fill: C.lime }, bot);
      const t = el('text', { x: ax + 14 + w / 2, y: ay - 35, 'text-anchor': 'middle', class: 'bubble' }, bot);
      t.textContent = bubble;
    }
  }
  drawRobot();

  /* ---------- movement ---------- */
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let run = 0;                                    // a new job cancels the old one
  const wait = ms => new Promise(r => setTimeout(r, still.matches ? Math.min(ms, 60) : ms));

  function slide(tx, ty, id) {
    const x0 = at.x, y0 = at.y;
    const tiles = Math.abs(tx - x0) + Math.abs(ty - y0);
    if (tiles < 0.01) return Promise.resolve();
    if (still.matches) { at.x = tx; at.y = ty; drawRobot(); return Promise.resolve(); }
    const ms = 190 * tiles + 120, t0 = performance.now();
    return new Promise(done => {
      const step = now => {
        if (id !== run) return done();
        const p = Math.min(1, Math.max(0, (now - t0) / ms));
        const e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
        at.x = x0 + (tx - x0) * e;
        at.y = y0 + (ty - y0) * e;
        drawRobot(Math.abs(Math.sin(p * tiles * Math.PI * 1.5)) * 0.09);
        p < 1 ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------- jobs ---------- */
  const say = document.getElementById('say');
  const decide = document.getElementById('decide');
  const approve = document.getElementById('approve');
  const decline = document.getElementById('decline');
  const buttons = [...document.querySelectorAll('[data-job]')];

  const go = id => () => document.getElementById(id).scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' });
  const mail = 'mailto:khenesh26@gmail.com?subject=' + encodeURIComponent('Hello from your portfolio') +
    '&body=' + encodeURIComponent('Hi Henesh,\n\nI saw your portfolio and wanted to talk about ');

  const JOBS = {
    internship: {
      busy: 'Reading the internship notes…',
      found: 'Mostly AI agents. He is building a 3D office where they work inside company apps, and he runs a data pipeline each week. Shall I take you to the details?',
      yes: 'Approve', act: go('internship'), done: 'Done. I scrolled to the internship section.'
    },
    smartsave: {
      busy: 'Checking the test results…',
      found: 'It did. SmartSave put 86.7% of 158 test transactions in the right category. Shall I take you there so you can try it?',
      yes: 'Approve', act: go('smartsave'), done: 'Done. I scrolled to SmartSave.'
    },
    email: {
      busy: 'Writing a draft…',
      found: 'I drafted “Hi Henesh, I saw your portfolio and wanted to talk about…”. Shall I open it in your mail app? You finish and send it.',
      yes: 'Approve', act: () => { location.href = mail; }, done: 'Done. If nothing opened, write to khenesh26@gmail.com.'
    }
  };

  let pending = null;

  async function start(name) {
    const id = ++run, job = JOBS[name];
    pending = null;
    decide.hidden = true;
    carrying = false;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.job === name)));
    svg.dataset.active = name;
    say.textContent = job.busy;
    // On phones the scene sits below the buttons, so bring it into view
    svg.closest('.hero-scene').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'nearest' });
    bubble = '';
    facing = 'back';
    const stop = STOPS[name];
    await slide(at.x, stop.y > at.y ? stop.y : at.y, id); if (id !== run) return;
    await slide(stop.x, at.y, id); if (id !== run) return;
    await slide(stop.x, stop.y, id); if (id !== run) return;
    bubble = '…'; drawRobot();
    await wait(900); if (id !== run) return;
    bubble = ''; carrying = true; facing = 'front';
    await slide(at.x, HOME.y, id); if (id !== run) return;
    await slide(HOME.x, HOME.y, id); if (id !== run) return;
    bubble = '?'; drawRobot();
    say.textContent = job.found;
    decide.hidden = false;
    pending = job;
  }

  function finish(ok) {
    if (!pending) return;
    const job = pending;
    pending = null;
    decide.hidden = true;
    carrying = false;
    bubble = ok ? '✓' : '';
    drawRobot();
    delete svg.dataset.active;
    buttons.forEach(b => b.setAttribute('aria-pressed', 'false'));
    say.textContent = ok ? job.done : 'Okay, I did nothing. That is what the button is for.';
    if (ok) job.act();
  }

  buttons.forEach(b => b.addEventListener('click', () => start(b.dataset.job)));
  approve.addEventListener('click', () => finish(true));
  decline.addEventListener('click', () => finish(false));
  svg.addEventListener('click', e => {
    const s = e.target.closest('[data-station]');
    if (s && JOBS[s.dataset.station]) start(s.dataset.station);
  });
})();

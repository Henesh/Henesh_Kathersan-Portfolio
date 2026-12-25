// Page behaviour: moving between places, panels, hints, sound and Quick view.
import { motion } from './kit.js';

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement;
const ORDER = ['about', 'internship', 'smartsave', 'projects', 'lab', 'skills', 'contact'];
const NAMES = { about: 'About', internship: 'Internship', smartsave: 'SmartSave', projects: 'Projects', lab: 'Experiments', skills: 'Skills', contact: 'Contact' };
const LINES = {
  home: ['Hi! Tap anything.', 'Drag to look around.'],
  about: ['This is his desk.', 'That lamp works.'],
  internship: ['One of them needs you.', 'Hand up means: may I?'],
  smartsave: ['Feed it a receipt.'],
  projects: ['Give it a spin.'],
  lab: ['Red light means it failed.', 'Failing is allowed here.'],
  skills: ['Pull a drawer.'],
  contact: ['Tap the mailbox!']
};
const SECRETS = {
  lamp: 'You found the light switch.', mug: 'Teh tarik. Still hot.', plant: 'The plant says thank you.',
  kite: 'A wau, the Malaysian kite. It does loops.', guide: 'The robot likes you.', snooker: 'Nice break. Tap the table to go again.'
};

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
motion.reduced = reduce.matches;
reduce.addEventListener?.('change', e => { motion.reduced = e.matches; });

let world = null, at = 'home', quick = false;
const small = () => innerWidth < 860 && innerHeight > 500;   // phones held sideways use the side panel

/* ---------- sound: tiny synth notes, off until asked for ---------- */
let audio = null, loud = false;
function note(freq, len = 0.12, type = 'sine', vol = 0.05, delay = 0) {
  if (!loud || !audio) return;
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + 0.02);
}
const play = {
  move: () => { note(330, 0.18, 'triangle'); note(440, 0.2, 'triangle', 0.04, 0.07); },
  tap: () => note(620, 0.08, 'triangle'),
  good: () => [523, 659, 784].forEach((f, i) => note(f, 0.18, 'triangle', 0.05, i * 0.08)),
  star: () => [784, 988, 1319].forEach((f, i) => note(f, 0.25, 'sine', 0.05, i * 0.09)),
  sad: () => [330, 294, 233].forEach((f, i) => note(f, 0.25, 'sawtooth', 0.02, i * 0.16)),
  beep: () => note(1400, 0.1, 'square', 0.02)
};
$('#sound').addEventListener('click', e => {
  loud = !loud;
  if (loud) { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); play.good(); }
  e.currentTarget.setAttribute('aria-pressed', loud);
});

/* ---------- toast and the robot's speech bubble ---------- */
const toast = $('#toast'); let toastTimer;
function tell(text) { toast.textContent = text; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 3600); }
const say = $('#say'); let sayTimer, sayN = 0;
function speak(place) {
  clearInterval(sayTimer); sayN = 0;
  const next = () => { say.textContent = LINES[place][sayN++ % LINES[place].length]; say.classList.add('show'); };
  say.classList.remove('show'); setTimeout(next, 700); sayTimer = setInterval(next, 5200);
}

/* ---------- hidden surprises ---------- */
const found = new Set();
function discover(id) {
  if (found.has(id)) return;
  found.add(id); play.star();
  $('#foundN').textContent = `${found.size}/6`;
  $('#found').setAttribute('aria-label', `Hidden surprises found: ${found.size} of 6`);
  $('#found').classList.remove('bump'); void $('#found').offsetWidth; $('#found').classList.add('bump');
  tell(found.size === 6 ? 'You found all six. You would fit in here.' : SECRETS[id]);
  if (found.size === 6) world?.confetti();
}
$('#found').addEventListener('click', () => {
  const left = { lamp: 'something on the desk gives light', mug: 'someone left a hot drink', plant: 'something green is thirsty', kite: 'look up, outside the room', guide: 'the robot following you is friendly', snooker: 'one project has a cue ball' };
  const hint = Object.keys(left).find(k => !found.has(k));
  tell(hint ? `Six surprises are hidden here. Hint: ${left[hint]}.` : 'You found all six.');
});

/* ---------- panels ---------- */
function layout() {
  if (!world) return;
  const p = at !== 'home' && $('#' + at);
  if (at === 'home') {
    const intro = !root.classList.contains('looking');
    world.inset(small() ? { t: intro ? $('#intro').getBoundingClientRect().bottom - 10 : 60, b: 84 } : { l: intro ? Math.min(560, innerWidth * 0.36) : 0, t: 60, b: 90 });
  } else if (small()) world.inset({ t: 62, b: p.offsetHeight + 78 });
  else world.inset({ r: p.offsetWidth + 40, t: 60, b: 90 });
}
function go(id, focus = false) {
  if (quick) { $(id === 'home' ? '#top' : '#' + id)?.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' }); return; }
  if (id === at && id !== 'home') return;
  at = id;
  root.classList.toggle('looking', id !== 'home');
  root.dataset.at = id;
  $$('.panel').forEach(p => p.classList.toggle('open', p.id === id));
  $$('#dock a').forEach(a => a.dataset.go === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  world?.go(id); layout(); speak(id); play.move(); pinsFor(id);
  if (id === 'projects') choose('projects', projectAt);
  if (id === 'skills') setTimeout(() => at === 'skills' && choose('skills', drawerAt), reduce.matches ? 0 : 900);
  if (id === 'lab') setTimeout(() => at === 'lab' && choose('lab', labAt), reduce.matches ? 0 : 900);
  if (focus && id !== 'home') $('#' + id).focus({ preventScroll: true });
  try { history.replaceState(null, '', id === 'home' ? '#' : '#' + id); } catch (e) { /* not allowed in some frames */ }
}
const step = d => { const i = ORDER.indexOf(at) + d; go(i < 0 || i >= ORDER.length ? 'home' : ORDER[i]); };
const stepBack = () => at === 'home' ? go(ORDER[ORDER.length - 1]) : step(-1);

/* ---------- pickers: projects, experiments, drawers ---------- */
let projectAt = 0, labAt = 0, drawerAt = 0;
const icon = n => `<svg class="icon" width="24" height="24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
[['projects', '#projectPicker'], ['lab', '#labPicker'], ['skills', '#drawerPicker']].forEach(([id, sel]) => {
  $$(`#${id} .card`).forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = c.dataset.icon ? icon(c.dataset.icon) : c.dataset.name;
    if (c.dataset.icon) { b.setAttribute('aria-label', c.dataset.name); b.title = c.dataset.name; }
    const v = $('.verdict', c); if (v) b.classList.add(v.classList[1]);
    b.addEventListener('click', () => { choose(id, i, true); play.tap(); });
    $(sel).append(b);
  });
});
function choose(id, i, tapped) {
  $$(`#${id} .card`).forEach((c, k) => c.classList.toggle('now', k === i));
  $$(`#${id} .picker button`).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  if (id === 'projects') { projectAt = i; world?.project(i, tapped); }
  if (id === 'lab') { labAt = i; world?.experiment(i); if (tapped) $$('#lab .verdict')[i].classList.contains('fail') ? play.sad() : play.good(); }
  if (id === 'skills') { drawerAt = i; world?.drawer(i); }
  requestAnimationFrame(layout);
}

/* ---------- buttons inside panels ---------- */
$('#approve').addEventListener('click', () => world?.act('approve'));
$('#scan').addEventListener('click', () => world?.act('scan'));
$$('[data-act]').forEach(b => b.addEventListener('click', () => { if (!quick) { world?.act(b.dataset.act); play.tap(); } }));
$('#copy').addEventListener('click', async e => {
  const s = $('span', e.currentTarget), was = 'Copy khenesh26@gmail.com';
  try { await navigator.clipboard.writeText('khenesh26@gmail.com'); s.textContent = 'Copied'; play.good(); } catch (err) { s.textContent = 'khenesh26@gmail.com'; }
  setTimeout(() => { s.textContent = was; }, 2200);
});

/* ---------- pins floating over the room ---------- */
const pins = $('#pins');
ORDER.forEach(id => {
  const b = document.createElement('button');
  b.type = 'button'; b.tabIndex = -1; b.dataset.pin = id; b.textContent = NAMES[id];
  b.addEventListener('click', () => go(id)); pins.append(b);
});
function pinsFor(id) { pins.classList.toggle('on', id === 'home'); }
function track() {
  if (quick || !world) return;
  if (at === 'home') {
    const p = world.pins();
    const s = small() ? { about: [-16, -4], skills: [10, 0], contact: [22, -14], projects: [-8, 6], lab: [-4, 8] } : {};
    $$('button', pins).forEach(b => { const q = p[b.dataset.pin], n = s[b.dataset.pin]; if (n) { q.x += n[0]; q.y += n[1]; } b.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`; });
  }
  const g = world.guide(), open = at !== 'home' && !small() ? $('#' + at).offsetWidth + 24 : 0;
  say.style.transform = `translate(${Math.max(120, Math.min(innerWidth - open - 120, g.x)).toFixed(1)}px,${Math.max(110, g.y).toFixed(1)}px) translate(-50%,-100%)`;
}

/* ---------- things the world tells us ---------- */
const STATUS = { tickets: 'Ticket cleared. That is the Employee App.', pipeline: 'Full speed. Messy records turn into clean ones.', dashboard: 'Two coding agents, each with its own queue.', coin: 'Another coin saved.' };
function onWorld(type, data) {
  if (type === 'frame') return track();
  if (type === 'drag') { if (at === 'home' && !root.classList.contains('looking')) { root.classList.add('looking'); layout(); } return; }
  if (type === 'hover') { $('#tip').textContent = data || ''; $('#tip').classList.toggle('show', !!data); return; }
  if (type === 'secret') return discover(data);
  if (type === 'day') { root.classList.toggle('day', data); $('#light').setAttribute('aria-pressed', data); play.tap(); return; }
  if (type === 'project') { choose('projects', data); play.tap(); return; }
  if (type === 'approve') {
    $('#approved').textContent = ['', '1 approved. That is the whole idea.', '2 approved. You are good at this.', '3 approved. You are hired.'][data] || `${data} approved`;
    data % 3 === 0 ? play.star() : play.good(); return;
  }
  if (type === 'did') {
    if (data === 'scan') { $('#scanned').textContent = 'Reading…'; play.beep(); return; }
    if (data === 'scanned') { $('#scanned').textContent = 'RM 18.90, Groceries'; play.good(); return; }
    if (data === 'mail') { tell('Your message is on its way. Well, the plane is.'); play.good(); return; }
    if (STATUS[data]) { tell(STATUS[data]); play.tap(); } return;
  }
  if (type === 'tap') {
    if (!data) return;
    const { id, station, secret } = data;
    if (secret && (station === at || station === 'home' || at === 'home')) { world.act(id); return; }
    if (station !== at) { go(station); if (id.startsWith('project-')) choose('projects', +id.slice(8)); if (id.startsWith('lab-')) labAt = +id.slice(4); if (id.startsWith('drawer-')) drawerAt = +id.slice(7); return; }
    if (id.startsWith('project-')) return choose('projects', +id.slice(8), true);
    if (id.startsWith('lab-')) return choose('lab', +id.slice(4), true);
    if (id.startsWith('drawer-')) return choose('skills', +id.slice(7), true);
    if (id.startsWith('agent-')) return world.act('approve');
    world.act(id);
  }
}
addEventListener('pointermove', e => { const t = $('#tip'); t.style.transform = `translate(${e.clientX + 16}px,${e.clientY + 18}px)`; }, { passive: true });

/* ---------- navigation input ---------- */
$('#dock').addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); go(a.dataset.go, e.detail === 0); });
$('#prev').addEventListener('click', stepBack); $('#next').addEventListener('click', () => step(1));
$('#start').addEventListener('click', () => go('about')); $('#brand').addEventListener('click', () => { if (quick) setQuick(false); go('home'); root.classList.remove('looking'); layout(); });
$('#light').addEventListener('click', () => world?.act('lamp'));
let wheel = 0, wheelAt = 0;
addEventListener('wheel', e => {
  if (quick || !world) return;
  const p = e.target.closest?.('.panel');
  if (p && p.scrollHeight > p.clientHeight + 2) return;
  const now = performance.now(); if (now - wheelAt < 850) return;
  wheel = Math.sign(e.deltaY) === Math.sign(wheel) ? wheel + e.deltaY : e.deltaY;
  if (Math.abs(wheel) > 50) { wheel > 0 ? step(1) : stepBack(); wheel = 0; wheelAt = now; }
}, { passive: true });
addEventListener('keydown', e => {
  if (quick || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') stepBack(); else if (e.key === 'Escape') { go('home'); root.classList.remove('looking'); layout(); }
});
addEventListener('resize', layout);

/* ---------- Quick view: everything on one page ---------- */
function setQuick(on) {
  quick = on; root.classList.toggle('quick', on); world?.pause(on);
  $('#quick').setAttribute('aria-pressed', on); $('#quick span').textContent = on ? 'Back to 3D' : 'Quick view';
  if (on) scrollTo(0, 0); else { const id = at; at = ''; go(id || 'home'); if (id === 'home') { root.classList.remove('looking'); layout(); } }
}
$('#quick').addEventListener('click', () => setQuick(!quick)); $('#quick2').addEventListener('click', () => setQuick(true));

/* ---------- start ---------- */
async function boot() {
  const done = () => root.classList.remove('loading');
  try {
    const cv = document.createElement('canvas');
    if (!(cv.getContext('webgl2'))) throw new Error('no 3D');
    await Promise.race([document.fonts?.load('700 20px "Space Grotesk"'), new Promise(r => setTimeout(r, 1500))]);
    const { createWorld } = await import('./world.js');
    world = createWorld($('#world'), onWorld);
    window.workshop = world;
    root.classList.add('has3d'); root.dataset.at = 'home';
    choose('projects', 0); choose('lab', 0); choose('skills', 0); world.drawer(-1);
    layout(); speak('home'); pinsFor('home');
    requestAnimationFrame(() => requestAnimationFrame(done));
    const h = location.hash.slice(1); if (ORDER.includes(h)) setTimeout(() => go(h), 300);
    document.addEventListener('visibilitychange', () => world.pause(document.hidden || quick));
  } catch (err) {
    root.classList.add('no3d'); quick = true; root.classList.add('quick'); done();
  }
}
boot();

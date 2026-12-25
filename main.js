(() => {
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const wait = ms => new Promise(r => setTimeout(r, still ? Math.min(ms, 40) : ms));

  /* ---------- intro loader: full on the first visit, skipped for the rest of the session ---------- */
  const loader = $('#loader');
  let seen = false;
  try { seen = !!sessionStorage.getItem('seen'); sessionStorage.setItem('seen', '1'); } catch (e) { /* storage blocked */ }
  setTimeout(() => {
    loader.classList.add('loader-hide');
    document.body.classList.remove('loading');
    document.body.classList.add('ready');
    setTimeout(() => loader.remove(), 700);
  }, seen || still ? 0 : 1300);

  /* ---------- navigation ---------- */
  const nav = $('#navbar'), menu = $('#menu'), links = $('#navLinks'), pill = $('#navPill'), progress = $('#progress');
  const ambient = $$('.ambient');
  let ticking = false;
  function onScroll() {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle('scrolled', scrollY > 30);
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    if (!still) ambient.forEach((a, i) => { a.style.transform = `translateY(${Math.sin(scrollY / 900 + i * 2) * 90}px)`; });
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  function setMenu(open) {
    links.classList.toggle('open', open);
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  menu.addEventListener('click', () => setMenu(!links.classList.contains('open')));
  $$('a', links).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menu.focus(); } });
  document.addEventListener('click', e => { if (!nav.contains(e.target)) setMenu(false); });

  const spy = new Map($$('a[href^="#"]:not(.nav-cta)', links).map(a => [$(a.getAttribute('href')), a]));
  let current = null;
  function movePill() {
    if (!current) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1;
    pill.style.width = current.offsetWidth + 'px';
    pill.style.transform = `translate(${current.offsetLeft}px, -50%)`;
  }
  const spyObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const link = spy.get(e.target);
      if (e.isIntersecting) current = link;
      else if (current === link) current = null;
    });
    spy.forEach(a => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    movePill();
  }, { rootMargin: '-45% 0px -54% 0px' });
  spy.forEach((a, section) => spyObserver.observe(section));
  addEventListener('resize', movePill);
  document.fonts?.ready.then(movePill);

  /* ---------- reveal on scroll ---------- */
  $$('.section-head, .problem-solution, .fyp-visual, .metrics, .contact-card, .intern-card').forEach(el => el.classList.add('reveal'));
  $$('.fyp-feature-grid, .stack-grid, .intern-grid, .project-grid').forEach(grid =>
    [...grid.children].forEach((el, i) => el.style.setProperty('--delay', `${(i % (grid.matches('.fyp-feature-grid') ? 4 : 2)) * 90}ms`)));
  const seenOnce = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('visible');
    seenOnce.unobserve(e.target);
    if (e.target.matches('.metrics')) $$('strong', e.target).forEach(countUp);
  }), { threshold: 0.12 });
  $$('.reveal, .project-card, .stack-group, .fyp-feature-grid article').forEach(el => seenOnce.observe(el));

  function countUp(el) {
    const m = el.textContent.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
    if (!m || still) return;
    const [, pre, num, post] = m, digits = (num.split('.')[1] || '').length, t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / 1100), e = 1 - (1 - p) ** 4;
      el.textContent = pre + (num * e).toFixed(digits) + post;
      if (p < 1) requestAnimationFrame(step); else el.textContent = pre + num + post;
    };
    requestAnimationFrame(step);
  }

  /* ---------- light that follows the pointer across cards ---------- */
  if (mouse) {
    $$('.ps-card, .fyp-visual, .fyp-feature-grid article, .intern-card, .flip-face, .stack-group, .contact-card, .metrics').forEach(card => {
      card.classList.add('spot');
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        card.style.setProperty('--mx', `${card.matches('.flip-back') ? r.width - x : x}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------- tilt: portrait and phone lean towards the pointer ---------- */
  if (mouse && !still) {
    [['.about-grid', '.about-photo-orbit'], ['.hero-grid', '.hero-stage']].forEach(([zone, target]) => {
      const z = $(zone), t = $(target);
      z.addEventListener('pointermove', e => {
        const r = t.getBoundingClientRect();
        const cap = v => Math.max(-1, Math.min(1, v));
        t.style.setProperty('--tx', cap((e.clientX - r.left - r.width / 2) / innerWidth * 2).toFixed(3));
        t.style.setProperty('--ty', cap((e.clientY - r.top - r.height / 2) / innerHeight * 2).toFixed(3));
      });
      z.addEventListener('pointerleave', () => { t.style.setProperty('--tx', 0); t.style.setProperty('--ty', 0); });
    });
    $$('.btn').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--bx', `${((e.clientX - r.left) / r.width - 0.5) * 8}px`);
        b.style.setProperty('--by', `${((e.clientY - r.top) / r.height - 0.5) * 6}px`);
      });
      b.addEventListener('pointerleave', () => { b.style.removeProperty('--bx'); b.style.removeProperty('--by'); });
    });
  }

  /* ---------- dot field: faint grid that lights up around the pointer ---------- */
  const field = $('#dotField');
  if (mouse && !still) {
    const ctx = field.getContext('2d'), GAP = 34, REACH = 170;
    let w, h, x = -999, y = -999, glow = 0, target = 0, running = false;
    const ripples = [];
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      field.width = w * d; field.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      draw(performance.now());
    };
    function draw(now) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.055)';
      for (let i = GAP / 2; i < w; i += GAP) for (let j = GAP / 2; j < h; j += GAP) ctx.fillRect(i - 0.75, j - 0.75, 1.5, 1.5);
      const lit = (cx, cy, r0, r1, power) => {
        const a = Math.max(GAP / 2, Math.floor((cx - r1) / GAP) * GAP + GAP / 2), b = Math.max(GAP / 2, Math.floor((cy - r1) / GAP) * GAP + GAP / 2);
        for (let i = a; i < Math.min(w, cx + r1); i += GAP) for (let j = b; j < Math.min(h, cy + r1); j += GAP) {
          const d = Math.hypot(i - cx, j - cy);
          if (d > r1 || d < r0) continue;
          const k = (r0 ? 1 - Math.abs((d - (r0 + r1) / 2) / ((r1 - r0) / 2)) : 1 - d / r1) * power;
          ctx.fillStyle = `rgba(${Math.round(155 - 53 * k)},${Math.round(140 + 87 * k)},255,${k * 0.75})`;
          ctx.beginPath(); ctx.arc(i, j, 1 + k * 1.7, 0, 7); ctx.fill();
        }
      };
      if (glow > 0.01) lit(x, y, 0, REACH, glow);
      for (let i = ripples.length - 1; i >= 0; i--) {
        const p = (now - ripples[i].t) / 1100;
        if (p >= 1) { ripples.splice(i, 1); continue; }
        const r = p * 420;
        lit(ripples[i].x, ripples[i].y, Math.max(1, r - 45), r + 45, 1 - p);
      }
    }
    function loop(now) {
      glow += (target - glow) * 0.12;
      draw(now);
      if (Math.abs(target - glow) > 0.01 || ripples.length) requestAnimationFrame(loop); else running = false;
    }
    const wake = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; target = e.target.closest?.('.spot, .about-text, .hero-copy') ? 0.15 : 1; wake(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { target = 0; wake(); });
    addEventListener('pointerdown', e => { ripples.push({ x: e.clientX, y: e.clientY, t: performance.now() }); wake(); });
    addEventListener('resize', size);
    size();
  }

  /* ---------- phone: scan a receipt ---------- */
  const phone = $('#phone'), list = $('#phList');
  const original = list.innerHTML;
  const phoneText = (save, spent, budget) => {
    $('#phSave').textContent = $('#phTip').textContent = save;
    $('#phSpent').textContent = spent;
    $('#phBudget').textContent = budget;
  };
  let scanning = false, scanned = false;
  async function scan() {
    if (scanning) return;
    scanning = true;
    if (scanned) { list.innerHTML = original; phoneText('RM 24.60', 'RM 42.80', '68%'); }
    phone.classList.add('scanning');
    $('#ocrCard').classList.add('lit');
    await wait(1500);
    phone.classList.remove('scanning');
    list.insertAdjacentHTML('afterbegin', '<span class="expense fresh"><span class="expense-icon">🛒</span><span><b>Kedai Runcit</b><small>Groceries</small></span><strong>- RM 18.90</strong></span>');
    list.lastElementChild.remove();
    phoneText('RM 22.70', 'RM 61.70', '71%');
    $('#phone .balance-card').classList.remove('bump'); void phone.offsetWidth; $('#phone .balance-card').classList.add('bump');
    await wait(700);
    $('#ocrCard').classList.remove('lit');
    scanned = true;
    scanning = false;
  }
  phone.addEventListener('click', scan);

  /* ---------- SmartSave flow: a transaction travels through the system ---------- */
  function visibleLoop(el, tick, every) {
    if (still) return;
    let timer = null;
    new IntersectionObserver(([e]) => {
      clearInterval(timer);
      timer = e.isIntersecting ? setInterval(tick, every) : null;
    }, { threshold: 0.4 }).observe(el);
  }
  const flow = $('#saveFlow'), steps = $$('.flow-node', flow);
  let at = 0;
  visibleLoop(flow, () => {
    if (flow.matches(':hover')) return;
    steps[at].classList.remove('active');
    at = (at + 1) % steps.length;
    steps[at].classList.add('active');
  }, 1300);

  /* ---------- agent simulation ---------- */
  const sim = $('#agentSim'), log = $('#simLog'), decide = $('#simDecide');
  const node = name => $(`[data-step="${name}"]`, sim);
  let run = 0, answer = null;
  function step(name) {
    $$('.flow-node', sim).forEach(n => n.classList.remove('active', 'waiting'));
    if (name) node(name).classList.add(name === 'approve' ? 'waiting' : 'active', 'done');
  }
  function write(text, cls = '') {
    const li = document.createElement('li');
    li.textContent = text;
    if (cls) li.className = cls;
    log.append(li);
  }
  async function simulate(kind) {
    const id = ++run, gone = () => id !== run;
    if (answer) { answer(null); answer = null; }
    decide.hidden = true;
    log.replaceChildren();
    $$('.flow-node', sim).forEach(n => n.classList.remove('active', 'waiting', 'done', 'skipped'));
    $$('.sim-task', sim).forEach(b => b.setAttribute('aria-pressed', b.dataset.task === kind));
    step('task'); write(kind === 'read' ? 'Task received: who is working remotely today?' : 'Task received: request a remote day for Friday.');
    await wait(900); if (gone()) return;
    step('agent'); write(kind === 'read' ? 'The agent picks a read tool.' : 'The agent picks a write tool.');
    await wait(900); if (gone()) return;
    step('mcp');
    if (kind === 'read') {
      write('Read tools run straight away.');
      node('approve').classList.add('skipped');
      await wait(900); if (gone()) return;
      step('app'); write('Answer: Aina and Wei are remote today.', 'good');
    } else {
      write('Write tools change data, so this one stops for a person.');
      await wait(900); if (gone()) return;
      step('approve'); write('Your decision?', 'ask');
      decide.hidden = false;
      const ok = await new Promise(r => { answer = r; });
      answer = null;
      if (gone()) return;
      decide.hidden = true;
      if (ok) {
        write('You approved it.');
        step('app');
        await wait(700); if (gone()) return;
        write('Request saved in the sandbox app.', 'good');
      } else {
        write('You declined it. Nothing was changed.', 'stop');
        node('app').classList.add('skipped');
      }
    }
    await wait(900); if (gone()) return;
    step('log'); write('Recorded in the audit log.');
  }
  $$('.sim-task', sim).forEach(b => b.addEventListener('click', () => simulate(b.dataset.task)));
  // Play the read-only task once when the panel first comes into view
  if (!still) new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    if (!run) simulate('read');
  }, { threshold: 0.6 }).observe(sim);
  $('#simYes').addEventListener('click', () => answer?.(true));
  $('#simNo').addEventListener('click', () => answer?.(false));

  /* ---------- flip cards ---------- */
  $$('.project-card').forEach(card => {
    const [front, back] = $$('.flip-face', card);
    back.inert = true;
    card.addEventListener('click', e => {
      if (String(getSelection()).length) return;
      const flipped = card.classList.toggle('flipped');
      front.inert = flipped;
      back.inert = !flipped;
      if (e.target.closest('.flip-btn')) $('.flip-btn', flipped ? back : front).focus({ preventScroll: true });
    });
  });

  /* ---------- copy email ---------- */
  const copy = $('#copyMail'), label = $('span', copy), text = label.textContent;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('khenesh26@gmail.com'); label.textContent = 'Copied'; copy.classList.add('ok'); }
    catch (e) { label.textContent = 'khenesh26@gmail.com'; }
    setTimeout(() => { label.textContent = text; copy.classList.remove('ok'); }, 2200);
  });
})();

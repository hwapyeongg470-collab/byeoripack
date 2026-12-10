/* 벼리팩 hero: a stack of printed kraft boxes that topples when pressed.
   The world is Matter.js (loaded before this file); the boxes are drawn on our own canvas so they
   carry the client's print. Reduced motion, or no Matter: the stack is drawn at rest and never moves. */
(() => {
  const stage = document.querySelector('[data-boxes]');
  if (!stage) return;
  const canvas = stage;
  const reset = document.querySelector('.boxes__reset');
  const hint = document.querySelector('.boxes__hint');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const M = window.Matter;
  const css = getComputedStyle(document.documentElement);
  const tok = (n, f) => (css.getPropertyValue(n).trim() || f);
  const C = {
    kraft: tok('--kraft', '#b08d62'), kraft2: tok('--kraft-2', '#e8dbc4'), deep: tok('--kraft-deep', '#6e5333'),
    green: tok('--p-accent', '#2f5d46'), cream: tok('--die', '#faf8f4')
  };

  let W = 0, H = 0, dpr = 1, u = 60, floor = 0, wallL = 0, wallR = 0;
  let engine = null, boxes = [], raf = 0, running = false, last = 0, acc = 0, idle = 0, pushed = false;
  const STEP = 1000 / 60;

  /* the stack at rest, in box modules u: each box sits exactly on the one under it */
  const plan = () => {
    const span = wallR - wallL;
    const x0 = wallL + Math.max(0, (span - 8.2 * u) / 2);
    const g = 0.12 * u, e = 0.5;
    const A = { w: 3.2 * u, h: 2.2 * u, look: 'k' }, B = { w: 2.6 * u, h: 2.6 * u, look: 'k' };
    A.x = x0 + A.w / 2; A.y = floor - A.h / 2;
    B.x = A.x + A.w / 2 + g + B.w / 2; B.y = floor - B.h / 2;
    const Cc = { w: 2.4 * u, h: 1.6 * u, look: 'k' }; Cc.x = A.x + 0.2 * u; Cc.y = floor - A.h - Cc.h / 2 - e;
    const D = { w: 2.0 * u, h: 1.9 * u, look: 'k' }; D.x = B.x - 0.1 * u; D.y = floor - B.h - D.h / 2 - e;
    const E = { w: 2.2 * u, h: 1.5 * u, look: 'k' }; E.x = D.x - 0.25 * u; E.y = floor - B.h - D.h - E.h / 2 - 2 * e;
    const F = { w: 1.5 * u, h: 1.2 * u, look: 'k' }; F.x = E.x + 0.2 * u; F.y = E.y - E.h / 2 - F.h / 2 - e;
    const G = { w: 1.8 * u, h: 1.4 * u, look: 'k' }; G.x = Math.min(wallR - G.w / 2 - 2, B.x + B.w / 2 + g + G.w / 2); G.y = floor - G.h / 2;
    A.print = true; E.print = true;   // two of the seven carry the client's print, the rest are plain stock
    const looks = [[0, .1, .2], [-.06, .7, .6], [.1, .35, .9], [-.03, .9, .1], [.05, .15, .5], [-.09, .55, .3], [.07, .8, .75]];
    return [A, B, Cc, D, E, F, G].map((b, i) => Object.assign(b, { tone: looks[i][0], ox: looks[i][1], oy: looks[i][2] }));
  };

  const size = () => {
    const r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const phone = W < 640;
    const text = document.querySelector('.hero--boxes .hero__text');
    const tr = text && innerWidth >= 1024 ? text.getBoundingClientRect() : null;
    wallL = tr ? tr.right - r.left + 32 : 12;
    wallR = W - (phone ? 12 : 32);
    const top = phone ? 20 : 120;   // a phone gives the stack the full height, so the printed boxes read
    floor = H - (innerWidth >= 1024 ? Math.max(60, H * 0.1) : 14);
    u = Math.max(18, Math.min((wallR - wallL) / 8.6, (floor - top) / 8, 96));
  };

  /* ---- drawing: each box is cut from one photograph of real kraft board (CC0), so the fibres are real ---- */
  const LOGO = new Image();
  LOGO.src = 'favicon.svg';
  LOGO.onload = () => { if (!running) draw(); };
  const TEX = new Image();
  TEX.src = 'assets/img/photo-f170486113-960.jpg';
  TEX.onload = () => { if (!running) draw(); };
  const paint = (x, y, a, b) => {
    const { w, h, tone, ox, oy } = b;
    const r = Math.min(3, w * 0.03);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a);
    // contact shadow, then the board itself
    ctx.shadowColor = 'rgba(70,48,25,.28)'; ctx.shadowBlur = 0.25 * u; ctx.shadowOffsetY = 0.06 * u;
    ctx.fillStyle = C.kraft;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.save(); ctx.clip();
    if (TEX.complete && TEX.naturalWidth) {
      const k = (5 * u) / TEX.naturalWidth;            // the same fibre size on every box
      const tw = TEX.naturalWidth * k, th = TEX.naturalHeight * k;
      ctx.drawImage(TEX, -w / 2 - ox * (tw - w), -h / 2 - oy * Math.max(0, th - h), tw, Math.max(th, h));
    }
    // each sheet takes the dye a little differently
    if (tone) { ctx.fillStyle = tone > 0 ? `rgba(255,248,235,${tone})` : `rgba(90,58,28,${-tone})`; ctx.fillRect(-w / 2, -h / 2, w, h); }
    // light from above: the face darkens toward the floor
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, 'rgba(255,250,240,.10)'); g.addColorStop(1, 'rgba(60,38,18,.16)');
    ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
    // the lid flap: a fold line with a thin shadow under it
    const lid = Math.min(h * 0.2, 0.34 * u);
    ctx.fillStyle = 'rgba(60,38,18,.10)'; ctx.fillRect(-w / 2, -h / 2 + lid, w, Math.max(1.5, 0.035 * u));
    ctx.fillStyle = 'rgba(255,250,240,.18)'; ctx.fillRect(-w / 2, -h / 2 + lid - 1, w, 1);
    // brown packing tape over the seam, with a gloss line
    const tw = Math.max(8, Math.min(w * 0.2, 0.5 * u)), tl = lid + h * 0.18;
    ctx.fillStyle = 'rgba(150,100,45,.42)'; ctx.fillRect(-tw / 2, -h / 2, tw, tl);
    ctx.fillStyle = 'rgba(255,245,225,.32)'; ctx.fillRect(-tw / 2 + tw * 0.18, -h / 2, Math.max(1, tw * 0.1), tl);
    ctx.restore();
    // the print: the mark and the name in green ink, soaked into the board (multiply keeps the fibres showing)
    if (b.print && LOGO.complete && LOGO.naturalWidth) {
      const fs = Math.max(10, Math.min(h * 0.2, w * 0.13)), mk = fs * 1.25, gap = fs * 0.35;
      ctx.font = `700 ${fs}px "SUIT Variable", sans-serif`; ctx.textBaseline = 'middle';
      const tw = ctx.measureText('벼리팩').width, gx = -(mk + gap + tw) / 2, gy = lid / 2 + h * 0.08;
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.9;
      ctx.drawImage(LOGO, gx, gy - mk / 2, mk, mk);
      ctx.fillStyle = C.green; ctx.fillText('벼리팩', gx + mk + gap, gy + fs * 0.04);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // the cut edge
    ctx.strokeStyle = 'rgba(90,62,32,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, r); ctx.stroke();
    ctx.restore();
  };
  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (floor < H - 1) { ctx.fillStyle = C.kraft2; ctx.globalAlpha = 0.55; ctx.fillRect(0, floor, W, H - floor); ctx.globalAlpha = 1; }
    for (const b of boxes) b.body ? paint(b.body.position.x, b.body.position.y, b.body.angle, b) : paint(b.x, b.y, 0, b);
  };

  /* ---- the world ---- */
  const build = (drop) => {
    boxes = plan();
    if (!engine) return;
    M.Composite.clear(engine.world, false);
    const T = 400, opt = { isStatic: true };
    M.Composite.add(engine.world, [
      M.Bodies.rectangle(W / 2, floor + T / 2, W * 3, T, opt),
      M.Bodies.rectangle(wallL - T / 2, H / 2, T, H * 4, opt),
      M.Bodies.rectangle(wallR + T / 2, H / 2, T, H * 4, opt),
      M.Bodies.rectangle(W / 2, -H * 0.6 - T / 2, W * 3, T, opt)
    ]);
    const lift = () => drop ? Math.min(H * 0.22, 3 * u) : 0;   // the whole stack comes down as one and lands
    boxes.forEach((b, i) => {
      b.body = M.Bodies.rectangle(b.x, b.y - lift(i), b.w, b.h, {
        chamfer: { radius: Math.min(4, b.w * 0.04) }, friction: 0.7, frictionStatic: 1, restitution: 0.08, density: 0.0016, slop: 0.02
      });
    });
    M.Composite.add(engine.world, boxes.map((b) => b.body));
  };

  let seen = true;
  const tick = (now) => {
    if (!seen) { running = false; return; }
    acc += Math.min(64, now - last); last = now;
    while (acc >= STEP) { M.Engine.update(engine, STEP); acc -= STEP; }
    draw();
    idle = boxes.every((b) => b.body.isSleeping || b.body.speed < 0.02 && Math.abs(b.body.angularVelocity) < 0.0005) ? idle + 1 : 0;
    if (idle > 40) { running = false; return; }
    raf = requestAnimationFrame(tick);
  };
  const wake = () => { idle = 0; if (running || !seen) return; running = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(tick); };

  const push = (px, py) => {
    const R = Math.max(4.5 * u, (wallR - wallL) * 0.55);
    const k = 0.34 * u;
    let hit = false;
    for (const b of boxes) {
      const p = b.body.position, dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy) || 1;
      if (d > R) continue;
      const f = (1 - d / R) * k;
      M.Sleeping.set(b.body, false);
      M.Body.setVelocity(b.body, { x: b.body.velocity.x + (dx / d) * f, y: b.body.velocity.y + (dy / d - 0.35) * f });
      M.Body.setAngularVelocity(b.body, b.body.angularVelocity + Math.sign(dx || 1) * 0.014 * f);
      hit = true;
    }
    if (!hit) return;
    wake();
    if (!pushed) { pushed = true; if (hint) hint.classList.add('is-gone'); reset.hidden = false; }
  };

  const start = (drop) => {
    cancelAnimationFrame(raf); running = false;
    size();
    const live = M && !still.matches;
    if (live && !engine) engine = M.Engine.create({ enableSleeping: true, gravity: { x: 0, y: 1, scale: 0.0016 } });
    if (!live && engine) { M.Engine.clear(engine); engine = null; }
    build(live && drop);
    draw();
    if (live) wake();
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!engine) return;
    const r = canvas.getBoundingClientRect();
    push(e.clientX - r.left, e.clientY - r.top);
  });
  reset.addEventListener('click', () => { pushed = false; reset.hidden = true; if (hint) hint.classList.remove('is-gone'); start(true); });
  let rt, lastW = 0, lastH = 0, first = true;
  new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect;
    if (Math.abs(width - lastW) < 2 && Math.abs(height - lastH) < 2) return;
    lastW = width; lastH = height;
    if (first) return;
    clearTimeout(rt); rt = setTimeout(() => start(false), 200);
  }).observe(stage);
  still.addEventListener('change', () => start(false));
  if (!M && hint) hint.hidden = true;
  if (still.matches && hint) hint.hidden = true;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && engine) wake(); }).observe(stage);
  const go = () => { first = false; start(true); };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    if (TEX.complete) go(); else { TEX.onload = TEX.onerror = go; }
  });
})();

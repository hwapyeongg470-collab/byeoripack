/* 벼리팩: the quantity calculator (design A) and the die-line redrawn from the size inputs (design C). */
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const won = (n) => n.toLocaleString('ko-KR');

  /* the calculator and the die-line live on the home page only; privacy and credits load this file too */
  if (!$('#qty')) return;

  /* the calculator */
  const qty = $('#qty'), total = $('.calc__total'), note = $('#calc-note'), bar = $('.meter__bar');
  const items = {
    '인쇄 박스': { unit: 450, from: 1000, min: 500, lead: '10~14일' },
    '쇼핑백': { unit: 380, from: 500, min: 500, lead: '10~14일' },
    '완충재': { roll: 28000, min: 1, lead: '3~5일' },
    '샘플': { free: true, min: 1, lead: '3~5일' }
  };
  const put = (k, v) => { const e = document.querySelector(`[data-sheet="${k}"]`); if (e) e.textContent = v; };
  /* the total counts up or down to its new figure when a +/- press or an item change moves it;
     typing sets it at once, and reduced motion always does. aria-busy holds the live region to the end. */
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let shown = null, tween = 0, guard = 0, roll = false;
  const setTotal = (v) => {
    cancelAnimationFrame(tween); clearTimeout(guard);
    const anim = roll; roll = false;
    if (v == null || typeof v === 'string') { shown = null; total.removeAttribute('aria-busy'); total.textContent = v; return; }
    const from = shown;
    shown = v;
    if (!anim || from == null || from === v || still.matches) { total.removeAttribute('aria-busy'); total.textContent = `${won(v)}원부터`; return; }
    total.setAttribute('aria-busy', 'true');
    const t0 = performance.now(), dur = 260;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      total.textContent = `${won(Math.round((from + (v - from) * e) / 10) * 10)}원부터`;
      if (k < 1) tween = requestAnimationFrame(tick); else { total.textContent = `${won(v)}원부터`; total.removeAttribute('aria-busy'); }
    };
    tween = requestAnimationFrame(tick);
    // a background tab never runs frames: land on the figure anyway
    guard = setTimeout(() => { cancelAnimationFrame(tween); total.textContent = `${won(v)}원부터`; total.removeAttribute('aria-busy'); }, dur + 150);
  };
  /* the sample buttons land here: with the sample picked, the heading, the lead and the button say sample, not quote */
  const qh = $('#quote-h'), ql = $('#quote .section-head .t-lead'), qb = $('#quote button[type=submit]');
  const qDef = [qh && qh.textContent, ql && ql.textContent, qb && qb.textContent];
  /* when the words change, they cross through a 2px blur so the change reads as one shift, not a swap */
  const swap = (el, text) => {
    if (!el || el.textContent === text) return;
    el.textContent = text;
    if (!el.animate) return;
    const kf = still.matches ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ opacity: 0.35, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }];
    el.animate(kf, { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  };
  const say = (free) => {
    swap(qh, free ? '샘플 받을 박스를 알려주세요' : qDef[0]);
    swap(ql, free ? '크기만 적어 주시면 3~5일 안에 실물 샘플을 보내 드립니다. 샘플은 1회 무료입니다.' : qDef[1]);
    swap(qb, free ? '무료 샘플 신청' : qDef[2]);
  };
  const num = () => Number(String(qty.value).replace(/[^\d]/g, '')) || 0;
  qty.addEventListener('blur', () => { const n = num(); if (n) qty.value = won(n); });
  const current = () => items[($('[name=product]:checked') || {}).value] || items['인쇄 박스'];
  const render = () => {
    const it = current();
    const name = ($('[name=product]:checked') || {}).value || '인쇄 박스';
    put('item', name); put('lead', it.lead);
    const n0 = num();
    put('qty', it.roll ? `${won(n0)}롤` : `${won(n0)}개`);
    qty.min = String(it.min);
    qty.step = it.min === 1 ? '1' : '100';
    const n = num();
    qty.setCustomValidity(!it.free && !it.roll && n < it.min ? '최소 주문 수량은 500개입니다.' : '');
    bar.style.transform = `scaleX(${Math.min(n / 2000, 1)})`;
    say(!!it.free);
    if (it.free) { setTotal('1회 무료'); note.textContent = `실물 샘플, 기간 ${it.lead}`; return; }
    if (it.roll) { setTotal(`롤당 ${won(it.roll)}원`); note.textContent = `수량은 롤 단위로 견적서에 적습니다. 납기 ${it.lead}`; return; }
    if (n < it.min) { setTotal('500개부터'); note.textContent = '최소 주문 수량은 500개입니다.'; return; }
    if (n < it.from) { setTotal('견적서로 안내'); note.textContent = `${won(it.from)}개부터 개당 ${it.unit}원이 적용됩니다. 크기와 인쇄에 따라 달라집니다.`; return; }
    setTotal(n * it.unit);
    note.textContent = `개당 ${it.unit}원, 납기 ${it.lead}. 크기와 인쇄에 따라 달라집니다.`;
  };
  $$('.step').forEach((b) => b.addEventListener('click', () => {
    const it = current();
    const d = it.min === 1 ? Math.sign(Number(b.dataset.d)) : Number(b.dataset.d);
    qty.value = won(Math.max(it.min, num() + d));
    roll = true;
    qty.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  const sync = () => put('total', total.textContent);
  new MutationObserver(sync).observe(total, { childList: true, characterData: true, subtree: true });
  qty.addEventListener('input', render);
  $$('[name=product]').forEach((r) => r.addEventListener('change', () => { roll = true; render(); }));
  $$('[data-pick]').forEach((a) => a.addEventListener('click', () => {
    const r = $(`[name=product][value="${a.dataset.pick}"]`);
    if (r) { r.checked = true; render(); }
  }));
  render();

  /* the die-line: a regular slotted carton, length L and width W round the walls, height H, flaps W/2 */
  const svg = $('#dieline-svg'), fig = $('.dieline__fig');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; };
  const draw = (L, W, H) => {
    const VW = 1250, VH = 460, glue = 0.1 * Math.min(L, W, 40) + 25;
    const w = svg.getBoundingClientRect().width || 600, sc = VW / w, narrow = w < 560;
    const fs = narrow ? 13 * sc : 22, side = narrow ? 0 : 130, foot = narrow ? fs * 1.8 : 40;
    const span = 2 * L + 2 * W + glue, tall = H + W;
    const k = Math.min((VW - 50 - side) / span, (VH - 30 - foot) / tall);
    const x0 = (VW - side - span * k) / 2 + glue * k, y0 = (VH - foot - tall * k) / 2;
    const f = (W / 2) * k, h = H * k, gap = 3;
    const panels = [L, W, L, W].map((v) => v * k);
    svg.replaceChildren();
    const net = el('g', { class: 'd-net' });
    const yb = y0 + f, ye = yb + h;
    net.append(el('path', { d: `M${x0} ${yb + 8} L${x0 - glue * k} ${yb + 22} L${x0 - glue * k} ${ye - 22} L${x0} ${ye - 8} Z` }));
    net.append(el('rect', { x: x0, y: yb, width: panels.reduce((a, b) => a + b, 0), height: h }));
    let x = x0;
    const xs = [];
    panels.forEach((p) => { xs.push(x); net.append(el('rect', { x: x + gap, y: y0, width: p - 2 * gap, height: f }), el('rect', { x: x + gap, y: ye, width: p - 2 * gap, height: f })); x += p; });
    svg.append(net);
    const xEnd = x;
    svg.append(el('path', { class: 'd-fold', d: `M${x0} ${yb} H${xEnd} M${x0} ${ye} H${xEnd} ` + xs.map((v) => `M${v} ${yb} V${ye}`).join(' ') }));
    let cut = `M${x0} ${yb} L${x0} ${yb + 8} L${x0 - glue * k} ${yb + 22} L${x0 - glue * k} ${ye - 22} L${x0} ${ye - 8} L${x0} ${ye}`;
    panels.forEach((p, i) => { const a = xs[i] + gap, b = xs[i] + p - gap; cut += ` L${a} ${ye} L${a} ${ye + f} L${b} ${ye + f} L${b} ${ye}`; });
    cut += ` L${xEnd} ${ye} L${xEnd} ${yb}`;
    [...panels].reverse().forEach((p, j) => { const i = 3 - j; const a = xs[i] + gap, b = xs[i] + p - gap; cut += ` L${b} ${yb} L${b} ${y0} L${a} ${y0} L${a} ${yb}`; });
    svg.append(el('path', { class: 'd-cut', d: cut + ' Z' }));
    const pw = panels[0] * 0.6, ph = h * 0.56;
    if (pw > 60 && ph > 30) {
      svg.append(el('rect', { class: 'd-print', x: x0 + (panels[0] - pw) / 2, y: yb + (h - ph) / 2, width: pw, height: ph }));
      const lf = narrow ? 12 * sc : 26;
      svg.append(el('text', { class: 'd-logo', x: x0 + panels[0] / 2, y: yb + h / 2 + lf * 0.35, 'text-anchor': 'middle', style: `font-size:${lf}px` }, '로고 자리'));
    }
    const mm = (v) => Math.round(v * 10).toLocaleString('ko-KR');
    if (narrow) {
      svg.append(el('text', { class: 'd-dim', x: VW / 2, y: VH - fs * 0.4, 'text-anchor': 'middle', style: `font-size:${fs}px` }, `가로 ${mm(L)}, 세로 ${mm(W)}, 높이 ${mm(H)} mm`));
    } else {
      svg.append(el('text', { class: 'd-dim', x: x0 + panels[0] / 2, y: Math.min(VH - 8, ye + f + 32), 'text-anchor': 'middle' }, `가로 ${mm(L)}`));
      svg.append(el('text', { class: 'd-dim', x: xs[1] + panels[1] / 2, y: Math.min(VH - 8, ye + f + 32), 'text-anchor': 'middle' }, `세로 ${mm(W)}`));
      svg.append(el('text', { class: 'd-dim', x: xEnd + 14, y: yb + h / 2 + 8 }, `높이 ${mm(H)}`));
    }
    fig.setAttribute('aria-label', `택배 박스 전개도, 가로 ${mm(L)}, 세로 ${mm(W)}, 높이 ${mm(H)} 밀리미터`);
  };
  const sizes = ['#size-w', '#size-d', '#size-h'].map($);
  const redraw = () => {
    const v = sizes.map((i) => Number(i.value));
    if (v.every((n, i) => n >= (i === 2 ? 3 : 5) && n <= 150)) {
      draw(v[0], v[1], v[2]);
      const mm = (n) => Math.round(n * 10).toLocaleString('ko-KR');
      document.querySelector('[data-sheet="size"]').textContent = `가로 ${mm(v[0])}, 세로 ${mm(v[1])}, 높이 ${mm(v[2])} mm`;
    }
  };
  sizes.forEach((i) => i.addEventListener('input', redraw));
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(redraw, 150); });
  redraw();
})();

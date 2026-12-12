/* Qaldyq · interface motion for the staff workspace (v7).
   - KPI numbers count up when they appear or change (from the old value to the new one).
   - When the section changes, the top-level blocks of #main rise in one after another.
   Nothing runs with prefers-reduced-motion, and the final text is always the exact server-formatted value. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const shown = new Map();   // "view:index" → last value that finished animating
  let lastView = null;

  const parse = text => {
    const match = /^[\s]*(-?[\d\s  ]+(?:,\d+)?)/.exec(text);
    if (!match) return null;
    const raw = match[1].trim(), value = Number(raw.replace(/[\s  ]/g, '').replace(',', '.'));
    const lead = text.slice(0, text.indexOf(raw));
    return Number.isFinite(value) ? { value, digits: (raw.split(',')[1] || '').length, lead, rest: text.slice(lead.length + raw.length) } : null;
  };
  const ease = x => 1 - Math.pow(1 - x, 3);

  const DURATION = 900, running = new Map(); // "view:index" → {from, target, start, step}
  const digitNode = el => el && [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue));

  // One loop per number. Each frame looks the element up again, because the view may be re-rendered
  // (or its text nodes replaced by the language layer) while the count is still running.
  function countUp(main, view, index, key, from, target) {
    const parsed = parse(target);
    if (!parsed) return;
    const format = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: parsed.digits, maximumFractionDigits: parsed.digits });
    const run = { from, target, start: performance.now() };
    run.step = now => {
      const p = Math.min(1, (now - run.start) / DURATION), node = digitNode(main.querySelectorAll('.stat-value')[index]);
      if (running.get(key) !== run) return;
      const text = p >= 1 ? target : parsed.lead + format.format(from + (parsed.value - from) * ease(p)) + parsed.rest;
      if (node && node.nodeValue !== text) node.nodeValue = text;
      if (p < 1 && main.isConnected) requestAnimationFrame(run.step); else running.delete(key);
    };
    running.set(key, run);
    run.step(performance.now()); // paint the first step now so the final value never flashes
    // Safety net: background tabs pause requestAnimationFrame; the exact value must still land.
    setTimeout(() => run.step(run.start + DURATION), DURATION + 150);
  }

  function animateNumbers(main, view) {
    main.querySelectorAll('.stat-value').forEach((el, index) => {
      const node = digitNode(el);
      if (!node) return;
      const key = `${view}:${index}`, target = node.nodeValue, before = shown.get(key), run = running.get(key);
      if (run && run.target === target) return run.step(performance.now()); // re-rendered mid-count: keep counting
      shown.set(key, target);
      if (calm.matches || document.hidden || before === target) return;
      const from = before ? parse(before)?.value ?? 0 : 0, parsed = parse(target);
      if (!parsed || parsed.value === from) return;
      countUp(main, view, index, key, from, target);
    });
  }

  function enter(main) {
    main.classList.remove('view-enter');
    void main.offsetWidth;
    main.classList.add('view-enter');
    clearTimeout(enter.timer);
    enter.timer = setTimeout(() => main.classList.remove('view-enter'), 900);
  }

  function update(main) {
    if (!main.firstElementChild || main.querySelector(':scope > .loading')) return;
    const view = typeof state === 'object' && state ? state.view : location.hash;
    if (view !== lastView) { lastView = view; if (!calm.matches) enter(main); }
    animateNumbers(main, view);
  }

  function watch(main) {
    new MutationObserver(records => { if (records.some(r => r.target === main)) update(main); }).observe(main, { childList: true });
    update(main); // the first render may already be in place before this observer exists
  }

  // #main is replaced on login/logout; watch whichever one is current.
  let current = null;
  new MutationObserver(() => {
    const main = document.getElementById('main');
    if (main && main !== current && main.closest('.app-shell')) { current = main; lastView = null; watch(main); }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();

/* Qaldyq · H1 control room: campus flags, the isometric ATU campus and the dashboard hero markup.
   Pure functions on plain data; app.js and the student app pass state in. Exposed as window.QaldyqCampus. */
(() => {
  const VALID = new Set(['submitted', 'in_review', 'accepted']);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n, d = 0) => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(n) || 0);
  const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const iso10 = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  /* Per organisation: alert (a report over 3x that org's median, at least 3 sent reports); late (active org
     with no submitted/accepted report for last month, after the 5th — judged only when the loaded range covers
     the whole previous month); ok (has an accepted report); idle. */
  function analyse(orgs, reports, today, range) {
    const first = new Date(today.getFullYear(), today.getMonth() - 1, 1), last = new Date(today.getFullYear(), today.getMonth(), 0);
    const key = iso10(first).slice(0, 7), covered = !range || (range.start <= iso10(first) && range.end >= iso10(last));
    const out = new Map();
    for (const org of orgs) {
      const own = reports.filter(r => r.org_id === org.id), sent = own.filter(r => r.status !== 'draft' && r.status !== 'returned');
      let status = 'idle', peak = null;
      if (sent.length >= 3) {
        const mid = median(sent.map(r => Number(r.kg) || 0));
        peak = sent.reduce((a, r) => (Number(r.kg) > Number(a?.kg ?? -1) ? r : a), null);
        if (mid > 0 && Number(peak.kg) > 3 * mid) status = 'alert'; else peak = null;
      }
      if (status === 'idle' && covered && own.length && today.getDate() > 5 && !own.some(r => VALID.has(r.status) && String(r.report_date).startsWith(key))) status = 'late';
      if (status === 'idle' && own.some(r => r.status === 'accepted')) status = 'ok';
      out.set(org.id, { status, peak });
    }
    return out;
  }
  const flags = (orgs, reports, today, range) => new Map([...analyse(orgs, reports, today, range)].map(([id, a]) => [id, a.status]));

  /* ---------- isometric drawing (origin at 0,0; the viewBox is fitted to what was drawn) ---------- */
  const S = 19;
  const iso = (x, y, z) => [(x - y) * 0.866 * S, (x + y) * 0.5 * S - z * S];
  let B; // bounds of the current drawing
  const grow = (x, y) => { B.x0 = Math.min(B.x0, x); B.x1 = Math.max(B.x1, x); B.y0 = Math.min(B.y0, y); B.y1 = Math.max(B.y1, y); };
  const pts = list => list.map(([x, y]) => { grow(x, y); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ');
  const FACES = { idle: ['#e9ebec', '#c3c7ca', '#9ba0a4'], ok: ['#f4f5f6', '#cdd1d4', '#a5aaae'], late: ['#f4f5f6', '#cdd1d4', '#a5aaae'], alert: ['#ff8a80', '#ff4b3e', '#c9302a'], plate: ['#3e4347', '#2c3033', '#212427'], atu: ['#f7f8f9', '#d9dcde', '#b3b8bb'], glass: ['#8fa3ad', '#5d707a', '#4a5a63'] };
  function box(x, y, w, d, h, tone, z = 0, cls = '') {
    const c = FACES[tone] || FACES.idle;
    const top = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
    const left = [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
    const right = [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)];
    return `<polygon class="f-l${cls}" points="${pts(left)}" fill="${c[1]}"/><polygon class="f-r${cls}" points="${pts(right)}" fill="${c[2]}"/><polygon class="f-t${cls}" points="${pts(top)}" fill="${c[0]}"/>`;
  }
  function windows(x, y, w, h) {
    let s = '';
    for (let i = 0.45; i < w - 0.3; i += 0.8) for (let k = 0.5; k < h - 0.35; k += 0.8) s += `<polygon points="${pts([iso(x + i, y, k), iso(x + i + 0.42, y, k), iso(x + i + 0.42, y, k + 0.38), iso(x + i, y, k + 0.38)])}" fill="#00000030"/>`;
    return s;
  }
  // Horizontal glazing band per storey on both visible faces of a block.
  function bands(x, y, w, d, z0, floors, fh) {
    let s = '';
    for (let f = 0; f < floors; f++) {
      const a = z0 + f * fh + fh * 0.32, b = a + fh * 0.42;
      s += `<polygon points="${pts([iso(x + 0.15, y + d, a), iso(x + w - 0.15, y + d, a), iso(x + w - 0.15, y + d, b), iso(x + 0.15, y + d, b)])}" fill="#3a4a53" opacity=".75"/>`;
      s += `<polygon points="${pts([iso(x + w, y + 0.15, a), iso(x + w, y + d - 0.15, a), iso(x + w, y + d - 0.15, b), iso(x + w, y + 0.15, b)])}" fill="#2c3a42" opacity=".75"/>`;
    }
    return s;
  }
  const tree = (x, y) => { const [cx, cy] = iso(x, y, 0); grow(cx - 6, cy - 20); grow(cx + 6, cy); return `<g class="deco"><rect x="${(cx - 1).toFixed(1)}" y="${(cy - 9).toFixed(1)}" width="2" height="9" fill="#6b7277"/><circle cx="${cx.toFixed(1)}" cy="${(cy - 13).toFixed(1)}" r="5.5" fill="#cfd3d6" stroke="#0b0c0d" stroke-width=".6"/></g>`; };
  // Text lying on the ground along the x axis (angle 30°) or the y axis (−30°, reading left to right).
  const street = (x, y, text, axis) => { const [cx, cy] = iso(x, y, 0); grow(cx - 70, cy - 20); grow(cx + 70, cy + 20); return `<text class="street" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${axis === 'x' ? 30 : -30})" text-anchor="middle">${text}</text>`; };
  const HEIGHTS = [2.6, 4.2, 1.6, 2.2, 3.0, 1.5, 2.4, 1.9, 3.4];

  /* The 13-storey ATU main building at the corner of Tole bi and Baitursynov streets: a two-storey podium and an
     eleven-storey slab with glazing bands and the ATU sign on the crown. A landmark, not an organisation. */
  function atuMain(x, y) {
    const fh = 0.42, podium = 2, tower = 11, top = (podium + tower) * fh;
    let s = `<g class="atu-main" data-landmark="atu-main" data-floors="${podium + tower}"><title>АТУ бас корпусы · Төле би, 100 · 13 қабат</title>`;
    s += box(x - 1.2, y - 0.6, 6.6, 5.2, podium * fh, 'atu') + bands(x - 1.2, y - 0.6, 6.6, 5.2, 0, podium, fh);
    s += box(x, y, 4.2, 3.6, tower * fh, 'atu', podium * fh) + bands(x, y, 4.2, 3.6, podium * fh, tower, fh);
    s += box(x + 1.1, y + 0.8, 2.0, 1.8, 0.5, 'glass', top);
    // Dark sign plate across the crown of the street-facing side, with the white ATU lettering.
    s += `<polygon class="atu-plate" points="${pts([iso(x + 0.35, y + 3.6, top - 0.95), iso(x + 3.0, y + 3.6, top - 0.95), iso(x + 3.0, y + 3.6, top - 0.1), iso(x + 0.35, y + 3.6, top - 0.1)])}" fill="#0b0c0d"/>`;
    const [sx, sy] = iso(x + 0.6, y + 3.6, top - 0.75);
    s += `<text class="atu-sign" transform="matrix(0.866 0.5 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)})">ATU</text>`;
    return s + '</g>';
  }

  function svg(orgs, flagMap, selectedId, { interactive = true, peaks = new Map() } = {}) {
    B = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const cols = 3, rows = Math.max(1, Math.ceil(orgs.length / cols)), pitch = 5, w = 3.4, rowStart = 7;
    const width = (cols - 1) * pitch + w, depth = rowStart + (rows - 1) * pitch + w;
    let s = box(-1.6, -1.8, width + 3.2, depth + 3.4, 0.35, 'plate', -0.35);
    s += street(width / 2, depth + 2.4, 'Төле би көшесі', 'x') + street(width + 2.4, depth / 2 + 1, 'Байтұрсынұлы көшесі', 'y');
    s += tree(-0.9, rowStart - 1.6) + tree(width + 0.6, -0.9) + tree(width + 0.6, rowStart - 1.6);
    s += atuMain(width / 2 - 2.1, -0.6);
    const spots = orgs.map((org, i) => ({ org, i, x: (i % cols) * pitch, y: rowStart + Math.floor(i / cols) * pitch })).sort((a, b) => a.x + a.y - (b.x + b.y));
    const pins = [];
    for (const { org, i, x, y } of spots) {
      const status = flagMap.get(org.id) || 'idle', h = HEIGHTS[i % HEIGHTS.length], sel = String(org.id) === String(selectedId);
      const [tx, ty] = iso(x + w / 2, y + w / 2, h);
      const attrs = interactive ? ` tabindex="0" role="button" aria-label="${esc(org.name)}"` : '';
      s += `<g data-org="${org.id}" data-slot="${i}" class="bld is-${status}${sel ? ' is-selected' : ''}${interactive ? '' : ' ro'}"${attrs} style="--d:${(i * 0.06).toFixed(2)}s"><title>${esc(org.name)}</title>`;
      s += box(x, y, w, w, h, status) + windows(x, y + w, w, h);
      if (status === 'late') s += `<polygon class="late-ring" points="${pts([iso(x, y, h), iso(x + w, y, h), iso(x + w, y + w, h), iso(x, y + w, h)])}" fill="none" stroke="#f0a73a" stroke-width="2.2"/>`;
      s += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="4.5" fill="#fff" stroke="#0b0c0d" stroke-width="1.4"/><circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="1.8" fill="${status === 'ok' ? '#34d27b' : '#0b0c0d'}"/></g>`;
      // Pins only for outliers and the chosen building: late ones keep their amber ring and the attention list.
      if (status === 'alert' || sel) pins.push({ tx, ty, status, value: status === 'alert' && peaks.has(org.id) ? `${num(peaks.get(org.id), 1)} кг` : '' });
    }
    for (const p of pins) {
      const label = { alert: 'Қалдық жоғары', late: 'Есеп кешікті', ok: 'Қабылданды' }[p.status] || 'Таңдалды';
      const longest = { 'Қалдық жоғары': 15, 'Есеп кешікті': 16, 'Қабылданды': 10, 'Таңдалды': 8 }[label]; // longest of KK/RU
      const width = Math.max(longest, p.value.length) * 6 + 18, height = p.value ? 30 : 20, lx = p.tx - width / 2, ly = p.ty - 30 - height;
      grow(lx, ly); grow(lx + width, ly + height);
      s += `<g class="pin is-${p.status}"><line x1="${p.tx.toFixed(1)}" y1="${(p.ty - 6).toFixed(1)}" x2="${p.tx.toFixed(1)}" y2="${(ly + height).toFixed(1)}" stroke="#8a9196" stroke-width="1"/><rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${width.toFixed(1)}" height="${height}" rx="6" fill="#1b1e21"/><text x="${p.tx.toFixed(1)}" y="${(ly + 13).toFixed(1)}" text-anchor="middle" class="pin-k">${label}</text>${p.value ? `<text x="${p.tx.toFixed(1)}" y="${(ly + 25).toFixed(1)}" text-anchor="middle" class="pin-n">${esc(p.value)}</text>` : ''}</g>`;
    }
    const pad = 8, vx = B.x0 - pad, vy = B.y0 - pad, vw = B.x1 - B.x0 + 2 * pad, vh = B.y1 - B.y0 + 2 * pad;
    return `<svg class="h1-campus" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" role="group" aria-label="Кампус картасы">${s}</svg>`;
  }

  /* ---------- control room markup ---------- */
  function dots(fraction) {
    let s = '';
    for (let i = 0; i < 22; i++) {
      const a = Math.PI + (i / 21) * Math.PI, on = i / 21 <= fraction + 1e-9;
      s += `<circle cx="${(95 + Math.cos(a) * 78).toFixed(1)}" cy="${(100 + Math.sin(a) * 74).toFixed(1)}" r="${on ? 5.2 : 4}" class="${on ? 'on' : 'off'}"/><circle cx="${(95 + Math.cos(a) * 62).toFixed(1)}" cy="${(100 + Math.sin(a) * 59).toFixed(1)}" r="${on ? 3 : 2.4}" class="${on ? 'on2' : 'off2'}"/>`;
    }
    return `<svg viewBox="0 0 190 108" aria-hidden="true">${s}</svg>`;
  }
  function hexes(share) {
    let s = '';
    const cells = [];
    for (let row = 0; row < 8; row++) for (let col = 0; col < 7; col++) { const x = 18 + col * 15.75 + (row % 2) * 7.8, y = 14 + row * 13.5; if (Math.hypot(x - 72, y - 62) <= 58) cells.push([x, y]); }
    cells.sort((a, b) => a[0] + a[1] * 0.3 - (b[0] + b[1] * 0.3));
    const green = Math.round(cells.length * share);
    cells.forEach(([x, y], k) => { s += `<polygon class="${k < green ? 'g' : 'r'}" points="${[...Array(6)].map((_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return `${(x + Math.cos(a) * 8.3).toFixed(1)},${(y + Math.sin(a) * 8.3).toFixed(1)}`; }).join(' ')}"/>`; });
    return `<svg viewBox="0 0 150 128" aria-hidden="true">${s}</svg>`;
  }
  const sum = (rows, key) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);
  const toggle = (label, on) => `<div class="h1-tg${on ? '' : ' off'}"><span>${label}</span><i aria-label="${on ? 'иә' : 'жоқ'}"></i></div>`;
  const kv = (k, v) => `<div class="h1-kv"><span>${k}</span><b>${v}</b></div>`;
  const track = (label, value, fraction) => `<div class="h1-track"><div><span>${label}</span><b>${value}</b></div><p><i style="left:${Math.round(Math.max(0, Math.min(1, fraction)) * 94)}%"></i></p></div>`;

  // Organisation names are rendered whole (the i18n dictionary translates them); CSS ellipsis keeps them short.
  function controlRoom({ orgs, reports, accepted, selected, today, canSelect, range }) {
    const info = analyse(orgs, reports, today, range), map = new Map([...info].map(([id, a]) => [id, a.status]));
    const peaks = new Map([...info].filter(([, a]) => a.peak).map(([id, a]) => [id, a.peak.kg]));
    const sel = orgs.find(o => String(o.id) === String(selected)), scope = r => !sel || r.org_id === sel.id;
    const mine = reports.filter(scope), ok = accepted.filter(scope);
    const kg = sum(ok, 'kg'), diverted = sum(ok, 'diverted_kg'), portions = ok.filter(r => r.portions > 0), per100 = portions.length ? sum(portions, 'kg') / sum(portions, 'portions') * 100 : null;
    const count = s => mine.filter(r => r.status === s).length, waiting = count('submitted') + count('in_review'), sent = mine.filter(r => r.status !== 'draft').length;
    const last = mine.filter(r => r.status !== 'draft').map(r => r.report_date).sort().pop();
    const alerts = orgs.filter(o => ['alert', 'late'].includes(map.get(o.id)));
    const name = o => `<span class="h1-name">${esc(o.name)}</span>`;
    const pill = (id, label, status) => canSelect ? `<button type="button" class="h1-zone${String(selected) === String(id) ? ' on' : ''}" data-org-pill="${id}">${status === 'alert' || status === 'late' ? `<b class="is-${status}">▲</b> ` : ''}${label}</button>` : `<span class="h1-zone${String(selected) === String(id) ? ' on' : ''}">${label}</span>`;
    const row = o => { const a = info.get(o.id), body = `${name(o)}<small>${a.status === 'alert' ? `${num(a.peak.kg, 1)} кг · ${esc(a.peak.report_date)}` : 'Есеп кешікті'}</small>`; return canSelect ? `<button type="button" data-org-pill="${o.id}" class="is-${a.status}">${body}</button>` : `<div class="h1-row is-${a.status}">${body}</div>`; };
    const flow = [['submitted', 'Жіберілді'], ['in_review', 'Тексеруде'], ['accepted', 'Қабылданды'], ['returned', 'Қайтарылды']];
    return `<section class="h1-room" aria-label="Басқару орталығы">
<div class="h1-zones" role="group" aria-label="Асханалар">${pill(0, 'Бүкіл кампус', '')}${orgs.map(o => pill(o.id, name(o), map.get(o.id))).join('')}</div>
<div class="h1-stage">
 <aside class="h1-side"><h4>${sel ? 'Асхана деректері' : 'Кампус деректері'}</h4><div class="h1-box">${kv('Ұйым', sel ? name(sel) : `${orgs.length}`)}${kv('Есептер', `${mine.length}`)}${kv('Қабылданды', `${count('accepted')}`)}${kv('Соңғы есеп', last ? esc(last) : '—')}</div>
  <h4>Күйі</h4>${toggle('Есеп жіберілді', sent > 0)}${toggle('Тексерушіде қабылданды', count('accepted') > 0)}${toggle('Бөлек жинау', diverted > 0)}</aside>
 <div class="h1-scene">${svg(orgs, map, selected, { interactive: canSelect, peaks })}<div class="h1-legend"><span class="is-atu">АТУ бас корпусы · 13 қабат</span><span class="is-alert">Ауытқу</span><span class="is-late">Есеп кешікті</span><span class="is-ok">Қабылданды</span>${canSelect ? '<span class="hint">Ғимаратты басыңыз</span>' : ''}</div></div>
 <aside class="h1-side"><h4>Көрсеткіштер</h4><div class="h1-box">${track('Масса, кг', num(kg, 1), Math.min(1, kg / Math.max(1, sum(accepted, 'kg'))))}${track('кг / 100 порция', per100 === null ? '—' : num(per100, 2), per100 === null ? 0 : Math.min(1, per100 / 20))}<div class="h1-out"><span>Өңдеуге</span><b>${kg ? num(diverted / kg * 100, 1) : '0'}%</b></div></div>
  <h4>Назар аударыңыз</h4><div class="h1-box h1-list">${alerts.length ? alerts.slice(0, 4).map(row).join('') + (alerts.length > 4 ? `<p class="h1-more">+${alerts.length - 4}</p>` : '') : '<p class="h1-calm">Ескерту жоқ</p>'}</div></aside>
</div>
<div class="h1-cards">
 <article class="h1-card h1-gauge"><h5>Тіркелген қалдық</h5>${dots(sent ? count('accepted') / sent : 0)}<div class="h1-big">${num(kg, 1)}<small>кг · қабылданған</small></div><div class="h1-foot"><span>Тексеру аяқталды</span><b>${sent ? Math.round(count('accepted') / sent * 100) : 0}%</b></div></article>
 <article class="h1-card h1-flow"><h5>Есептер ағыны</h5><span class="h1-load">${waiting} тексеруді күтуде</span><div class="h1-bar">${flow.map(([s]) => `<i class="s-${s}" style="flex:${count(s) || 0}"></i>`).join('')}</div><div class="h1-flow-grid">${flow.map(([s, label]) => `<div><span>${label}</span><b>${count(s)}</b></div>`).join('')}</div></article>
 <article class="h1-card h1-hex"><div><h5>CO₂e және өңдеу</h5><div class="h1-pct">${kg ? num(diverted / kg * 100, 1) : '0'}%</div><small>өңдеуге бағытталды</small><div class="h1-hex-k"><span><i class="g"></i>${num(diverted, 1)} кг</span><span><i class="r"></i>${num(kg - diverted, 1)} кг</span><span>${num(sum(ok, 'co2') / 1000, 2)} т CO₂e</span></div></div>${hexes(kg ? diverted / kg : 0)}</article>
</div></section>`;
  }

  /* Clicks and Enter/Space on buildings, zone pills and attention rows call onSelect(id); after the caller
     re-renders, focus returns to the same building or pill so keyboard users keep their place. */
  function bind(root, onSelect) {
    if (!root) return;
    const pick = (el, viaKey) => {
      const id = el?.dataset.org ?? el?.dataset.orgPill;
      if (id === undefined || id === '') return;
      const sel = el.dataset.org !== undefined ? `[data-org="${id}"]` : `[data-org-pill="${id}"]`;
      onSelect(id);
      if (viaKey) document.querySelector(`.h1-room ${sel}`)?.focus();
    };
    root.addEventListener('click', e => pick(e.target.closest('[data-org],[data-org-pill]'), e.detail === 0));
    root.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const el = e.target.closest('[data-org]'); if (el) { e.preventDefault(); pick(el, true); } } });
  }

  // RU strings for the control room; keys the main dictionary already has keep their existing wording.
  const RU = {
    'Басқару орталығы': 'Центр управления', 'Асханалар': 'Столовые', 'Бүкіл кампус': 'Весь кампус', 'Асхана деректері': 'Данные столовой', 'Кампус деректері': 'Данные кампуса',
    'Ұйым': 'Организация', 'Есептер': 'Отчёты', 'Қабылданды': 'Принято', 'Соңғы есеп': 'Последний отчёт', 'Күйі': 'Состояние', 'Есеп жіберілді': 'Отчёт отправлен',
    'Тексерушіде қабылданды': 'Принят проверяющим', 'Бөлек жинау': 'Раздельный сбор', 'Ауытқу': 'Отклонение', 'Есеп кешікті': 'Отчёт просрочен', 'Ғимаратты басыңыз': 'Нажмите на здание',
    'Көрсеткіштер': 'Показатели', 'Масса, кг': 'Масса, кг', 'кг / 100 порция': 'кг / 100 порций', 'Өңдеуге': 'На переработку', 'Назар аударыңыз': 'Обратите внимание', 'Ескерту жоқ': 'Предупреждений нет',
    'Тіркелген қалдық': 'Учтённые отходы', 'кг · қабылданған': 'кг · принято', 'Тексеру аяқталды': 'Проверка завершена', 'Есептер ағыны': 'Поток отчётов', 'Жіберілді': 'Отправлено',
    'Тексеруде': 'На проверке', 'Қайтарылды': 'Возвращено', 'CO₂e және өңдеу': 'CO₂e и переработка', 'өңдеуге бағытталды': 'направлено на переработку', 'Қалдық жоғары': 'Много отходов', 'Таңдалды': 'Выбрано',
    'Кампус картасы': 'Карта кампуса', 'АТУ бас корпусы · 13 қабат': 'Главный корпус АТУ · 13 этажей', 'Төле би көшесі': 'ул. Толе би', 'Байтұрсынұлы көшесі': 'ул. Байтурсынулы',
  };
  const i18n = window.QaldyqI18n;
  if (i18n?.extend) i18n.extend(Object.fromEntries(Object.entries(RU).filter(([k]) => !i18n.text || i18n.text(k, 'ru') === k)), [[/^(\d+) тексеруді күтуде$/, '$1 ждут проверки']]);

  window.QaldyqCampus = { flags, analyse, svg, controlRoom, bind };
})();

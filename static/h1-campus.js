/* Qaldyq · H1 control room: campus flags, isometric campus SVG and the dashboard hero markup.
   Pure functions on plain data; app.js passes in state. Exposed as window.QaldyqCampus. */
(() => {
  const VALID = new Set(['submitted', 'in_review', 'accepted']);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n, d = 0) => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(n) || 0);
  const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const short = name => String(name || '').replace(/\s*\(.*?\)\s*/g, ' ').trim().replace(/\s+/g, ' ').slice(0, 24);

  /* Per organisation: alert (a report over 3x that org's median, at least 3 reports), late (active org with
     no submitted/accepted report for last month after the 5th), ok (has an accepted report), idle. */
  function analyse(orgs, reports, today) {
    const prev = new Date(today.getFullYear(), today.getMonth() - 1, 1), key = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    const out = new Map();
    for (const org of orgs) {
      const own = reports.filter(r => r.org_id === org.id), sent = own.filter(r => r.status !== 'draft' && r.status !== 'returned');
      let status = 'idle', peak = null;
      if (sent.length >= 3) {
        const mid = median(sent.map(r => Number(r.kg) || 0));
        peak = sent.reduce((a, r) => (Number(r.kg) > Number(a?.kg ?? -1) ? r : a), null);
        if (mid > 0 && Number(peak.kg) > 3 * mid) status = 'alert'; else peak = null;
      }
      if (status === 'idle' && own.length && today.getDate() > 5 && !own.some(r => VALID.has(r.status) && String(r.report_date).startsWith(key))) status = 'late';
      if (status === 'idle' && own.some(r => r.status === 'accepted')) status = 'ok';
      out.set(org.id, { status, peak });
    }
    return out;
  }
  const flags = (orgs, reports, today) => new Map([...analyse(orgs, reports, today)].map(([id, a]) => [id, a.status]));

  /* ---------- isometric drawing ---------- */
  const S = 19, CX = 340;
  let CY = 150; // set per drawing so the tallest back building and its pin stay inside the viewBox
  const iso = (x, y, z) => [CX + (x - y) * 0.866 * S, CY + (x + y) * 0.5 * S - z * S];
  const pts = list => list.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  const FACES = { idle: ['#e9ebec', '#c3c7ca', '#9ba0a4'], ok: ['#f4f5f6', '#cdd1d4', '#a5aaae'], late: ['#f4f5f6', '#cdd1d4', '#a5aaae'], alert: ['#ff8a80', '#ff4b3e', '#c9302a'], plate: ['#3e4347', '#2c3033', '#212427'] };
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
  const tree = (x, y) => { const [cx, cy] = iso(x, y, 0); return `<g class="deco"><rect x="${(cx - 1).toFixed(1)}" y="${(cy - 9).toFixed(1)}" width="2" height="9" fill="#6b7277"/><circle cx="${cx.toFixed(1)}" cy="${(cy - 13).toFixed(1)}" r="5.5" fill="#cfd3d6" stroke="#0b0c0d" stroke-width=".6"/></g>`; };
  const HEIGHTS = [2.6, 4.2, 1.6, 2.2, 3.0, 1.5, 2.4, 1.9, 3.4];

  function svg(orgs, flagMap, selectedId) {
    const cols = 3, rows = Math.max(1, Math.ceil(orgs.length / cols)), pitch = 5, w = 3.4;
    const x0 = -((cols - 1) * pitch) / 2 - w / 2, y0 = -((rows - 1) * pitch) / 2 - w / 2 - 1;
    const top = Math.min(...orgs.map((_, i) => ((x0 + (i % cols) * pitch) + (y0 + Math.floor(i / cols) * pitch)) * 0.5 * S - HEIGHTS[i % HEIGHTS.length] * S), 0);
    CY = 72 - top; // 72px of headroom for the warning pins
    const bottom = Math.round(CY + ((x0 + (cols - 1) * pitch + w + 1.4) + (y0 + (rows - 1) * pitch + w + 1.4)) * 0.5 * S + 16);
    let s =box(x0 - 1.4, y0 - 1.4, (cols - 1) * pitch + w + 2.8, (rows - 1) * pitch + w + 2.8, 0.35, 'plate', -0.35);
    const spots = orgs.map((org, i) => ({ org, i, x: x0 + (i % cols) * pitch, y: y0 + Math.floor(i / cols) * pitch })).sort((a, b) => a.x + a.y - (b.x + b.y));
    s += tree(x0 - 0.8, y0 + rows * pitch - 1.2) + tree(x0 + cols * pitch - 1.4, y0 - 0.8);
    const pins = [];
    for (const { org, i, x, y } of spots) {
      const status = flagMap.get(org.id) || 'idle', h = HEIGHTS[i % HEIGHTS.length], sel = String(org.id) === String(selectedId);
      const [tx, ty] = iso(x + w / 2, y + w / 2, h);
      s += `<g data-org="${org.id}" data-slot="${i}" class="bld is-${status}${sel ? ' is-selected' : ''}" tabindex="0" role="button" aria-label="${esc(org.name)}" style="--d:${(i * 0.06).toFixed(2)}s">`;
      s += box(x, y, w, w, h, status) + windows(x, y + w, w, h);
      if (status === 'late') s += `<polygon points="${pts([iso(x, y, h), iso(x + w, y, h), iso(x + w, y + w, h), iso(x, y + w, h)])}" fill="none" stroke="#f0a73a" stroke-width="2.2"/>`;
      s += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="4.5" fill="#fff" stroke="#0b0c0d" stroke-width="1.4"/><circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="1.8" fill="${status === 'ok' ? '#34d27b' : '#0b0c0d'}"/></g>`;
      // Pins only for outliers and the chosen building: late ones keep their amber outline and the list on the right.
      if (status === 'alert' || sel) pins.push({ tx, ty, status, name: short(org.name) });
    }
    for (const p of pins) {
      const label = { alert: 'Қалдық жоғары', late: 'Есеп кешікті', ok: 'Қабылданды' }[p.status] || 'Таңдалды', width = Math.max(p.name.length, label.length) * 5.6 + 18, lx = Math.min(Math.max(p.tx - 20, 4), 676 - width), ly = p.ty - 54;
      s += `<g class="pin is-${p.status}"><line x1="${p.tx.toFixed(1)}" y1="${(p.ty - 6).toFixed(1)}" x2="${p.tx.toFixed(1)}" y2="${(ly + 30).toFixed(1)}" stroke="#8a9196" stroke-width="1"/><rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${width.toFixed(1)}" height="30" rx="6" fill="#1b1e21" stroke="${p.status === 'alert' ? '#ff4b3e' : '#f0a73a'}"/><text x="${(lx + 9).toFixed(1)}" y="${(ly + 12).toFixed(1)}" class="pin-k">${label}</text><text x="${(lx + 9).toFixed(1)}" y="${(ly + 24).toFixed(1)}" class="pin-n">${esc(p.name)}</text></g>`;
    }
    return `<svg class="h1-campus" viewBox="0 0 680 ${bottom}" role="group" aria-label="Кампус картасы">${s}</svg>`;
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
    let s = '', cells = [];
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

  function controlRoom({ orgs, reports, accepted, selected, today, canSelect }) {
    const info = analyse(orgs, reports, today), map = new Map([...info].map(([id, a]) => [id, a.status]));
    const sel = orgs.find(o => String(o.id) === String(selected)), scope = r => !sel || r.org_id === sel.id;
    const mine = reports.filter(scope), ok = accepted.filter(scope);
    const kg = sum(ok, 'kg'), diverted = sum(ok, 'diverted_kg'), portions = ok.filter(r => r.portions > 0), per100 = portions.length ? sum(portions, 'kg') / sum(portions, 'portions') * 100 : null;
    const count = s => mine.filter(r => r.status === s).length, waiting = count('submitted') + count('in_review'), sent = mine.filter(r => r.status !== 'draft').length;
    const last = mine.map(r => r.report_date).sort().pop();
    const alerts = orgs.filter(o => ['alert', 'late'].includes(map.get(o.id)));
    const pill = (id, label, status) => canSelect ? `<button type="button" class="h1-zone${String(selected) === String(id) ? ' on' : ''}" data-org-pill="${id}">${status === 'alert' || status === 'late' ? `<b class="is-${status}">▲</b> ` : ''}${label}</button>` : `<span class="h1-zone${String(selected) === String(id) ? ' on' : ''}">${label}</span>`;
    const flow = [['submitted', 'Жіберілді'], ['in_review', 'Тексеруде'], ['accepted', 'Қабылданды'], ['returned', 'Қайтарылды']];
    return `<section class="h1-room" aria-label="Басқару орталығы">
<div class="h1-zones" role="group" aria-label="Асханалар">${pill(0, 'Бүкіл кампус', '')}${orgs.map(o => pill(o.id, esc(short(o.name)), map.get(o.id))).join('')}</div>
<div class="h1-stage">
 <aside class="h1-side"><h4>${sel ? 'Асхана деректері' : 'Кампус деректері'}</h4><div class="h1-box">${kv('Ұйым', sel ? esc(short(sel.name)) : `${orgs.length}`)}${kv('Есептер', `${mine.length}`)}${kv('Қабылданды', `${count('accepted')}`)}${kv('Соңғы есеп', last ? esc(last) : '—')}</div>
  <h4>Күйі</h4>${toggle('Есеп жіберілді', sent > 0)}${toggle('Тексерушіде қабылданды', count('accepted') > 0)}${toggle('Бөлек жинау', diverted > 0)}</aside>
 <div class="h1-scene">${svg(orgs, map, selected)}<div class="h1-legend"><span class="is-alert">Ауытқу</span><span class="is-late">Есеп кешікті</span><span class="is-ok">Қабылданды</span>${canSelect ? '<span class="hint">Ғимаратты басыңыз</span>' : ''}</div></div>
 <aside class="h1-side"><h4>Көрсеткіштер</h4><div class="h1-box">${track('Масса, кг', num(kg, 1), Math.min(1, kg / Math.max(1, sum(accepted, 'kg'))))}${track('кг / 100 порция', per100 === null ? '—' : num(per100, 2), per100 === null ? 0 : Math.min(1, per100 / 20))}<div class="h1-out"><span>Өңдеуге</span><b>${kg ? num(diverted / kg * 100, 1) : '0'}%</b></div></div>
  <h4>Назар аударыңыз</h4><div class="h1-box h1-list">${alerts.length ? alerts.slice(0, 4).map(o => { const a = info.get(o.id); return `<button type="button" data-org-pill="${canSelect ? o.id : ''}" class="is-${a.status}"><span>${esc(short(o.name))}</span><small>${a.status === 'alert' ? `${num(a.peak.kg, 1)} кг · ${esc(a.peak.report_date)}` : 'Есеп кешікті'}</small></button>`; }).join('') : '<p class="h1-calm">Ескерту жоқ</p>'}</div></aside>
</div>
<div class="h1-cards">
 <article class="h1-card h1-gauge"><h5>Тіркелген қалдық</h5>${dots(sent ? count('accepted') / sent : 0)}<div class="h1-big">${num(kg, 1)}<small>кг · қабылданған</small></div><div class="h1-foot"><span>Тексеру аяқталды</span><b>${sent ? Math.round(count('accepted') / sent * 100) : 0}%</b></div></article>
 <article class="h1-card h1-flow"><h5>Есептер ағыны</h5><span class="h1-load">${waiting} тексеруді күтуде</span><div class="h1-bar">${flow.map(([s]) => `<i class="s-${s}" style="flex:${count(s) || 0}"></i>`).join('')}</div><div class="h1-flow-grid">${flow.map(([s, label]) => `<div><span>${label}</span><b>${count(s)}</b></div>`).join('')}</div></article>
 <article class="h1-card h1-hex"><div><h5>CO₂e және өңдеу</h5><div class="h1-pct">${kg ? num(diverted / kg * 100, 1) : '0'}%</div><small>өңдеуге бағытталды</small><div class="h1-hex-k"><span><i class="g"></i>${num(diverted, 1)} кг</span><span><i class="r"></i>${num(kg - diverted, 1)} кг</span><span>${num(sum(ok, 'co2') / 1000, 2)} т CO₂e</span></div></div>${hexes(kg ? diverted / kg : 0)}</article>
</div></section>`;
  }

  /* Clicks and Enter on buildings, zone pills and attention rows call onSelect(id). */
  function bind(root, onSelect) {
    if (!root) return;
    const pick = el => { const id = el?.dataset.org ?? el?.dataset.orgPill; if (id !== undefined && id !== '') onSelect(id); };
    root.addEventListener('click', e => pick(e.target.closest('[data-org],[data-org-pill]')));
    root.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const el = e.target.closest('[data-org]'); if (el) { e.preventDefault(); pick(el); } } });
  }

  window.QaldyqI18n?.extend?.({
    'Басқару орталығы': 'Центр управления', 'Асханалар': 'Столовые', 'Бүкіл кампус': 'Весь кампус', 'Асхана деректері': 'Данные столовой', 'Кампус деректері': 'Данные кампуса',
    'Ұйым': 'Организация', 'Есептер': 'Отчёты', 'Қабылданды': 'Принято', 'Соңғы есеп': 'Последний отчёт', 'Күйі': 'Состояние', 'Есеп жіберілді': 'Отчёт отправлен',
    'Тексерушіде қабылданды': 'Принят проверяющим', 'Бөлек жинау': 'Раздельный сбор', 'Ауытқу': 'Отклонение', 'Есеп кешікті': 'Отчёт просрочен', 'Ғимаратты басыңыз': 'Нажмите на здание',
    'Көрсеткіштер': 'Показатели', 'Масса, кг': 'Масса, кг', 'кг / 100 порция': 'кг / 100 порций', 'Өңдеуге': 'На переработку', 'Назар аударыңыз': 'Обратите внимание', 'Ескерту жоқ': 'Предупреждений нет',
    'Тіркелген қалдық': 'Учтённые отходы', 'кг · қабылданған': 'кг · принято', 'Тексеру аяқталды': 'Проверка завершена', 'Есептер ағыны': 'Поток отчётов', 'Жіберілді': 'Отправлено',
    'Тексеруде': 'На проверке', 'Қайтарылды': 'Возвращено', 'CO₂e және өңдеу': 'CO₂e и переработка', 'өңдеуге бағытталды': 'направлено на переработку', 'Қалдық жоғары': 'Много отходов', 'Таңдалды': 'Выбрано', 'Кампус картасы': 'Карта кампуса',
  }, [[/^(\d+) тексеруді күтуде$/, '$1 ждут проверки']]);

  window.QaldyqCampus = { flags, analyse, svg, controlRoom, bind, short };
})();

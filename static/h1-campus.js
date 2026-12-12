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
  const FACES = { idle: ['#e9ebec', '#c3c7ca', '#9ba0a4'], ok: ['#f4f5f6', '#cdd1d4', '#a5aaae'], late: ['#f4f5f6', '#cdd1d4', '#a5aaae'], alert: ['#ff8a80', '#ff4b3e', '#c9302a'], plate: ['#3e4347', '#2c3033', '#212427'],  };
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
  const tree = (x, y) => { const [cx, cy] = iso(x, y, 0); grow(cx - 6, cy - 20); grow(cx + 6, cy); return `<g class="deco"><rect x="${(cx - 1).toFixed(1)}" y="${(cy - 9).toFixed(1)}" width="2" height="9" fill="#6b7277"/><circle cx="${cx.toFixed(1)}" cy="${(cy - 13).toFixed(1)}" r="5.5" fill="#cfd3d6" stroke="#0b0c0d" stroke-width=".6"/></g>`; };
  // Text lying on the ground along the x axis (angle 30°) or the y axis (−30°, reading left to right).
  const street = (x, y, text, axis) => { const [cx, cy] = iso(x, y, 0); grow(cx - 70, cy - 20); grow(cx + 70, cy + 20); return `<text class="street" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${axis === 'x' ? 30 : -30})" text-anchor="middle">${text}</text>`; };
  const HEIGHTS = [2.6, 4.2, 1.6, 2.2, 3.0, 1.5, 2.4, 1.9, 3.4];

  /* The ATU main building (Tole bi 100), drawn from a photo of it: a long white 11-storey slab with a blue
     window grid on a two-storey peach podium (13 storeys in all), blue ornament bands under the roof and above
     the podium, the university name and emblem on the roof with a mast, an entrance with the АТУ sign, and a
     lower peach wing with a light-blue cornice to the right. Kept in its real colours as the campus landmark;
     it is not an organisation and cannot be selected. */
  const ATU = { white: ['#f6f7f8', '#e6e9eb', '#c2c7ca'], peach: ['#f3c3a3', '#e8a27c', '#c4825d'], cornice: ['#c9ced1', '#8fcbeb', '#6aa9c9'], roof: ['#d9dde0', '#b9bec1', '#9aa0a4'] };
  function face(x0, x1, y, z0, z1, fill, cls) { return `<polygon class="${cls}" points="${pts([iso(x0, y, z0), iso(x1, y, z0), iso(x1, y, z1), iso(x0, y, z1)])}" fill="${fill}"/>`; }
  function sideFace(x, y0, y1, z0, z1, fill, cls) { return `<polygon class="${cls}" points="${pts([iso(x, y0, z0), iso(x, y1, z0), iso(x, y1, z1), iso(x, y0, z1)])}" fill="${fill}"/>`; }
  function tinted(x, y, w, d, h, c, z = 0, cls = '') {
    return `<polygon class="${cls}" points="${pts([iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)])}" fill="${c[1]}"/>` +
      `<polygon class="${cls}" points="${pts([iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)])}" fill="${c[2]}"/>` +
      `<polygon class="${cls}" points="${pts([iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)])}" fill="${c[0]}"/>`;
  }
  function atuMain(x, y) {
    const fh = 0.42, podium = 2, floors = 11, z0 = podium * fh, top = z0 + floors * fh;
    const L = 9.2, D = 2.6, front = y + D; // slab length along the street-facing side, depth, front plane
    let s = `<g class="atu-main" data-landmark="atu-main" data-floors="${podium + floors}"><title>Алматы технологиялық университеті · Төле би, 100 · 13 қабат</title>`;
    // Lower wing on the right (peach, light-blue cornice), drawn first because it sits further back.
    s += tinted(x + L - 0.2, y - 1.2, 3.6, 3.4, 4 * fh, ATU.peach, 0, 'atu-wing');
    s += tinted(x + L - 0.2, y - 1.2, 3.6, 3.4, 0.28, ATU.cornice, 4 * fh, 'atu-wing');
    for (let i = 0.35; i < 3.3; i += 0.55) for (let f = 0; f < 4; f++) s += face(x + L - 0.2 + i, x + L - 0.2 + i + 0.3, y - 1.2 + 3.4, f * fh + 0.12, f * fh + 0.32, '#5d7f93', 'atu-wing');
    // Podium: two peach storeys, slightly deeper than the slab, with the entrance and the АТУ sign.
    s += tinted(x - 0.3, y - 0.4, L + 0.6, D + 1.4, z0, ATU.peach, 0, 'atu-podium');
    const pf = y - 0.4 + D + 1.4;
    for (let i = 0.2; i < L + 0.2; i += 0.6) s += face(x - 0.3 + i, x - 0.3 + i + 0.34, pf, 0.12, z0 - 0.14, '#6f8796', 'atu-podium');
    const ex = x + L / 2 - 0.9;
    s += face(ex, ex + 1.8, pf + 0.01, 0, z0 - 0.08, '#2d3e4a', 'atu-entrance') + face(ex + 0.3, ex + 1.5, pf + 0.02, z0 - 0.06, z0 + 0.2, '#1f5fae', 'atu-entrance');
    const [ax, ay] = iso(ex + 0.55, pf + 0.02, z0 - 0.02);
    s += `<text class="atu-entrance-sign" transform="matrix(0.866 0.5 0 1 ${ax.toFixed(1)} ${ay.toFixed(1)})">АТУ</text>`;
    // Ornament band between podium and slab.
    s += tinted(x - 0.05, y - 0.05, L + 0.1, D + 0.1, 0.22, [ '#2a5fa8', '#1f4f93', '#173f78'], z0, 'atu-ornament');
    s += `<polyline class="atu-ornament" points="${pts([...Array(24)].map((_, i) => iso(x + i * L / 23, front + 0.06, z0 + (i % 2 ? 0.17 : 0.05))))}" fill="none" stroke="#e9f2ff" stroke-width=".8"/>`;
    // White slab with the blue window grid on the long side and a few columns on the end.
    s += tinted(x, y, L, D, floors * fh, ATU.white, z0 + 0.22, 'atu-slab');
    for (let f = 0; f < floors - 1; f++) {
      const a = z0 + 0.22 + f * fh + 0.1, b = a + fh * 0.58;
      for (let c = 0; c < 22; c++) { const cx = x + 0.22 + c * (L - 0.44) / 22; s += face(cx, cx + 0.3, front, a, b, c % 2 ? '#2f7fd0' : '#3b8ee0', 'atu-window'); }
      for (let c = 0; c < 5; c++) { const cy = y + 0.25 + c * 0.45; s += sideFace(x + L, cy, cy + 0.26, a, b, '#2466a8', 'atu-window'); }
    }
    // Ornament band under the roof.
    s += face(x, x + L, front + 0.01, top + 0.22 - 0.5, top + 0.22 - 0.2, '#1f4f93', 'atu-ornament');
    s += `<polyline class="atu-ornament" points="${pts([...Array(30)].map((_, i) => iso(x + i * L / 29, front + 0.02, top + 0.22 - (i % 2 ? 0.27 : 0.43))))}" fill="none" stroke="#e9f2ff" stroke-width=".7"/>`;
    // Roof: sign boards with the university name, the emblem between them and the mast.
    const rz = top + 0.22, sy = y + 0.5;
    s += tinted(x + 0.4, sy, 3.9, 0.12, 0.42, ATU.roof, rz, 'atu-roof-sign') + tinted(x + 4.9, sy, 3.9, 0.12, 0.42, ATU.roof, rz, 'atu-roof-sign');
    const [t1x, t1y] = iso(x + 0.55, sy + 0.12, rz + 0.12), [t2x, t2y] = iso(x + 5.05, sy + 0.12, rz + 0.12);
    s += `<text class="atu-roof-text" transform="matrix(0.866 0.5 0 1 ${t1x.toFixed(1)} ${t1y.toFixed(1)})">АЛМАТЫ ТЕХНОЛОГИЯЛЫҚ УНИВЕРСИТЕТІ</text>`;
    s += `<text class="atu-roof-text" transform="matrix(0.866 0.5 0 1 ${t2x.toFixed(1)} ${t2y.toFixed(1)})">АЛМАТИНСКИЙ ТЕХНОЛОГИЧЕСКИЙ УНИВЕРСИТЕТ</text>`;
    const [ex2, ey2] = iso(x + 4.6, sy + 0.12, rz + 0.25);
    s += `<circle class="atu-roof-sign" cx="${ex2.toFixed(1)}" cy="${ey2.toFixed(1)}" r="4.2" fill="#1f4f93" stroke="#e9f2ff" stroke-width=".8"/>`;
    const [mx, my] = iso(x + 4.6, y + 1.6, rz), mtop = my - 2.3 * S;
    grow(mx, mtop);
    s += `<line class="atu-mast" x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${mtop.toFixed(1)}" stroke="#c2c7ca" stroke-width="1.4"/><line x1="${(mx - 4).toFixed(1)}" y1="${(mtop + 12).toFixed(1)}" x2="${(mx + 4).toFixed(1)}" y2="${(mtop + 12).toFixed(1)}" stroke="#c2c7ca" stroke-width="1"/><line x1="${(mx - 3).toFixed(1)}" y1="${(mtop + 22).toFixed(1)}" x2="${(mx + 3).toFixed(1)}" y2="${(mtop + 22).toFixed(1)}" stroke="#c2c7ca" stroke-width="1"/>`;
    return s + '</g>';
  }

  /* ATU building 2, drawn from the team's photos: a long nine-storey slab clad in silver metal panels with a
     regular grid of small windows on a red-brick ground floor, a taller eleven-storey block at its far end with
     the blue АТУ letters, the blue ALMATY TECHNOLOGICAL UNIVERSITY lettering along the roof and a grey canopy
     over the entrance. Its long side faces the street on the right of the view. */
  const SILVER = ['#dfe3e6', '#c9ced2', '#b3b9be'], BRICK = ['#c27a62', '#a85a43', '#8a4634'];
  function atuSecond(x, y) {
    const fh = 0.42, base = fh, w = 2.4, len = 9.6, floors = 8, top = base + floors * fh;
    let s = `<g class="atu-2" data-landmark="atu-2" data-floors="${floors + 1}"><title>АТУ 2-корпус · Алматы технологиялық университеті</title>`;
    // Taller block at the far (back) end: 1 brick storey + 10 panelled storeys, АТУ letters on the roof.
    const tx = x - 0.4, ty = y - 3.0, tw = 3.2, td = 3.2, ttop = base + 10 * fh;
    s += tinted(tx, ty, tw, td, base, BRICK, 0, 'atu2-brick') + tinted(tx, ty, tw, td, 10 * fh, SILVER, base, 'atu2-tower');
    for (let f = 0; f < 10; f++) {
      const a = base + f * fh + 0.12, b = a + 0.2;
      for (let c = 0; c < 4; c++) { const cy = ty + 0.35 + c * 0.72; s += sideFace(tx + tw, cy, cy + 0.3, a, b, '#56626d', 'atu2-window'); }
      for (let c = 0; c < 4; c++) { const cx = tx + 0.35 + c * 0.72; s += face(cx, cx + 0.3, ty + td, a, b, '#4a5560', 'atu2-window'); }
    }
    const [lx, ly] = iso(tx + tw, ty + td - 0.4, ttop + 0.12);
    s += `<text class="atu2-letters" transform="matrix(0.866 -0.5 0 1 ${lx.toFixed(1)} ${ly.toFixed(1)})">АТУ</text>`;
    // Long slab towards the viewer.
    s += tinted(x, y, w, len, base, BRICK, 0, 'atu2-brick') + tinted(x, y, w, len, floors * fh, SILVER, base, 'atu2-slab');
    for (let f = 0; f < floors; f++) {
      const a = base + f * fh + 0.12, b = a + 0.2;
      for (let c = 0; c < 16; c++) { const cy = y + 0.25 + c * (len - 0.5) / 16; s += sideFace(x + w, cy, cy + 0.3, a, b, '#56626d', 'atu2-window'); }
      for (let c = 0; c < 3; c++) { const cx = x + 0.35 + c * 0.7; s += face(cx, cx + 0.3, y + len, a, b, '#4a5560', 'atu2-window'); }
    }
    for (let c = 0; c < 12; c++) { const cy = y + 0.4 + c * (len - 0.8) / 12; s += sideFace(x + w, cy, cy + 0.42, 0.1, base - 0.1, '#5b3a30', 'atu2-window'); }
    // Roof lettering along the long side (reads left to right towards the back).
    const [rx, ry] = iso(x + w, y + len - 0.4, top + 0.1);
    s += `<text class="atu2-roof" transform="matrix(0.866 -0.5 0 1 ${rx.toFixed(1)} ${ry.toFixed(1)})">ALMATY TECHNOLOGICAL UNIVERSITY</text>`;
    // Grey canopy over the entrance where the slab meets the tall block, with the flag pole.
    s += tinted(x + w - 0.1, y - 0.9, 1.0, 1.6, 0.16, ['#eef0f1', '#c9ced2', '#9ea4a9'], base, 'atu2-canopy');
    const [fx, fy] = iso(x + w + 0.7, y - 0.2, base + 0.16);
    grow(fx, fy - 30);
    s += `<line x1="${fx.toFixed(1)}" y1="${fy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${(fy - 30).toFixed(1)}" stroke="#c2c7ca" stroke-width="1"/><polygon points="${pts([[fx, fy - 30], [fx + 9, fy - 27], [fx, fy - 24]])}" fill="#00afca"/>`;
    return s + '</g>';
  }

  function svg(orgs, flagMap, selectedId, { interactive = true, peaks = new Map() } = {}) {
    B = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const cols = 3, rows = Math.max(1, Math.ceil(orgs.length / cols)), pitch = 5, w = 3.4, rowStart = 7;
    const width = (cols - 1) * pitch + w, depth = rowStart + (rows - 1) * pitch + w;
    let s = box(-6.4, -4.4, width + 8.0, depth + 6.0, 0.35, 'plate', -0.35);
    s += street(width / 2, depth + 2.4, 'Төле би көшесі', 'x') + street(width + 2.4, depth / 2 + 1, 'Байтұрсынұлы көшесі', 'y');
    s += tree(-0.9, rowStart - 1.6) + tree(width + 0.6, -0.9) + tree(width + 0.6, rowStart - 1.6);
    s += atuSecond(-5.6, -0.6) + atuMain(0.3, -1.0);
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
 <div class="h1-scene">${svg(orgs, map, selected, { interactive: canSelect, peaks })}<div class="h1-legend"><span class="is-atu">АТУ бас корпусы · 13 қабат</span><span class="is-atu2">АТУ 2-корпус</span><span class="is-alert">Ауытқу</span><span class="is-late">Есеп кешікті</span><span class="is-ok">Қабылданды</span>${canSelect ? '<span class="hint">Ғимаратты басыңыз</span>' : ''}</div></div>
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
    'Кампус картасы': 'Карта кампуса', 'АТУ бас корпусы · 13 қабат': 'Главный корпус АТУ · 13 этажей', 'Төле би көшесі': 'ул. Толе би', 'Байтұрсынұлы көшесі': 'ул. Байтурсынулы', 'АТУ 2-корпус': 'АТУ, 2-й корпус',
  };
  const i18n = window.QaldyqI18n;
  if (i18n?.extend) i18n.extend(Object.fromEntries(Object.entries(RU).filter(([k]) => !i18n.text || i18n.text(k, 'ru') === k)), [[/^(\d+) тексеруді күтуде$/, '$1 ждут проверки']]);

  window.QaldyqCampus = { flags, analyse, svg, controlRoom, bind };
})();

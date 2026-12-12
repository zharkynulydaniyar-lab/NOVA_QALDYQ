const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');

function load() {
  const scope = { window: {}, console };
  vm.createContext(scope);
  vm.runInContext(fs.readFileSync('static/h1-campus.js', 'utf8'), scope);
  return scope.window.QaldyqCampus;
}
const orgs = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `Org ${i + 1}` }));
const report = (org_id, report_date, kg, status = 'accepted') => ({ org_id, report_date, kg, status });
const TODAY = new Date('2026-12-12T12:00:00');

test('flags marks an org with a 3x outlier as alert', () => {
  const C = load();
  const rows = [report(1, '2026-11-02', 10), report(1, '2026-11-09', 12), report(1, '2026-11-16', 11), report(1, '2026-11-23', 40), report(2, '2026-11-03', 5)];
  const f = C.flags(orgs(2), rows, TODAY);
  assert.equal(f.get(1), 'alert');
  assert.notEqual(f.get(2), 'alert');
});

test('flags marks an org without last-month report as late after the 5th', () => {
  const C = load();
  const rows = [report(1, '2026-11-10', 8, 'submitted'), report(2, '2026-10-10', 8)];
  const f = C.flags(orgs(2), rows, TODAY);
  assert.equal(f.get(2), 'late');
  assert.notEqual(f.get(1), 'late');
  assert.notEqual(C.flags(orgs(2), rows, new Date('2026-12-03T12:00:00')).get(2), 'late'); // deadline is the 5th
});

test('a draft does not count as the monthly report', () => {
  const C = load();
  assert.equal(C.flags(orgs(1), [report(1, '2026-11-10', 8, 'draft')], TODAY).get(1), 'late');
});

test('flags with empty reports returns idle for all', () => {
  const C = load();
  const f = C.flags(orgs(3), [], TODAY);
  assert.deepEqual([...f.values()], ['idle', 'idle', 'idle']);
});

test('svg renders one [data-org] per org and red only for alert', () => {
  const C = load();
  const flags = new Map([[1, 'alert'], [2, 'ok'], [3, 'late']]);
  const svg = C.svg(orgs(3), flags, 0);
  assert.equal((svg.match(/data-org="/g) || []).length, 3);
  const red = [...svg.matchAll(/<g[^>]*data-org="(\d+)"[^>]*class="([^"]*)"/g)].filter(m => m[2].includes('is-alert')).map(m => m[1]);
  assert.deepEqual(red, ['1']);
});

test('svg with 8 orgs gives 8 distinct positions', () => {
  const C = load();
  const svg = C.svg(orgs(8), new Map(), 0);
  const spots = [...svg.matchAll(/data-org="\d+"[^>]*data-slot="(\d+)"/g)].map(m => m[1]);
  assert.equal(spots.length, 8);
  assert.equal(new Set(spots).size, 8);
});

test('the ATU main building (13 storeys) stands on the campus and is not an organisation', () => {
  const C = load();
  const svg = C.svg(orgs(5), new Map(), 0);
  assert.match(svg, /data-landmark="atu-main"[^>]*data-floors="13"/);
  // As in the photo: blue window grid on the white slab, peach podium and wing, ornament bands, roof sign.
  for (const part of ['atu-window', 'atu-podium', 'atu-wing', 'atu-ornament', 'atu-roof-sign', 'atu-entrance']) assert.ok(svg.includes(part), part);
  assert.ok((svg.match(/class="atu-window"/g) || []).length >= 150, 'window grid');
  // Building 2, from the team's photos: silver-panel slab with a small-window grid on a brick base, the taller
  // block with the АТУ letters, the ALMATY TECHNOLOGICAL UNIVERSITY roof lettering and the grey entrance canopy.
  assert.match(svg, /data-landmark="atu-2"/);
  for (const part of ['atu2-brick', 'atu2-tower', 'atu2-canopy']) assert.ok(svg.includes(part), part);
  assert.ok((svg.match(/class="atu2-window"/g) || []).length >= 100, 'building 2 windows');
  assert.ok(svg.includes('ALMATY TECHNOLOGICAL UNIVERSITY') && svg.includes('>АТУ<'), 'roof lettering');
  assert.equal((svg.match(/data-org="/g) || []).length, 5);
});

test('the viewBox grows with the number of organisations so nothing spills out', () => {
  const C = load();
  for (const n of [1, 5, 13, 18]) {
    const svg = C.svg(orgs(n), new Map(), 0);
    const [vx, vy, vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const xs = [...svg.matchAll(/points="([^"]+)"/g)].flatMap(m => m[1].split(' ').map(p => Number(p.split(',')[0])));
    const ys = [...svg.matchAll(/points="([^"]+)"/g)].flatMap(m => m[1].split(' ').map(p => Number(p.split(',')[1])));
    assert.ok(Math.min(...xs) >= vx && Math.max(...xs) <= vx + vw, `x fits for ${n}`);
    assert.ok(Math.min(...ys) >= vy && Math.max(...ys) <= vy + vh, `y fits for ${n}`);
  }
});

test('read-only campus (operator) has no focusable buttons', () => {
  const C = load();
  const svg = C.svg(orgs(3), new Map(), 1, { interactive: false });
  assert.ok(!svg.includes('tabindex'));
  assert.ok(!svg.includes('role="button"'));
  assert.ok(C.svg(orgs(3), new Map(), 1).includes('tabindex="0"'));
});

test('late is only judged when the loaded range covers the whole previous month', () => {
  const C = load();
  const rows = [report(1, '2026-12-03', 8)];
  assert.equal(C.flags(orgs(1), rows, TODAY, { start: '2026-12-01', end: '2026-12-12' }).get(1), 'ok');
  assert.equal(C.flags(orgs(1), rows, TODAY, { start: '2026-10-01', end: '2026-12-12' }).get(1), 'late');
});

test('building pins carry the full name as a tooltip, not a truncated label', () => {
  const C = load();
  const svg = C.svg([{ id: 1, name: '1, 2-корпус асхана кешені (ЖК «Искандер»)' }], new Map([[1, 'alert']]), 0);
  assert.match(svg, /<title>1, 2-корпус асхана кешені \(ЖК «Искандер»\)<\/title>/);
  assert.ok(!svg.includes('кешен<'));
});

test('extend never overrides translations that already exist', () => {
  const added = [];
  const scope = { console, window: { QaldyqI18n: { text: (k, lang) => (k === 'Қабылданды' ? 'Принят' : k), extend: (d) => added.push(d) } } };
  vm.createContext(scope);
  vm.runInContext(fs.readFileSync('static/h1-campus.js', 'utf8'), scope);
  assert.ok(added.length);
  assert.equal(added[0]['Қабылданды'], undefined);
  assert.equal(added[0]['Бүкіл кампус'], 'Весь кампус');
});

test('names are escaped in the markup', () => {
  const C = load();
  const html = C.controlRoom({ orgs: [{ id: 1, name: '<b>x</b>' }], reports: [], accepted: [], selected: '0', today: TODAY, canSelect: true });
  assert.ok(!html.includes('<b>x</b>'));
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;'));
});

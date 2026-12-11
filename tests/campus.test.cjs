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

test('names are escaped in the markup', () => {
  const C = load();
  const html = C.controlRoom({ orgs: [{ id: 1, name: '<b>x</b>' }], reports: [], accepted: [], selected: '0', today: TODAY, canSelect: true });
  assert.ok(!html.includes('<b>x</b>'));
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;'));
});

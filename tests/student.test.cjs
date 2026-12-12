const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');

// Loads static/student/student.js without starting it, with a minimal DOM and a controllable fetch.
function setup(fetchImpl) {
  const el = () => ({ hidden: false, textContent: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {} } });
  const nodes = {}, saved = {};
  const scope = {
    window: {}, console, setTimeout, clearTimeout,
    document: { documentElement: {}, querySelector: s => (nodes[s] ||= el()), querySelectorAll: () => [] },
    navigator: { onLine: true },
    localStorage: { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; }, removeItem: k => { delete saved[k]; } },
    matchMedia: () => ({ matches: true }),
    fetch: fetchImpl,
  };
  vm.createContext(scope);
  vm.runInContext(fs.readFileSync('static/student/student.js', 'utf8').replace(/\nstart\(\);\s*$/, ''), scope);
  vm.runInContext("state.tab = 'orders'; state.date = '2026-12-14';", scope); // a tab that does not re-render the menu
  return { run: code => vm.runInContext(code, scope), scope };
}
const menu = (remaining = 9) => ({ id: 1, org_id: 1, accepting: true, slots: [], items: [{ id: 11, dish_id: 5, name: 'Палау', price_tiyn: 90000, remaining }] });

test('a dish cannot be added beyond the portions left or the per-dish limit', () => {
  const s = setup(async () => ({ ok: true, json: async () => ({}) }));
  s.scope.fixture = menu(2);
  s.run('state.menus = [fixture]; setQty(11, 4)');
  assert.equal(s.run("state.cart['2026-12-14'][11]"), 2);
  s.scope.fixture = menu(40);
  s.run('state.menus = [fixture]; setQty(11, 9)');
  assert.equal(s.run("state.cart['2026-12-14'][11]"), 5);
  s.run('setQty(11, 0)');
  assert.equal(s.run("state.cart['2026-12-14'][11]"), undefined);
});

test('a failed menu load keeps the saved cart instead of emptying it', async () => {
  const s = setup(async () => ({ ok: false, status: 500, json: async () => ({ error: 'server error' }) }));
  s.run("state.cart['2026-12-14'] = { 11: 2 }");
  await s.run('loadMenu()');
  assert.equal(s.run("state.cart['2026-12-14'][11]"), 2);
});

test('an older menu answer does not overwrite the menu of a newer date', async () => {
  const answers = [];
  const s = setup(path => new Promise(resolve => answers.push({ path, resolve })));
  const first = s.run('loadMenu()');
  s.run("state.date = '2026-12-15'");
  const second = s.run('loadMenu()');
  const reply = menus => ({ ok: true, json: async () => ({ menus, generated_at: '2026-12-14T09:00' }) });
  answers[1].resolve(reply([{ ...menu(), id: 2 }]));
  await second;
  answers[0].resolve(reply([{ ...menu(), id: 1 }]));
  await first;
  assert.match(answers[0].path, /date=2026-12-14/);
  assert.equal(s.run('state.menus[0].id'), 2);
});

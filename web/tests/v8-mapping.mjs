// V8 mapping editor rules: no double bind without the checkbox,
// allowed + marked with it, red-X delete, persistence incl. deletions.
import assert from 'node:assert';

const store = new Map();
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v))
};
const {
  assignBind, deleteBind, duplicateActions, unboundEssentials,
  loadSettings, DEFAULT_TOUCH_MAP, DEFAULT_PAD_MAP, DEFAULT_KEY_MAP,
  DEFAULT_ALLOW_MULTI
} = await import('../src/controls.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// Without checkbox: second input for same action is prevented, old stays.
{
  const map = { A: 'jump', B: 'run' };
  const r = assignBind(map, 'X', 'jump', false);
  ok(!r.ok && r.conflictInput === 'A', 'double bind prevented');
  ok(r.map.X === undefined && r.map.A === 'jump', 'old bind unchanged');
  ok(map.X === undefined, 'input map not mutated');
}
// With checkbox: allowed.
{
  const r = assignBind({ A: 'jump' }, 'X', 'jump', true);
  ok(r.ok && r.map.A === 'jump' && r.map.X === 'jump', 'multi allowed with checkbox');
}
// V8.2 multibind: with the checkbox on, a second action on the same
// input is APPENDED (A = [jump, run]), never overwriting the first.
// Without the checkbox the old rules apply (duplicate blocked, and a
// fresh assign replaces the input's previous actions).
{
  const r = assignBind({ A: 'jump', B: 'run' }, 'A', 'run', true);
  ok(r.ok && JSON.stringify(r.map.A) === '["jump","run"]' && r.map.B === 'run',
    'second move stacks onto same input instead of deleting the first');
  const r2 = assignBind({ A: 'jump', B: 'run' }, 'A', 'run', false);
  ok(!r2.ok, 'duplicate is prevented without checkbox');
  const r3 = assignBind({ A: ['jump', 'run'] }, 'A', 'item', false);
  ok(r3.ok && r3.map.A === 'item', 'without checkbox assign replaces input actions');
}
// Duplicate marking respects checkbox.
{
  ok(duplicateActions({ A: 'jump', X: 'jump' }, {}).has('jump'), 'duplicate marked');
  ok(!duplicateActions({ A: 'jump', X: 'jump' }, { jump: true }).has('jump'),
    'allowed duplicate not marked as conflict');
  ok(duplicateActions(DEFAULT_TOUCH_MAP, DEFAULT_ALLOW_MULTI.touch).size === 0,
    'default touch duplicates are pre-allowed');
  ok(duplicateActions(DEFAULT_PAD_MAP, DEFAULT_ALLOW_MULTI.pad).size === 0,
    'default pad duplicates are pre-allowed');
}
// Delete via X: action unbound everywhere, shown as null.
{
  const r = deleteBind({ A: 'jump', X: 'jump', B: 'run' }, 'jump');
  ok(r.A === null && r.X === null && r.B === 'run', 'bind deleted');
  ok(unboundEssentials([r, {}, {}]).includes('jump'), 'essential warning data');
  ok(!unboundEssentials([r, { KeyW: 'jump' }, {}]).includes('jump'),
    'no warning if bound elsewhere');
}
// Persistence: deletions + checkboxes survive reload, old key migrates.
{
  const settings = loadSettings();
  settings.touchMap = deleteBind(settings.touchMap, 'jump');
  settings.keyMap = { ...DEFAULT_KEY_MAP, KeyW: null, Space: 'jump' };
  settings.allowMulti.touch.jump = true;
  settings.allowMulti.key.jump = true;
  store.set('sprite-n-run-v8-settings', JSON.stringify(settings));
  const reloaded = loadSettings();
  ok(reloaded.touchMap.A === null, 'deleted touch bind stays deleted');
  ok(reloaded.keyMap.KeyW === null && reloaded.keyMap.Space === 'jump',
    'keyboard rebind + deletion persisted');
  ok(reloaded.allowMulti.touch.jump === true && reloaded.allowMulti.key.jump === true,
    'checkboxes persisted');
  store.clear();
  store.set('star-battle-v4-settings', JSON.stringify({
    touchMap: { A: 'run' }, padMap: {}, touchVisibility: 'on'
  }));
  const migrated = loadSettings();
  ok(migrated.touchMap.A === 'run' && migrated.keyMap.KeyW === 'jump',
    'old settings migrate, key map defaults fill in');
}

console.log(`V8 MAPPING OK (${n} assertions)`);

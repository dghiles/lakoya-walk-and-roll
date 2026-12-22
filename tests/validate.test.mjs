import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
const v = (p) => JSON.parse(JSON.stringify(ctx.validateRsvp(p)));

test('valid RSVP is trimmed and typed', () => {
  assert.deepEqual(v({ name: ' Ann ', headcount: '3' }), { ok: true, row: ["'Ann", 3, '', false] });
});

test('contest checkbox maps to true', () => {
  assert.equal(v({ name: 'Ann', headcount: '1', contest: 'yes' }).row[3], true);
});

test('head count outside 1 to 20 or not whole is rejected', () => {
  for (const headcount of ['0', '21', '2.5', 'two', '', '-1', '1e1', undefined]) {
    assert.equal(v({ name: 'Ann', headcount }).field, 'headcount', `headcount ${headcount}`);
  }
  assert.equal(v({ name: 'Ann', headcount: '20' }).ok, true);
});

test('blank or long names are rejected', () => {
  assert.equal(v({ name: '   ', headcount: '1' }).field, 'name');
  assert.equal(v({ headcount: '1' }).field, 'name');
  assert.equal(v({ name: 'a'.repeat(101), headcount: '1' }).field, 'name');
  assert.equal(v({ name: 'a'.repeat(100), headcount: '1' }).ok, true);
});

test('long contact is rejected', () => {
  assert.equal(v({ name: 'Ann', headcount: '1', contact: 'x'.repeat(201) }).field, 'contact');
});

test('values that start like a formula are stored as text', () => {
  const r = v({ name: '=1+1', headcount: '1', contact: '+1 555 0100' });
  assert.equal(r.row[0], "'=1+1");
  assert.equal(r.row[2], "'+1 555 0100");
  assert.equal(v({ name: '@x', headcount: '1' }).row[0], "'@x");
  assert.equal(v({ name: '-x', headcount: '1' }).row[0], "'-x");
});

test('names and contacts the sheet would reformat are stored as typed', () => {
  // appendRow parses strings: 07700900123 loses its zero, TRUE becomes a checkbox, 12/26 a date.
  for (const s of ['07700900123', 'TRUE', '12/26', '1e5', '2395550100']) {
    assert.equal(v({ name: s, headcount: '1', contact: s }).row[0], "'" + s);
    assert.equal(v({ name: 'Ann', headcount: '1', contact: s }).row[2], "'" + s);
  }
});

test('every rejection says what to fix', () => {
  const r = v({ name: '', headcount: '1' });
  assert.equal(r.ok, false);
  assert.match(r.error, /name/i);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  readIniValue,
  updateIni,
  writeFileAtomic,
  withConfigLock,
  withYamlLock,
} from './iniFile.mjs';

test('updateIni replaces an existing key and leaves other lines', () => {
  const out = updateIni('[DISPLAY]\nrotation_sec=3\n', 'DISPLAY', { rotation_sec: '5' });
  assert.equal(out, '[DISPLAY]\nrotation_sec=5\n');
});

test('updateIni appends a missing key inside its section', () => {
  const src = '[PRODUCT]\nname=dg5W\ngpu_count=4\n\n[DISPLAY]\nleak=on\n';
  const out = updateIni(src, 'PRODUCT', { npu_count: '16' });
  assert.equal(out, '[PRODUCT]\nname=dg5W\ngpu_count=4\nnpu_count=16\n\n[DISPLAY]\nleak=on\n');
});

test('updateIni stores $ patterns literally', () => {
  const out = updateIni('[PRODUCT]\nname=x\n', 'PRODUCT', { name: 'a$&b' });
  assert.equal(readIniValue(out, 'name'), 'a$&b');
  assert.equal(out, '[PRODUCT]\nname=a$&b\n');
});

test('updateIni rejects CR/LF in values', () => {
  const src = '[DISPLAY]\norientation=h\nname=dg5W\n';
  assert.throws(() => updateIni(src, 'DISPLAY', { orientation: 'vertical\nname=dg5R' }));
  assert.throws(() => updateIni(src, 'DISPLAY', { orientation: 'a\rb' }));
});

test('updateIni key match is exact (coolant vs coolant_detail)', () => {
  const src = '[DISPLAY]\ncoolant=on\ncoolant_detail=on\ncoolant_flow=on\n';
  const out = updateIni(src, 'DISPLAY', { coolant: 'off' });
  assert.equal(out, '[DISPLAY]\ncoolant=off\ncoolant_detail=on\ncoolant_flow=on\n');
});

test('updateIni only touches the named section and throws if missing', () => {
  const src = '[A]\nk=1\n[B]\nk=2\n';
  assert.equal(updateIni(src, 'B', { k: '9' }), '[A]\nk=1\n[B]\nk=9\n');
  assert.throws(() => updateIni(src, 'C', { k: '1' }));
});

test('updateIni preserves CRLF and missing trailing newline', () => {
  assert.equal(updateIni('[A]\r\nk=1\r\n', 'A', { k: '2', n: '3' }), '[A]\r\nk=2\r\nn=3\r\n');
  assert.equal(updateIni('[A]\nk=1', 'A', { n: '3' }), '[A]\nk=1\nn=3');
});

test('readIniValue returns first match trimmed, or null', () => {
  const t = '[A]\nname = dg5W \nname=other\n';
  assert.equal(readIniValue(t, 'name'), 'dg5W');
  assert.equal(readIniValue(t, 'nope'), null);
});

test('writeFileAtomic writes content and leaves no temp file', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ini-'));
  const p = path.join(dir, 'config.ini');
  fs.writeFileSync(p, 'old', { mode: 0o640 });
  await writeFileAtomic(p, 'new content');
  assert.equal(fs.readFileSync(p, 'utf8'), 'new content');
  assert.deepEqual(fs.readdirSync(dir), ['config.ini']);
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(p).mode & 0o777, 0o640);
  }
  fs.rmSync(dir, { recursive: true });
});

test('withConfigLock serializes and survives rejection', async () => {
  const order = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const a = withConfigLock(async () => { await sleep(30); order.push('a'); });
  const b = withConfigLock(async () => { order.push('b'); });
  await Promise.all([a, b]);
  assert.deepEqual(order, ['a', 'b']);

  await assert.rejects(withConfigLock(async () => { throw new Error('boom'); }), /boom/);
  assert.equal(await withConfigLock(async () => 42), 42);
});

test('updateIni matches an indented key line instead of appending a duplicate', () => {
  const out = updateIni('[DISPLAY]\n  psu = on\nleak=on\n', 'DISPLAY', { psu: 'off' });
  assert.equal(out, '[DISPLAY]\npsu=off\nleak=on\n');
});

test('withYamlLock serializes read-modify-write and is independent of the ini lock', async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let value = 0;
  const rmw = (add) => withYamlLock(async () => {
    const v = value;
    await sleep(20);
    value = v + add;
  });
  await Promise.all([rmw(1), rmw(10), rmw(100)]);
  assert.equal(value, 111);
  // a held yaml lock must not block the ini lock
  let release;
  const held = withYamlLock(() => new Promise((r) => { release = r; }));
  await withConfigLock(async () => {});
  release();
  await held;
});

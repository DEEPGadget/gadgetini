import test from 'node:test';
import assert from 'node:assert/strict';
import { isIPv4, toPrefix, buildNmcliArgs, splitNmcliLine } from './ipv4.mjs';

test('isIPv4', () => {
  assert.equal(isIPv4('192.168.1.5'), true);
  assert.equal(isIPv4('0.0.0.0'), true);
  for (const bad of ['256.1.1.1', '1.2.3', '01.2.3.4', '1.2.3.4.5', '', ' 1.2.3.4', '1.1.1.1" ; touch /tmp/x', '1.2.3.4\n', null, 5]) {
    assert.equal(isIPv4(bad), false, String(bad));
  }
});

test('toPrefix', () => {
  assert.equal(toPrefix('255.255.255.0'), 24);
  assert.equal(toPrefix('24'), 24);
  assert.equal(toPrefix(24), 24);
  assert.equal(toPrefix('255.255.255.255'), 32);
  assert.equal(toPrefix('255.0.255.0'), null);
  assert.equal(toPrefix('33'), null);
  assert.equal(toPrefix(33), null);
  assert.equal(toPrefix('0'), null);
  assert.equal(toPrefix('24abc'), null);
  assert.equal(toPrefix('7.5'), null);
  assert.equal(toPrefix(7.5), null);
  assert.equal(toPrefix(''), null);
  assert.equal(toPrefix(true), null);
});

const good = { mode: 'static', ip: '192.168.1.50', netmask: '255.255.255.0', gateway: '192.168.1.1', dns1: '8.8.8.8', dns2: '' };

test('buildNmcliArgs static', () => {
  const conn = 'Wired connection 1';
  const r = buildNmcliArgs(conn, good);
  assert.deepEqual(r.modify, ['connection', 'modify', 'id', conn, 'ipv4.method', 'manual',
    'ipv4.addresses', '192.168.1.50/24', 'ipv4.gateway', '192.168.1.1', 'ipv4.dns', '8.8.8.8']);
  assert.deepEqual(r.up, ['connection', 'up', 'id', conn]);
  const r2 = buildNmcliArgs(conn, { ...good, dns2: '1.1.1.1' });
  assert.equal(r2.modify.at(-1), '8.8.8.8,1.1.1.1');
  const r3 = buildNmcliArgs(conn, { ...good, dns1: '', dns2: '' });
  assert.deepEqual(r3.modify.slice(-2), ['ipv4.dns', '']);
  assert.equal(buildNmcliArgs(conn, { ...good, netmask: 24 }).modify.includes('192.168.1.50/24'), true);
});

test('buildNmcliArgs dhcp', () => {
  const r = buildNmcliArgs('c', { mode: 'dhcp', ip: '', netmask: '', gateway: '', dns1: '', dns2: '' });
  assert.deepEqual(r.modify, ['connection', 'modify', 'id', 'c', 'ipv4.method', 'auto']);
  assert.deepEqual(r.up, ['connection', 'up', 'id', 'c']);
});

test('buildNmcliArgs errors', () => {
  const c = 'c';
  assert.ok(buildNmcliArgs(c, { mode: 'foo' }).error);
  assert.ok(buildNmcliArgs(c, {}).error);
  assert.ok(buildNmcliArgs(c, null).error);
  assert.ok(buildNmcliArgs(c, { ...good, gateway: '' }).error);
  assert.ok(buildNmcliArgs(c, { ...good, ip: '1.1.1.1" ; touch /tmp/pwned ; "' }).error);
  assert.ok(buildNmcliArgs(c, { ...good, netmask: '255.0.255.0' }).error);
  assert.ok(buildNmcliArgs(c, { ...good, dns1: '', dns2: '8.8.4.4' }).error);
  assert.ok(buildNmcliArgs(c, { ...good, dns1: 'x' }).error);
  assert.ok(buildNmcliArgs(c, { ...good, dns2: '1.1.1.1; reboot' }).error);
  assert.ok(buildNmcliArgs(c, { ...good, ip: 5 }).error);
});

test('splitNmcliLine', () => {
  assert.deepEqual(splitNmcliLine('Wired connection 1:eth0:activated'), ['Wired connection 1', 'eth0', 'activated']);
  assert.deepEqual(splitNmcliLine('a\\:b:eth0:activated'), ['a:b', 'eth0', 'activated']);
  assert.deepEqual(splitNmcliLine('a\\\\:eth0:x'), ['a\\', 'eth0', 'x']);
  assert.deepEqual(splitNmcliLine('a::x'), ['a', '', 'x']);
});

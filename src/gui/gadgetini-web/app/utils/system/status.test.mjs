import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSystemctlShow, parseIpJson, PARTS } from './status.mjs';

// Real output captured on the gadgetini test unit.
const SYSTEMCTL = "Id=data_crawler.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Wed 2026-12-23 14:04:17 KST\n\nId=sensor_exporter.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Wed 2026-12-23 14:04:17 KST\n\nId=display_pannel.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Wed 2026-12-23 13:46:48 KST\n\nId=gadgetini_ui.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Wed 2026-12-23 14:17:16 KST\n\nId=redis-server.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Mon 2026-12-21 08:17:08 KST\n\nId=prometheus.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Mon 2026-12-21 08:17:07 KST\n\nId=grafana-server.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Mon 2026-12-21 08:17:16 KST\n\nId=nginx.service\nActiveState=active\nSubState=running\nActiveEnterTimestamp=Mon 2026-12-21 08:17:17 KST\n\nId=usb-gadget-up.service\nActiveState=failed\nSubState=failed\nActiveEnterTimestamp=\n";

// Real `ip -j addr show` output (lo, eth0, usb0, wlan0 entries; docker bridges omitted).
const IP_JSON = "[{\"ifindex\":1,\"ifname\":\"lo\",\"flags\":[\"LOOPBACK\",\"UP\",\"LOWER_UP\"],\"mtu\":65536,\"qdisc\":\"noqueue\",\"operstate\":\"UNKNOWN\",\"group\":\"default\",\"txqlen\":1000,\"link_type\":\"loopback\",\"address\":\"00:00:00:00:00:00\",\"broadcast\":\"00:00:00:00:00:00\",\"addr_info\":[{\"family\":\"inet\",\"local\":\"127.0.0.1\",\"prefixlen\":8,\"scope\":\"host\",\"label\":\"lo\",\"valid_life_time\":4294967295,\"preferred_life_time\":4294967295},{\"family\":\"inet6\",\"local\":\"::1\",\"prefixlen\":128,\"scope\":\"host\",\"noprefixroute\":true,\"valid_life_time\":4294967295,\"preferred_life_time\":4294967295}]},{\"ifindex\":2,\"ifname\":\"eth0\",\"flags\":[\"NO-CARRIER\",\"BROADCAST\",\"MULTICAST\",\"UP\"],\"mtu\":1500,\"qdisc\":\"mq\",\"operstate\":\"DOWN\",\"group\":\"default\",\"txqlen\":1000,\"link_type\":\"ether\",\"address\":\"88:a2:9e:63:93:2a\",\"broadcast\":\"ff:ff:ff:ff:ff:ff\",\"addr_info\":[]},{\"ifindex\":3,\"ifname\":\"usb0\",\"flags\":[\"NO-CARRIER\",\"BROADCAST\",\"MULTICAST\",\"UP\"],\"mtu\":1500,\"qdisc\":\"pfifo_fast\",\"operstate\":\"DOWN\",\"group\":\"default\",\"txqlen\":1000,\"link_type\":\"ether\",\"address\":\"fe:f1:1a:d3:6e:b6\",\"broadcast\":\"ff:ff:ff:ff:ff:ff\",\"addr_info\":[{\"family\":\"inet6\",\"local\":\"fd12:3456:789a:1::2\",\"prefixlen\":64,\"scope\":\"global\",\"tentative\":true,\"noprefixroute\":true,\"valid_life_time\":4294967295,\"preferred_life_time\":4294967295},{\"family\":\"inet6\",\"local\":\"fe80::ed6e:b506:8c87:2487\",\"prefixlen\":64,\"scope\":\"link\",\"tentative\":true,\"noprefixroute\":true,\"valid_life_time\":4294967295,\"preferred_life_time\":4294967295}]},{\"ifindex\":4,\"ifname\":\"wlan0\",\"flags\":[\"BROADCAST\",\"MULTICAST\",\"UP\",\"LOWER_UP\"],\"mtu\":1500,\"qdisc\":\"pfifo_fast\",\"operstate\":\"UP\",\"group\":\"default\",\"txqlen\":1000,\"link_type\":\"ether\",\"address\":\"88:a2:9e:63:93:2b\",\"broadcast\":\"ff:ff:ff:ff:ff:ff\",\"addr_info\":[{\"family\":\"inet\",\"local\":\"192.168.1.192\",\"prefixlen\":24,\"broadcast\":\"192.168.1.255\",\"scope\":\"global\",\"dynamic\":true,\"noprefixroute\":true,\"label\":\"wlan0\",\"valid_life_time\":6944,\"preferred_life_time\":6944},{\"family\":\"inet6\",\"local\":\"fe80::75ab:c75b:2b8b:c6d9\",\"prefixlen\":64,\"scope\":\"link\",\"noprefixroute\":true,\"valid_life_time\":4294967295,\"preferred_life_time\":4294967295}]}]";

test('PARTS', () => {
  assert.deepEqual(PARTS, ['usb', 'net', 'pcb', 'host', 'service']);
});

test('parseSystemctlShow parses all 9 services', () => {
  const r = parseSystemctlShow(SYSTEMCTL);
  assert.equal(Object.keys(r).length, 9);
  assert.deepEqual(r['usb-gadget-up'], { active: 'failed', sub: 'failed', since: null });
  assert.deepEqual(r.nginx, { active: 'active', sub: 'running', since: 'Mon 2026-12-21 08:17:17 KST' });
  assert.equal(r.data_crawler.active, 'active');
});

test('parseSystemctlShow tolerates CRLF and empty input', () => {
  assert.deepEqual(parseSystemctlShow(''), {});
  const r = parseSystemctlShow('Id=a.service\r\nActiveState=active\r\nSubState=running\r\nActiveEnterTimestamp=x\r\n');
  assert.deepEqual(r.a, { active: 'active', sub: 'running', since: 'x' });
});

test('parseIpJson usb0: present, no carrier, ipv6 only', () => {
  const r = parseIpJson(IP_JSON, 'usb0');
  assert.equal(r.present, true);
  assert.equal(r.up, false);
  assert.deepEqual(r.ipv4, []);
  assert.deepEqual(r.ipv6, ['fd12:3456:789a:1::2', 'fe80::ed6e:b506:8c87:2487']);
});

test('parseIpJson wlan0 up with ipv4; eth0 down without addresses', () => {
  const w = parseIpJson(IP_JSON, 'wlan0');
  assert.equal(w.up, true);
  assert.deepEqual(w.ipv4, ['192.168.1.192']);
  const e = parseIpJson(IP_JSON, 'eth0');
  assert.deepEqual(e, { present: true, up: false, ipv4: [], ipv6: [] });
});

test('parseIpJson treats operstate UNKNOWN with LOWER_UP as up, without LOWER_UP as down', () => {
  const mk = (flags) => JSON.stringify([{ ifname: 'usb0', flags, operstate: 'UNKNOWN', addr_info: [] }]);
  assert.equal(parseIpJson(mk(['BROADCAST', 'UP', 'LOWER_UP']), 'usb0').up, true);
  assert.equal(parseIpJson(mk(['BROADCAST', 'UP', 'NO-CARRIER']), 'usb0').up, false);
});

test('parseIpJson missing interface', () => {
  assert.deepEqual(parseIpJson(IP_JSON, 'nope0'), { present: false, up: false, ipv4: [], ipv6: [] });
});

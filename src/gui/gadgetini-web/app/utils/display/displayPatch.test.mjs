import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDisplayUpdates, restartNeeded, SERVER_MODELS } from './displayPatch.mjs';
import { restartServices, SERVICE_NAMES } from '../system/services.mjs';

// Baseline GET /api/display-config response (what the GUI posts back).
const GUI_FULL = {"orientation":"horizontal","display":true,"coolant":true,"coolant_detail":true,"coolant_flow":false,"chassis":true,"cpu":true,"gpu":true,"memory":true,"fan_rpm":false,"coolant_daily":true,"gpu_daily":true,"cpu_daily":true,"nvme":true,"psu":false,"leak":true,"rotationTime":3,"gpuCount":4,"npuCount":0,"cpuCount":1,"nvmeCount":2};

test('SERVER_MODELS is exact', () => {
  assert.deepEqual(SERVER_MODELS, ['dg5W', 'dg5R']);
});

test('GUI full payload yields every line the old POST wrote', () => {
  const r = buildDisplayUpdates(GUI_FULL);
  assert.deepEqual(r.product, { gpu_count: '4', npu_count: '0', cpu_count: '1', nvme_count: '2' });
  assert.deepEqual(r.display, {
    orientation: 'horizontal',
    display: 'on', coolant: 'on', coolant_detail: 'on', coolant_flow: 'off',
    chassis: 'on', cpu: 'on', gpu: 'on', memory: 'on', fan_rpm: 'off',
    coolant_daily: 'on', gpu_daily: 'on', cpu_daily: 'on', nvme: 'on',
    psu: 'off', leak: 'on', rotation_sec: '3',
  });
});

test('partial payload only contains what was sent', () => {
  assert.deepEqual(buildDisplayUpdates({ psu: false }), { product: {}, display: { psu: 'off' } });
});

test('unknown keys are ignored', () => {
  assert.deepEqual(buildDisplayUpdates({ psu: true, extra: 1 }), { product: {}, display: { psu: 'on' } });
});

test('invalid payloads give an error', () => {
  for (const body of [
    {}, null, [], 'x',
    { orientation: 'diagonal' }, { orientation: 'vertical\nname=dg5R' },
    { rotationTime: 0 }, { rotationTime: 301 }, { rotationTime: '5' }, { rotationTime: 2.5 },
    { gpuCount: 33 }, { gpuCount: -1 }, { gpuCount: 7.5 }, { gpuCount: '4' },
    { npuCount: true }, { cpuCount: NaN }, { nvmeCount: Infinity },
    { coolant: 'on' }, { psu: 1 },
  ]) {
    const r = buildDisplayUpdates(body);
    assert.equal(typeof r.error, 'string', JSON.stringify(body));
  }
});

test('boundary values are accepted', () => {
  const r = buildDisplayUpdates({ rotationTime: 300, gpuCount: 0, cpuCount: 32 });
  assert.deepEqual(r.display, { rotation_sec: '300' });
  assert.deepEqual(r.product, { gpu_count: '0', cpu_count: '32' });
});

const INI = '[PRODUCT]\nname=dg5W\ngpu_count=4\ncpu_count=1\nnvme_count=2\n\n[DISPLAY]\nleak=on\n';

test('restartNeeded', () => {
  assert.equal(restartNeeded(INI, { gpu_count: '4' }), false);
  assert.equal(restartNeeded(INI, { gpu_count: '8' }), true);
  assert.equal(restartNeeded(INI, { nvme_count: '9' }), false);
  assert.equal(restartNeeded(INI, { name: 'dg5R' }), true);
  assert.equal(restartNeeded(INI, { name: 'dg5W' }), false);
  assert.equal(restartNeeded(INI, { npu_count: '0' }), false); // missing key means 0
  assert.equal(restartNeeded(INI, { npu_count: '4' }), true);
  assert.equal(restartNeeded(INI, {}), false);
});

test('restartServices rejects unknown names', async () => {
  await assert.rejects(() => restartServices(['rm']));
  await assert.rejects(() => restartServices(['data_crawler', '-f']));
});

test('SERVICE_NAMES has the status services', () => {
  assert.ok(SERVICE_NAMES.includes('data_crawler'));
  assert.ok(SERVICE_NAMES.includes('sensor_exporter'));
  assert.equal(SERVICE_NAMES.length, 9);
});

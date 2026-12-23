import { readIniValue } from '../config/iniFile.mjs';

export const SERVER_MODELS = ['dg5W', 'dg5R'];

export const SCREEN_KEYS = [
  'display', 'coolant', 'coolant_detail', 'coolant_flow', 'chassis', 'cpu',
  'gpu', 'memory', 'fan_rpm', 'coolant_daily', 'gpu_daily', 'cpu_daily',
  'nvme', 'psu', 'leak',
];

export const COUNT_FIELDS = {
  gpuCount: 'gpu_count',
  npuCount: 'npu_count',
  cpuCount: 'cpu_count',
  nvmeCount: 'nvme_count',
};

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Validate a (possibly partial) display-config payload and turn it into
// config.ini updates. Only the sent keys are included; unknown keys are ignored.
export function buildDisplayUpdates(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }
  const product = {};
  const display = {};

  if (has(body, 'orientation')) {
    if (body.orientation !== 'vertical' && body.orientation !== 'horizontal') {
      return { error: 'orientation must be "vertical" or "horizontal"' };
    }
    display.orientation = body.orientation;
  }

  for (const key of SCREEN_KEYS) {
    if (!has(body, key)) continue;
    if (typeof body[key] !== 'boolean') return { error: `${key} must be true or false` };
    display[key] = body[key] ? 'on' : 'off';
  }

  if (has(body, 'rotationTime')) {
    const v = body.rotationTime;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 300) {
      return { error: 'rotationTime must be an integer from 1 to 300' };
    }
    display.rotation_sec = String(v);
  }

  for (const [field, iniKey] of Object.entries(COUNT_FIELDS)) {
    if (!has(body, field)) continue;
    const v = body[field];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 32) {
      return { error: `${field} must be an integer from 0 to 32` };
    }
    product[iniKey] = String(v);
  }

  if (Object.keys(product).length === 0 && Object.keys(display).length === 0) {
    return { error: 'No valid settings in request' };
  }
  return { product, display };
}

// True if name / gpu / npu / cpu count would actually change (nvme_count excluded).
// A missing npu_count line means 0.
export function restartNeeded(oldText, product) {
  for (const key of ['name', 'gpu_count', 'npu_count', 'cpu_count']) {
    if (!has(product, key)) continue;
    let current = readIniValue(oldText, key);
    if (current === null && key === 'npu_count') current = '0';
    if (current !== product[key]) return true;
  }
  return false;
}

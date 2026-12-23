// Pure input handling for the control routes (mode / pwm / fan-curve).
// No Next.js imports so it can be tested with node:test.

const DUTY_MAX = 1000;
const TUNABLES = ["min_temp", "max_temp", "min_duty", "max_duty"];

// 0..1000 integer. Accepts an integer number or a string of digits only.
export function parseDuty(v) {
  let n;
  if (typeof v === "number") n = v;
  else if (typeof v === "string" && /^\d+$/.test(v)) n = Number(v);
  else return null;
  return Number.isInteger(n) && n >= 0 && n <= DUTY_MAX ? n : null;
}

const isPlainObject = (o) => o !== null && typeof o === "object" && !Array.isArray(o);

// Builds the full pump[4] / fan[8] target arrays.
//  - { pump: [4], fan: [8] }        full replacement (current GUI format)
//  - { channels: { "1".."12": duty } } partial; 1-4 pump, 5-12 fan, rest from `current`
// A channel the update does not set and `current` lacks gives
// { error, code: "no_current" } (no invented duty).
export function buildPwmTargets(body, current) {
  if (!isPlainObject(body)) return { error: "body must be an object" };
  const hasArrays = body.pump !== undefined || body.fan !== undefined;
  const hasChannels = body.channels !== undefined;
  if (hasArrays && hasChannels) {
    return { error: "use either pump/fan arrays or channels, not both" };
  }

  if (hasChannels) {
    if (!isPlainObject(body.channels) || Object.keys(body.channels).length === 0) {
      return { error: "channels must be a non-empty object" };
    }
    const pump = Array.from({ length: 4 }, (_, i) => current?.pump?.[i] ?? null);
    const fan = Array.from({ length: 8 }, (_, i) => current?.fan?.[i] ?? null);
    for (const [ch, raw] of Object.entries(body.channels)) {
      if (!/^(?:[1-9]|1[0-2])$/.test(ch)) {
        return { error: `invalid channel: ${ch} (must be 1-12)` };
      }
      const duty = parseDuty(raw);
      if (duty === null) {
        return { error: `channel ${ch}: duty must be an integer 0-1000 (internal units)` };
      }
      const n = Number(ch);
      if (n <= 4) pump[n - 1] = duty;
      else fan[n - 5] = duty;
    }
    if (pump.includes(null) || fan.includes(null)) {
      return { error: "current duty unknown for channels not in this update", code: "no_current" };
    }
    return { pump, fan };
  }

  const { pump, fan } = body;
  if (!Array.isArray(pump) || !Array.isArray(fan)) {
    return { error: "pump and fan must be arrays (or use channels)" };
  }
  if (pump.length !== 4 || fan.length !== 8) {
    return { error: "pump must have 4 values, fan must have 8 values" };
  }
  const p = pump.map(parseDuty);
  const f = fan.map(parseDuty);
  if (p.includes(null) || f.includes(null)) {
    return { error: "PWM values must be integers 0-1000 (internal units)" };
  }
  return { pump: p, fan: f };
}

// Merges incoming curve sources into `current`, keyed by `key`. Only the four
// tunables that are present on the incoming item are taken (per-field update) for existing sources; order follows `current`. A key not in
// `current` is added only with allowNew and a string redis_key (Reset path).
export function mergeCurveSources(current, incoming, { allowNew = false } = {}) {
  if (!Array.isArray(incoming)) return { error: "sources must be an array" };
  const seen = new Set();
  for (const s of incoming) {
    if (!isPlainObject(s) || typeof s.key !== "string") {
      return { error: "each source must be an object with a string key" };
    }
    if (seen.has(s.key)) return { error: `duplicate source key: ${s.key}` };
    seen.add(s.key);
  }
  const curKeys = new Set(current.map((s) => s.key));
  const byKey = new Map(incoming.map((s) => [s.key, s]));

  const sources = current.map((cur) => {
    const inc = byKey.get(cur.key);
    if (!inc) return cur;
    const merged = { ...cur };
    for (const k of TUNABLES) if (inc[k] !== undefined) merged[k] = inc[k];
    return merged;
  });

  // Only touched sources are checked; stored values elsewhere are trusted.
  for (const s of sources) {
    if (!byKey.has(s.key) || !curKeys.has(s.key)) continue;
    if (!(s.min_temp < s.max_temp)) return { error: `${s.key}: min_temp must be < max_temp` };
    if (!(s.min_duty < s.max_duty)) return { error: `${s.key}: min_duty must be < max_duty` };
  }

  for (const inc of incoming) {
    if (curKeys.has(inc.key)) continue;
    if (!allowNew || typeof inc.redis_key !== "string") {
      return { error: `unknown source key: ${inc.key}` };
    }
    sources.push({ ...inc });
  }
  return { sources };
}

// Reset path: the result is exactly `incoming` (the defaults) in its order.
// A key already in `current` keeps its config-owned fields and takes the four
// tunables from incoming; a new key takes the incoming entry (needs redis_key).
// Sources in `current` that are not in `incoming` are dropped.
export function replaceCurveSources(current, incoming) {
  if (!Array.isArray(incoming)) return { error: "sources must be an array" };
  const byKey = new Map(current.map((s) => [s.key, s]));
  const seen = new Set();
  const sources = [];
  for (const inc of incoming) {
    if (!isPlainObject(inc) || typeof inc.key !== "string") {
      return { error: "each source must be an object with a string key" };
    }
    if (seen.has(inc.key)) return { error: `duplicate source key: ${inc.key}` };
    seen.add(inc.key);
    const existing = byKey.get(inc.key);
    if (existing) {
      const merged = { ...existing };
      for (const k of TUNABLES) merged[k] = inc[k];
      sources.push(merged);
    } else if (typeof inc.redis_key === "string") {
      sources.push({ ...inc });
    } else {
      return { error: `unknown source key: ${inc.key}` };
    }
  }
  return { sources };
}

// Duty unit conversion at the API boundary.
// Internal storage / control code use 0.1% units (0..1000); the Web UI API uses percent.

// Internal raw (0..1000) -> percent with one decimal. null for missing/non-finite.
export function rawToPct(raw) {
  if (raw === null || raw === undefined) return null;
  const n = Number(raw);
  if (typeof raw === "boolean" || !Number.isFinite(n)) return null;
  return Math.round(n) / 10;
}

// Percent input (integer 0..100) -> internal raw (x10), or null if invalid.
// JSON numbers must be integers; digit-only strings are accepted only if allowDigitString.
export function parsePctInput(v, { allowDigitString = false } = {}) {
  let n;
  if (typeof v === "number") {
    n = v;
  } else if (allowDigitString && typeof v === "string" && /^\d+$/.test(v)) {
    n = Number(v);
  } else {
    return null;
  }
  if (!Number.isInteger(n) || n < 0 || n > 100) return null;
  return n * 10;
}

function isPlainObject(o) {
  return o !== null && typeof o === "object" && !Array.isArray(o);
}

// Convert every duty in a PWM PUT body from percent to internal raw.
// Shape errors (mixing forms, bad channel keys, wrong lengths) are left to buildPwmTargets.
export function pwmBodyToRaw(body) {
  if (!isPlainObject(body)) return { error: "body must be an object" };
  const out = { ...body };
  const conv = (v) => parsePctInput(v, { allowDigitString: true });

  if (body.channels !== undefined && isPlainObject(body.channels)) {
    const ch = {};
    for (const [k, v] of Object.entries(body.channels)) {
      const raw = conv(v);
      if (raw === null) return { error: `duty for channel ${k} must be an integer 0-100` };
      ch[k] = raw;
    }
    out.channels = ch;
  }
  for (const key of ["pump", "fan"]) {
    if (Array.isArray(body[key])) {
      const arr = [];
      for (const v of body[key]) {
        const raw = conv(v);
        if (raw === null) return { error: `${key} duty must be an integer 0-100` };
        arr.push(raw);
      }
      out[key] = arr;
    }
  }
  return { body: out };
}

// Curve source (internal units) -> API shape: min_duty/max_duty in percent.
export function curveSourceToApi(src) {
  return { ...src, min_duty: rawToPct(src.min_duty), max_duty: rawToPct(src.max_duty) };
}

// Fan-curve PUT sources (percent) -> internal raw. Each item needs a string key and
// at least one of the four fields; only sent fields are returned. JSON numbers only.
export function curveInputToRaw(sources) {
  if (!Array.isArray(sources) || sources.length === 0) {
    return { error: "sources must be a non-empty array" };
  }
  const out = [];
  for (const s of sources) {
    if (!isPlainObject(s) || typeof s.key !== "string") {
      return { error: "each source must be an object with a string key" };
    }
    const item = { key: s.key };
    let count = 0;
    for (const k of ["min_temp", "max_temp"]) {
      if (s[k] === undefined) continue;
      if (typeof s[k] !== "number" || !Number.isInteger(s[k]) || s[k] < 0 || s[k] > 100) {
        return { error: `${s.key}.${k} must be an integer 0-100` };
      }
      item[k] = s[k];
      count++;
    }
    for (const k of ["min_duty", "max_duty"]) {
      if (s[k] === undefined) continue;
      const raw = parsePctInput(s[k]);
      if (raw === null) return { error: `${s.key}.${k} must be an integer 0-100 (%)` };
      item[k] = raw;
      count++;
    }
    if (count === 0) return { error: `${s.key}: at least one of min_temp, max_temp, min_duty, max_duty is required` };
    out.push(item);
  }
  return { sources: out };
}

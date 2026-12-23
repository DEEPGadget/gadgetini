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

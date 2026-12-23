import test from "node:test";
import assert from "node:assert/strict";
import { rawToPct, parsePctInput, pwmBodyToRaw, curveSourceToApi, curveInputToRaw } from "./dutyUnits.mjs";

test("rawToPct", () => {
  assert.equal(rawToPct(583), 58.3);
  assert.equal(rawToPct(80), 8);
  assert.equal(rawToPct(1000), 100);
  assert.equal(rawToPct(0), 0);
  assert.equal(rawToPct(null), null);
  assert.equal(rawToPct(undefined), null);
  assert.equal(rawToPct(NaN), null);
});

test("parsePctInput", () => {
  const s = { allowDigitString: true };
  const n = { allowDigitString: false };
  assert.equal(parsePctInput(60, n), 600);
  assert.equal(parsePctInput(60.0, n), 600);
  assert.equal(parsePctInput(0, n), 0);
  assert.equal(parsePctInput(100, n), 1000);
  assert.equal(parsePctInput("60", s), 600);
  assert.equal(parsePctInput("60", n), null);
  for (const bad of [60.5, "60.5", "6e1", true, -1, 101, "101", "-1", "", null, undefined, NaN, [], {}]) {
    assert.equal(parsePctInput(bad, s), null, String(bad));
  }
});

test("pwmBodyToRaw", () => {
  assert.deepEqual(pwmBodyToRaw({ channels: { "9": 55 } }), { body: { channels: { "9": 550 } } });
  assert.deepEqual(
    pwmBodyToRaw({ pump: [60, 60, 60, 60], fan: [8, 8, 8, 8, 8, 8, 8, 8] }),
    { body: { pump: [600, 600, 600, 600], fan: [80, 80, 80, 80, 80, 80, 80, 80] } }
  );
  assert.deepEqual(pwmBodyToRaw({ channels: { "9": "55" } }), { body: { channels: { "9": 550 } } });
  assert.ok(pwmBodyToRaw({ channels: { "9": 55.5 } }).error);
  assert.ok(pwmBodyToRaw({ channels: { "9": 101 } }).error);
  assert.ok(pwmBodyToRaw({ pump: [60, 60, 60, "x"], fan: [] }).error);
  assert.ok(pwmBodyToRaw(null).error);
  assert.ok(pwmBodyToRaw([1]).error);
  assert.ok(pwmBodyToRaw("a").error);
});

test("curveSourceToApi converts only duties", () => {
  const r = curveSourceToApi({ key: "a", min_temp: 27, max_temp: 65, min_duty: 85, max_duty: 1000 });
  assert.deepEqual(r, { key: "a", min_temp: 27, max_temp: 65, min_duty: 8.5, max_duty: 100 });
});

test("curveInputToRaw converts sent fields only", () => {
  assert.deepEqual(curveInputToRaw([{ key: "coolant", max_temp: 60 }]), { sources: [{ key: "coolant", max_temp: 60 }] });
  assert.deepEqual(curveInputToRaw([{ key: "coolant", min_duty: 8 }]), { sources: [{ key: "coolant", min_duty: 80 }] });
  assert.deepEqual(curveInputToRaw([{ key: "c", min_temp: 1, max_temp: 2, min_duty: 3, max_duty: 100, label: "x" }]),
    { sources: [{ key: "c", min_temp: 1, max_temp: 2, min_duty: 30, max_duty: 1000 }] });
  assert.deepEqual(curveInputToRaw([{ key: "c", max_temp: 60.0 }]), { sources: [{ key: "c", max_temp: 60 }] });
});

test("curveInputToRaw rejects bad input", () => {
  const bad = [
    [{ key: "c", max_temp: 60.5 }], [{ key: "c", min_duty: 8.5 }], [{ key: "c", min_temp: "27" }],
    [{ key: "c", max_temp: 101 }], [{ key: "c", min_temp: -1 }], [{ key: "c", max_duty: true }],
    [{ key: "c" }], [], "x", null, [null], [{ max_temp: 5 }], [{ key: 1, max_temp: 5 }],
  ];
  for (const b of bad) assert.ok(curveInputToRaw(b).error, JSON.stringify(b));
});

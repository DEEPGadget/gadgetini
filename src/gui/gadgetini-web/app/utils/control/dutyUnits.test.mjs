import test from "node:test";
import assert from "node:assert/strict";
import { rawToPct, parsePctInput, pwmBodyToRaw } from "./dutyUnits.mjs";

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

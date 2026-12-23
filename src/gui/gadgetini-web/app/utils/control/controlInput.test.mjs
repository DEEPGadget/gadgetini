import test from "node:test";
import assert from "node:assert/strict";
import { parseDuty, buildPwmTargets, mergeCurveSources, replaceCurveSources } from "./controlInput.mjs";

test("parseDuty accepts ints and digit strings", () => {
  assert.equal(parseDuty(600), 600);
  assert.equal(parseDuty("600"), 600);
  assert.equal(parseDuty(0), 0);
  assert.equal(parseDuty(1000), 1000);
});

test("parseDuty rejects bad values", () => {
  for (const v of ["50abc", "7.5", " 600", 1001, -1, true, null, undefined, 7.5, "", "-1", NaN, [600]]) {
    assert.equal(parseDuty(v), null, String(v));
  }
});

const cur = () => ({ pump: [1, 2, 3, 4], fan: [10, 20, 30, 40, 50, 60, 70, 80] });

test("buildPwmTargets partial channel", () => {
  const r = buildPwmTargets({ channels: { "9": 550 } }, cur());
  assert.deepEqual(r.pump, [1, 2, 3, 4]);
  assert.deepEqual(r.fan, [10, 20, 30, 40, 550, 60, 70, 80]);
});

test("buildPwmTargets pump channel and string duty", () => {
  const r = buildPwmTargets({ channels: { "1": "5", "12": 9 } }, cur());
  assert.deepEqual(r.pump, [5, 2, 3, 4]);
  assert.equal(r.fan[7], 9);
});

test("buildPwmTargets rejects bad channels and duties", () => {
  assert.ok(buildPwmTargets({ channels: { "13": 1 } }, cur()).error);
  assert.ok(buildPwmTargets({ channels: { "0": 1 } }, cur()).error);
  assert.ok(buildPwmTargets({ channels: { "01": 1 } }, cur()).error);
  assert.ok(buildPwmTargets({ channels: { "9": "50abc" } }, cur()).error);
  assert.ok(buildPwmTargets({ channels: {} }, cur()).error);
  assert.ok(buildPwmTargets({ channels: [1] }, cur()).error);
  assert.ok(buildPwmTargets({ channels: { "9": 1 }, pump: [], fan: [] }, cur()).error);
});

test("buildPwmTargets missing current for unset channel", () => {
  const c = { pump: [1, 2, 3, null], fan: cur().fan };
  const r = buildPwmTargets({ channels: { "9": 5 } }, c);
  assert.equal(r.code, "no_current");
  const ok = buildPwmTargets({ channels: { "4": 5 } }, c);
  assert.deepEqual(ok.pump, [1, 2, 3, 5]);
});

test("buildPwmTargets full arrays pass; need no current", () => {
  const body = { pump: [1, 2, 3, 4], fan: [1, 2, 3, 4, 5, 6, 7, 8] };
  const r = buildPwmTargets(body, { pump: [], fan: [] });
  assert.deepEqual(r, body);
  assert.ok(buildPwmTargets({ pump: [1, 2, 3], fan: body.fan }, cur()).error);
  assert.ok(buildPwmTargets({ pump: [1, 2, 3, "x"], fan: body.fan }, cur()).error);
  assert.ok(buildPwmTargets({}, cur()).error);
  assert.ok(buildPwmTargets(null, cur()).error);
});

const curves = () => [
  { key: "coolant", label: "Coolant", redis_key: "c", min_temp: 25, max_temp: 50, min_duty: 80, max_duty: 900 },
  { key: "chassis", label: "Chassis", redis_key: "h", min_temp: 25, max_temp: 50, min_duty: 80, max_duty: 900 },
  { key: "pcie_switch", label: "PCIe", redis_key: "p", min_temp: 70, max_temp: 95, min_duty: 80, max_duty: 900 },
];
const inc = (key, extra = {}) => ({ key, min_temp: 27, max_temp: 60, min_duty: 80, max_duty: 1000, ...extra });

test("mergeCurveSources partial keeps the others", () => {
  const r = mergeCurveSources(curves(), [inc("coolant")], { allowNew: false });
  assert.deepEqual(r.sources.map((s) => s.key), ["coolant", "chassis", "pcie_switch"]);
  assert.equal(r.sources[0].max_temp, 60);
  assert.equal(r.sources[0].label, "Coolant");
  assert.equal(r.sources[1].max_temp, 50);
});

test("mergeCurveSources ignores incoming redis_key/label for existing", () => {
  const r = mergeCurveSources(curves(), [inc("coolant", { redis_key: "evil", label: "x" })], { allowNew: false });
  assert.equal(r.sources[0].redis_key, "c");
  assert.equal(r.sources[0].label, "Coolant");
});

test("mergeCurveSources order follows current", () => {
  const r = mergeCurveSources(curves(), [inc("pcie_switch"), inc("coolant")], { allowNew: false });
  assert.deepEqual(r.sources.map((s) => s.key), ["coolant", "chassis", "pcie_switch"]);
});

test("mergeCurveSources duplicate key errors", () => {
  assert.ok(mergeCurveSources(curves(), [inc("coolant"), inc("coolant")], { allowNew: false }).error);
});

test("mergeCurveSources unknown key", () => {
  const evil = inc("evil", { redis_key: "x" });
  assert.ok(mergeCurveSources(curves(), [evil], { allowNew: false }).error);
  const r = mergeCurveSources(curves(), [evil], { allowNew: true });
  assert.deepEqual(r.sources.map((s) => s.key), ["coolant", "chassis", "pcie_switch", "evil"]);
  assert.ok(mergeCurveSources(curves(), [inc("evil")], { allowNew: true }).error);
});

test("mergeCurveSources with empty current and allowNew (old config)", () => {
  const r = mergeCurveSources([], [inc("coolant", { redis_key: "c" })], { allowNew: true });
  assert.equal(r.sources.length, 1);
});

test("mergeCurveSources rejects non-object / keyless items", () => {
  for (const bad of [null, 5, "x", [], {}, { key: 3 }]) {
    assert.ok(mergeCurveSources(curves(), [bad], { allowNew: false }).error, JSON.stringify(bad));
  }
});

test("replaceCurveSources yields exactly the defaults keys in defaults order", () => {
  const current = [
    { ...curves()[2], label: "MyPCIe", max_temp: 90 },
    { key: "extra", label: "Extra", redis_key: "e", min_temp: 1, max_temp: 2, min_duty: 1, max_duty: 2 },
    { ...curves()[0], label: "MyCoolant" },
  ];
  const defaults = [
    inc("coolant", { label: "Dflt", redis_key: "dc" }),
    inc("chassis", { label: "DfltCh", redis_key: "dh" }),
    inc("pcie_switch", { label: "DfltP", redis_key: "dp" }),
  ];
  const r = replaceCurveSources(current, defaults);
  assert.deepEqual(r.sources.map((s) => s.key), ["coolant", "chassis", "pcie_switch"]);
  assert.equal(r.sources[0].label, "MyCoolant");
  assert.equal(r.sources[0].redis_key, "c");
  assert.equal(r.sources[0].max_temp, 60);
  assert.equal(r.sources[1].label, "DfltCh");
  assert.equal(r.sources[2].label, "MyPCIe");
  assert.equal(r.sources[2].max_temp, 60);
});

test("replaceCurveSources errors", () => {
  assert.ok(replaceCurveSources(curves(), [inc("coolant"), inc("coolant")]).error);
  assert.ok(replaceCurveSources(curves(), [inc("nope")]).error);
  assert.ok(replaceCurveSources(curves(), [null]).error);
});

const cur2 = () => [
  { key: "coolant", label: "C", redis_key: "r1", min_temp: 27, max_temp: 65, min_duty: 80, max_duty: 1000 },
  { key: "chassis", label: "H", redis_key: "r2", min_temp: 25, max_temp: 50, min_duty: 85, max_duty: 1000 },
];

test("mergeCurveSources per-field update keeps other fields and sources", () => {
  const r = mergeCurveSources(cur2(), [{ key: "coolant", max_temp: 60 }]);
  assert.deepEqual(r.sources[0], { ...cur2()[0], max_temp: 60 });
  assert.deepEqual(r.sources[1], cur2()[1]);
});

test("mergeCurveSources rejects merged min>=max", () => {
  assert.ok(mergeCurveSources(cur2(), [{ key: "coolant", max_temp: 20 }]).error);
  assert.ok(mergeCurveSources(cur2(), [{ key: "coolant", max_temp: 27 }]).error);
  assert.ok(mergeCurveSources(cur2(), [{ key: "coolant", min_duty: 1000 }]).error);
  assert.ok(mergeCurveSources(cur2(), [{ key: "coolant", max_duty: 80 }]).error);
});

test("mergeCurveSources does not rewrite stored 85 when touching others", () => {
  const r = mergeCurveSources(cur2(), [{ key: "coolant", max_temp: 60 }, { key: "chassis", max_temp: 55 }]);
  assert.equal(r.sources[1].min_duty, 85);
  assert.ok(!r.error);
});

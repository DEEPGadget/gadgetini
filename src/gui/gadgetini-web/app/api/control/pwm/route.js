// GET /api/control/pwm
// Returns pump CH1~4 / fan CH5~12 in **physical channel order** (fixed length 4 / 8).
// Also returns fan RPM (`fan_rpm_*`) and estimated pump flow (`coolant_flow_lpm`).
//
// PWM duty Redis keys are PHYSICAL-channel indexed (pump CH1~4 -> pwm_duty_pump_0~3,
// fan CH5~12 -> pwm_duty_fan_0~7), written by PCBDriver.poll register readback — read
// directly, no remap. fan_rpm is ALSO physical (fan_rpm_0~7 = CH5~12), so RPM lines up
// with the per-channel duty; tach is measured per-channel, independent of PWM wiring.
//
// If comm_status is not 'ok' (PCB communication is down), do not show stale Redis
// values — return all null to avoid displaying incorrect info in the UI.
//
// PUT /api/control/pwm
// Sets manual PWM target values: { pump: [ch1, ch2, ch3, ch4], fan: [ch5~ch12] }
// or { channels: {"1".."12": duty} }. Duties are integer percent 0-100 (response: one-decimal %);
// Redis keeps internal 0.1% units (0-1000).
// Stores in Redis manual_pwm_target_* keys (applied by data_crawler._apply_manual_pwm).
import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { getRedis } from "../../../../lib/redis";
import { buildPwmTargets, parseDuty } from "../../../utils/control/controlInput.mjs";
import { pwmBodyToRaw, rawToPct } from "../../../utils/control/dutyUnits.mjs";

const CONFIG_PATH =
  process.env.CONTROL_BOARD_CONFIG ||
  "/home/gadgetini/gadgetini/src/exporter/pcb_config.yaml";

// Physical channel slots (fixed by PCB hardware: TIM1=pump CH1~4, TIM2=fan CH5~8, TIM8=fan CH9~12)
const PUMP_CHANNELS = [1, 2, 3, 4];
const FAN_CHANNELS = [5, 6, 7, 8, 9, 10, 11, 12];

function toIntOrNull(v) {
  if (v === null || v === undefined) return null;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function toFloatOrNull(v) {
  if (v === null || v === undefined) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function sanitizeChannels(arr, lo, hi) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((v) => parseInt(v, 10))
    .filter((n) => Number.isInteger(n) && n >= lo && n <= hi);
}

async function loadConfig() {
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf8");
    return yaml.load(raw) || {};
  } catch {
    return {};
  }
}

function extractCurveSources(doc) {
  const fc = doc.fan_curve || {};
  const sources = Array.isArray(fc.sources) ? fc.sources : [];
  return sources.map(s => ({ key: s.key, label: s.label || s.key, redis_key: s.redis_key || null }));
}

export async function GET() {
  try {
    const doc = await loadConfig();
    const pwm = ((doc.wiring || {}).pwm) || {};
    const wiredPump = sanitizeChannels(pwm.pump_ch, 1, 4);
    const wiredFan = sanitizeChannels(pwm.fan_ch, 5, 12);
    const curveSources = extractCurveSources(doc);

    const r = getRedis();
    const commStatus = await r.get("comm_status");

    if (commStatus !== "ok") {
      return NextResponse.json({
        pump: Array(PUMP_CHANNELS.length).fill(null),
        fan: Array(FAN_CHANNELS.length).fill(null),
        fanRpm: Array(FAN_CHANNELS.length).fill(null),
        coolantFlowLpm: null,
        pumpChannels: PUMP_CHANNELS,
        fanChannels: FAN_CHANNELS,
        wiredPumpChannels: wiredPump,
        wiredFanChannels: wiredFan,
        curve: {
          sources: curveSources.map(s => ({ key: s.key, label: s.label, duty: null, current_temp: null })),
          selected: null,
        },
        comm_status: commStatus || "unknown",
      });
    }

    // PWM duty is PHYSICAL-channel indexed (pump CH1~4 -> _0~3, fan CH5~12 -> _0~7);
    // read directly. fan_rpm is ALSO physical (fan_rpm_0~7 = CH5~12) — read directly too.
    const pumpDutyKeys = PUMP_CHANNELS.map((_, i) => `pwm_duty_pump_${i}`);
    const fanDutyKeys = FAN_CHANNELS.map((_, i) => `pwm_duty_fan_${i}`);
    const fanRpmKeys = FAN_CHANNELS.map((_, i) => `fan_rpm_${i}`);
    const curveSourceDutyKeys = curveSources.map(s => `pwm_curve_duty_${s.key}`);
    const curveTempKeysPresent = curveSources.map(s => s.redis_key).filter(Boolean);
    const allKeys = [
      ...pumpDutyKeys,
      ...fanDutyKeys,
      ...fanRpmKeys,
      "coolant_flow_lpm",
      ...curveSourceDutyKeys,
      ...curveTempKeysPresent,
      "pwm_curve_selected_source",
    ];
    const values = await r.mget(...allKeys);

    let off = 0;
    const pump = values.slice(off, off + pumpDutyKeys.length).map(toIntOrNull);
    off += pumpDutyKeys.length;
    const fan = values.slice(off, off + fanDutyKeys.length).map(toIntOrNull);
    off += fanDutyKeys.length;
    const fanRpm = values.slice(off, off + fanRpmKeys.length).map(toIntOrNull);
    off += fanRpmKeys.length;
    const coolantFlowLpm = toFloatOrNull(values[off]);
    off += 1;
    const curveSourceDuties = values.slice(off, off + curveSourceDutyKeys.length).map(toIntOrNull);
    off += curveSourceDutyKeys.length;
    const curveTempValuesPresent = values.slice(off, off + curveTempKeysPresent.length).map(toFloatOrNull);
    off += curveTempKeysPresent.length;
    const selectedSource = values[off];

    let tempIdx = 0;
    const curveSourcesToReturn = curveSources.map((s, i) => ({
      key: s.key,
      label: s.label,
      duty: rawToPct(curveSourceDuties[i]),
      current_temp: s.redis_key ? curveTempValuesPresent[tempIdx++] : null,
    }));

    return NextResponse.json({
      pump: pump.map(rawToPct),
      fan: fan.map(rawToPct),
      fanRpm,
      coolantFlowLpm,
      pumpChannels: PUMP_CHANNELS,
      fanChannels: FAN_CHANNELS,
      wiredPumpChannels: wiredPump,
      wiredFanChannels: wiredFan,
      curve: {
        sources: curveSourcesToReturn,
        selected: selectedSource || null,
      },
      comm_status: "ok",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Redis read failed" },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  try {
    const r = getRedis();

    // Current targets: manual_pwm_target_*, falling back per channel to pwm_duty_*.
    const names = [
      ...[0, 1, 2, 3].map((i) => `pump_${i}`),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `fan_${i}`),
    ];
    const vals = await r.mget(
      ...names.map((n) => `manual_pwm_target_${n}`),
      ...names.map((n) => `pwm_duty_${n}`)
    );
    const cur = names.map((_, i) => parseDuty(vals[i]) ?? parseDuty(vals[i + 12]));
    const current = { pump: cur.slice(0, 4), fan: cur.slice(4, 12) };

    // Request duties are percent; convert to internal 0.1% units first.
    const conv = pwmBodyToRaw(body);
    if (conv.error) {
      return NextResponse.json({ error: conv.error }, { status: 400 });
    }
    const result = buildPwmTargets(conv.body, current);
    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.code === "no_current" ? 409 : 400 }
      );
    }
    const { pump: pumpPwm, fan: fanPwm } = result;

    // Store manual PWM targets in Redis (applied by data_crawler._apply_manual_pwm)
    // as manual_pwm_target_* (physical-channel indexed, same convention as pwm_duty_*).
    const pipe = r.pipeline();
    for (let i = 0; i < 4; i++) {
      pipe.set(`manual_pwm_target_pump_${i}`, pumpPwm[i]);
    }
    for (let i = 0; i < 8; i++) {
      pipe.set(`manual_pwm_target_fan_${i}`, fanPwm[i]);
    }
    await pipe.exec();

    const currentMode = (await r.get("control_mode")) || "auto";

    return NextResponse.json({
      success: true,
      pump: pumpPwm.map(rawToPct),
      fan: fanPwm.map(rawToPct),
      mode: currentMode,
      applied: currentMode === "manual",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Failed to set manual PWM" },
      { status: 500 }
    );
  }
}

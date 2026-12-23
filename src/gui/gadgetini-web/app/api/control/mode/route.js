// GET /api/control/mode — get current control_mode
// PUT /api/control/mode — set control_mode ('auto' or 'manual')
// On manual transition, capture current duty from Redis to manual_pwm_target_* keys
// On auto transition, touch config file mtime so data_crawler reloads controller immediately
import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import { getRedis } from "../../../../lib/redis";

const CONFIG_PATH =
  process.env.CONTROL_BOARD_CONFIG ||
  "/home/gadgetini/gadgetini/src/exporter/pcb_config.yaml";

export async function GET() {
  try {
    const mode = await getRedis().get("control_mode");
    return NextResponse.json({
      mode: (mode === "manual" ? "manual" : "auto"),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Failed to get control mode" },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "body must be a JSON object" }, { status: 400 });
    }
    const { mode } = body;

    if (mode !== "auto" && mode !== "manual") {
      return NextResponse.json(
        { error: "mode must be 'auto' or 'manual'" },
        { status: 400 }
      );
    }

    const r = getRedis();

    // Manual needs a live PCB: refuse otherwise (no invented duty values).
    if (mode === "manual") {
      const comm = await r.get("comm_status");
      if (comm !== "ok") {
        return NextResponse.json({ error: "PCB not connected" }, { status: 409 });
      }
    }

    const pipe = r.pipeline();

    // If switching to manual, capture current duty from Redis and store as targets
    if (mode === "manual") {
      const pumpKeys = [0, 1, 2, 3].map((i) => `pwm_duty_pump_${i}`);
      const fanKeys = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `pwm_duty_fan_${i}`);
      const vals = await r.mget(...pumpKeys, ...fanKeys);

      // comm is ok, so the PCB readback should be present; a missing value
      // keeps the previous target instead of inventing a duty.
      vals.forEach((v, i) => {
        const duty = /^\d+$/.test(v ?? "") ? parseInt(v, 10) : null;
        if (duty === null) return;
        const key = i < 4 ? `manual_pwm_target_pump_${i}` : `manual_pwm_target_fan_${i - 4}`;
        pipe.set(key, duty);
      });
    } else if (mode === "auto") {
      // If switching to auto, touch config file so data_crawler reloads controller immediately
      try {
        const now = new Date();
        await fs.utimes(CONFIG_PATH, now, now);
      } catch (e) {
        // Touch failed (file may not exist), but proceed anyway — controller is already loaded
      }
    }

    pipe.set("control_mode", mode);
    await pipe.exec();

    return NextResponse.json({
      success: true,
      mode: mode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Failed to set control mode" },
      { status: 500 }
    );
  }
}

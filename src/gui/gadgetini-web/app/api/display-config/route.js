import { NextResponse } from "next/server";
import fs from "fs";
import {
  DISPLAY_CONFIG_PATH,
  readIniValue,
  updateIni,
  writeFileAtomic,
  withConfigLock,
} from "../../utils/config/iniFile.mjs";
import { buildDisplayUpdates, restartNeeded } from "../../utils/display/displayPatch.mjs";
import { restartServices } from "../../utils/system/services.mjs";

// Read display config at 'config.ini' file and return
export async function GET() {
  try {
    if (!fs.existsSync(DISPLAY_CONFIG_PATH)) {
      return NextResponse.json(
        { error: "Config file not found" },
        { status: 500 }
      );
    }

    const config = await fs.promises.readFile(DISPLAY_CONFIG_PATH, "utf-8");
    const getConfigValue = (key) => readIniValue(config, key);

    const configData = {
      orientation: getConfigValue("orientation") || "vertical",
      display: getConfigValue("display") === "on",
      coolant: getConfigValue("coolant") === "on",
      coolant_detail: getConfigValue("coolant_detail") === "on",
      coolant_flow: getConfigValue("coolant_flow") === "on",
      chassis: getConfigValue("chassis") === "on",
      cpu: getConfigValue("cpu") === "on",
      gpu: getConfigValue("gpu") === "on",
      memory: getConfigValue("memory") === "on",
      fan_rpm: getConfigValue("fan_rpm") === "on",
      coolant_daily: getConfigValue("coolant_daily") === "on",
      gpu_daily: getConfigValue("gpu_daily") === "on",
      cpu_daily: getConfigValue("cpu_daily") === "on",
      nvme: getConfigValue("nvme") === "on",
      psu: getConfigValue("psu") === "on",
      leak: getConfigValue("leak") === "on",
      rotationTime: parseInt(getConfigValue("rotation_sec") || "5", 10),
      gpuCount: parseInt(getConfigValue("gpu_count") || "8", 10),
      npuCount: parseInt(getConfigValue("npu_count") || "0", 10),
      cpuCount: parseInt(getConfigValue("cpu_count") || "2", 10),
      nvmeCount: parseInt(getConfigValue("nvme_count") || "2", 10),
    };

    return NextResponse.json(configData);
  } catch (error) {
    console.error("[display/GET]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Update display config at 'config.ini' file (partial payloads allowed)
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const patch = buildDisplayUpdates(body);
  if (patch.error) {
    return NextResponse.json({ error: patch.error }, { status: 400 });
  }

  let needRestart = false;
  try {
    await withConfigLock(async () => {
      const oldText = await fs.promises.readFile(DISPLAY_CONFIG_PATH, "utf-8");
      let text = oldText;
      if (Object.keys(patch.product).length > 0) {
        text = updateIni(text, "PRODUCT", patch.product);
      }
      if (Object.keys(patch.display).length > 0) {
        text = updateIni(text, "DISPLAY", patch.display);
      }
      needRestart = restartNeeded(oldText, patch.product);
      if (text !== oldText) await writeFileAtomic(DISPLAY_CONFIG_PATH, text);
    });
  } catch (error) {
    console.error("[display/POST]", error);
    return NextResponse.json(
      { error: "Failed to update display modes." },
      { status: 500 }
    );
  }

  const restarted = [];
  if (needRestart) {
    try {
      await restartServices(["data_crawler", "sensor_exporter"]);
      restarted.push("data_crawler", "sensor_exporter");
    } catch (error) {
      console.error("[display/POST] restart", error);
      return NextResponse.json(
        { error: "Saved, but failed to restart data_crawler/sensor_exporter.", saved: true },
        { status: 500 }
      );
    }
  }
  return NextResponse.json({ message: "Display config updated", restarted });
}

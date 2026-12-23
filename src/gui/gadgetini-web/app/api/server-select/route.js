import { NextResponse } from "next/server";
import fs from "fs";
import {
  DISPLAY_CONFIG_PATH,
  readIniValue,
  updateIni,
  writeFileAtomic,
  withConfigLock,
} from "../../utils/config/iniFile.mjs";
import { SERVER_MODELS, restartNeeded } from "../../utils/display/displayPatch.mjs";
import { restartServices } from "../../utils/system/services.mjs";

export async function GET() {
  try {
    const config = await fs.promises.readFile(DISPLAY_CONFIG_PATH, "utf-8");
    return NextResponse.json({ server: readIniValue(config, "name") });
  } catch (error) {
    console.error("[server-select/GET]", error);
    return NextResponse.json({ error: "Failed to read config" }, { status: 500 });
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const server = body && typeof body === "object" ? body.server : undefined;
  if (typeof server !== "string" || !SERVER_MODELS.includes(server)) {
    return NextResponse.json(
      { error: `server must be one of: ${SERVER_MODELS.join(", ")}` },
      { status: 400 }
    );
  }

  let needRestart = false;
  try {
    await withConfigLock(async () => {
      const oldText = await fs.promises.readFile(DISPLAY_CONFIG_PATH, "utf-8");
      const text = updateIni(oldText, "PRODUCT", { name: server });
      needRestart = restartNeeded(oldText, { name: server });
      if (text !== oldText) await writeFileAtomic(DISPLAY_CONFIG_PATH, text);
    });
  } catch (error) {
    console.error("[server-select/POST]", error);
    return NextResponse.json({ error: "Failed to update config" }, { status: 500 });
  }

  const restarted = [];
  if (needRestart) {
    try {
      await restartServices(["data_crawler", "sensor_exporter"]);
      restarted.push("data_crawler", "sensor_exporter");
    } catch (error) {
      console.error("[server-select/POST] restart", error);
      return NextResponse.json(
        { error: "Saved, but failed to restart data_crawler/sensor_exporter.", saved: true },
        { status: 500 }
      );
    }
  }
  return NextResponse.json({ server, restarted });
}

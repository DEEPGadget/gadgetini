// GET /api/system/status[?part=usb,net,pcb,host,service]
//
// Response (JSON, HTTP 200 even when a part fails):
//   version, model  from config.ini [PRODUCT]; present only WITHOUT ?part.
//                   If config.ini is unreadable they are null and config_error holds the message.
//   usb             { present, up, ipv4[], ipv6[] } for usb0
//   net             { eth0, wlan0 }, each { present, up, ipv4[], ipv6[], method }
//                   method = nmcli ipv4.method ("auto"/"manual"), null if no active connection
//   pcb             { comm_status, mode }  (Redis comm_status, control_mode)
//   host            { host_stat }          (raw Redis string)
//   services        key for part=service: { <name>: { active, sub, since } } for the 9 services
// null always means "no data" (missing Redis value etc.), never 0.
// A part whose command fails is { error: "<message>" } for that part only.
// Unknown, empty or malformed ?part -> 400.
import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import { getRedis } from "../../../../lib/redis";
import { SERVICE_NAMES, runCommand } from "../../../utils/system/services.mjs";
import { DISPLAY_CONFIG_PATH, readIniValue } from "../../../utils/config/iniFile.mjs";
import { PARTS, parseSystemctlShow, parseIpJson } from "../../../utils/system/status.mjs";

export const dynamic = "force-dynamic";

const IP = "/usr/bin/ip";
const NMCLI = "/usr/bin/nmcli";
const SYSTEMCTL = "/usr/bin/systemctl";

const msg = (e) => ({ error: e?.message || String(e) });

async function ipJson() {
  return runCommand(IP, ["-j", "addr", "show"]);
}

// ipv4.method of the active connection on a device: "auto" | "manual" | null.
async function ipv4Method(dev) {
  try {
    const out = await runCommand(NMCLI, ["-g", "GENERAL.CONNECTION", "device", "show", dev]);
    const con = out.split(/\r?\n/)[0].trim();
    if (!con || con === "--") return null;
    const m = (await runCommand(NMCLI, ["-g", "ipv4.method", "connection", "show", con])).trim();
    return m || null;
  } catch (e) {
    console.warn(`[status] ipv4 method lookup failed for ${dev}:`, e?.message);
    return null;
  }
}

async function usbPart() {
  try {
    return parseIpJson(await ipJson(), "usb0");
  } catch (e) {
    return msg(e);
  }
}

async function netPart() {
  try {
    const json = await ipJson();
    const out = {};
    for (const dev of ["eth0", "wlan0"]) {
      out[dev] = { ...parseIpJson(json, dev), method: await ipv4Method(dev) };
    }
    return out;
  } catch (e) {
    return msg(e);
  }
}

async function pcbPart() {
  try {
    const r = getRedis();
    const [comm_status, mode] = await Promise.all([r.get("comm_status"), r.get("control_mode")]);
    return { comm_status: comm_status ?? null, mode: mode ?? null };
  } catch (e) {
    return msg(e);
  }
}

async function hostPart() {
  try {
    return { host_stat: (await getRedis().get("host_stat")) ?? null };
  } catch (e) {
    return msg(e);
  }
}

async function servicesPart() {
  try {
    const out = await runCommand(SYSTEMCTL, [
      "show", "-p", "Id,ActiveState,SubState,ActiveEnterTimestamp",
      ...SERVICE_NAMES.map((n) => `${n}.service`),
    ]);
    return parseSystemctlShow(out);
  } catch (e) {
    return msg(e);
  }
}

async function iniInfo() {
  try {
    const text = await fs.readFile(DISPLAY_CONFIG_PATH, "utf8");
    return { version: readIniValue(text, "version"), model: readIniValue(text, "name") };
  } catch (e) {
    console.warn("[status] cannot read config.ini:", e?.message);
    return { version: null, model: null, config_error: e?.message || String(e) };
  }
}

export async function GET(request) {
  const raw = new URL(request.url).searchParams.get("part");
  let parts = PARTS;
  if (raw !== null) {
    parts = raw.split(",").map((s) => s.trim());
    if (parts.some((p) => !PARTS.includes(p))) {
      return NextResponse.json(
        { error: `part must be a comma-separated list of: ${PARTS.join(",")}` },
        { status: 400 }
      );
    }
  }
  const res = {};
  const tasks = [];
  const add = (key, fn) => tasks.push(fn().then((v) => { res[key] = v; }));
  if (raw === null) add("ini", iniInfo);
  if (parts.includes("usb")) add("usb", usbPart);
  if (parts.includes("net")) add("net", netPart);
  if (parts.includes("pcb")) add("pcb", pcbPart);
  if (parts.includes("host")) add("host", hostPart);
  if (parts.includes("service")) add("services", servicesPart);
  await Promise.all(tasks);
  const { ini, ...rest } = res;
  const order = ["usb", "net", "pcb", "host", "services"];
  const body = ini ? { ...ini } : {};
  for (const k of order) if (k in rest) body[k] = rest[k];
  return NextResponse.json(body);
}

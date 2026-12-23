// GET /api/system/status?part=usb,net,pcb,host,service
// Parts that fail report { error } for that part only; HTTP stays 200.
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
  } catch {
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
  } catch {
    return { version: null, model: null };
  }
}

export async function GET(request) {
  const raw = new URL(request.url).searchParams.get("part");
  let parts = PARTS;
  if (raw !== null) {
    parts = raw.split(",").map((s) => s.trim());
    const bad = parts.filter((p) => !PARTS.includes(p));
    if (bad.length || parts.length === 0) {
      return NextResponse.json(
        { error: `Unknown part: ${bad.join(",") || raw}. Valid: ${PARTS.join(",")}` },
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
  const body = ini ? { version: ini.version, model: ini.model } : {};
  for (const k of order) if (k in rest) body[k] = rest[k];
  return NextResponse.json(body);
}

import { NextResponse } from "next/server";
import { execFile as _execFile } from "child_process";
import { promisify } from "util";
import os from "os";
import { buildNmcliArgs, splitNmcliLine } from "../../../utils/ip/ipv4.mjs";

const execFile = promisify(_execFile);

// Read IPv4 address and Return
export async function GET() {
  try {
    const interfaces = os.networkInterfaces();
    let ipv4Address = "localhost";
    let ethActive = false;

    for (let iface in interfaces) {
      const isEth = iface.toLowerCase().includes("eth");
      const isWlan = iface.toLowerCase().includes("wlan");
      if (isEth || isWlan) {
        for (let alias of interfaces[iface]) {
          if (alias.family === "IPv4" && !alias.internal) {
            if (ipv4Address === "localhost") ipv4Address = alias.address;
            if (isEth) ethActive = true;
          }
        }
      }
    }

    return NextResponse.json({ ip: ipv4Address, ethActive });
  } catch (error) {
    console.error("[ip/self/GET]", error);
    return NextResponse.json({ error: "Failed to fetch IP" }, { status: 500 });
  }
}

// Get connected eth connection name (null if none or nmcli fails)
async function getActiveConnectionName() {
  try {
    const { stdout } = await execFile("nmcli", [
      "-t", "-f", "NAME,DEVICE,STATE", "connection", "show", "--active",
    ]);
    for (const line of stdout.split(/?
/)) {
      if (!line) continue;
      const [name, device, state] = splitNmcliLine(line);
      if (device?.startsWith("eth") && state === "activated") return name;
    }
    return null;
  } catch (error) {
    console.error("[ip/self/POST] nmcli", error);
    return null;
  }
}

// Update IPv4 address from user input
export async function POST(req) {
  try {
    let payload;
    try {
      payload = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    // Validate first, using a placeholder name; the real name is filled in below.
    const probe = buildNmcliArgs("-", payload);
    if (probe.error) {
      return NextResponse.json({ error: probe.error }, { status: 400 });
    }

    const connectionName = await getActiveConnectionName();
    if (!connectionName) {
      return NextResponse.json(
        { error: "No active eth connection found. Connect via eth0 to update IP." },
        { status: 400 }
      );
    }

    const { modify, up } = buildNmcliArgs(connectionName, payload);
    await execFile("nmcli", modify);
    await execFile("nmcli", up);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("[ip/self/POST]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

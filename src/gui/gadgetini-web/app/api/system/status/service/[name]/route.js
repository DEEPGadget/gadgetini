// GET /api/system/status/service/<name> — state and last 20 journal lines.
// <name> must be exactly one of SERVICE_NAMES, else 404 { error }.
// Response: { name, active, sub, since, log }
//   active/sub/since  from systemctl show (since is null if never active)
//   log               array of up to 20 journalctl lines (short-iso), boot separators dropped;
//                     null when journalctl failed, with log_error holding the message
//                     ([] means the unit simply has no log lines)
import { NextResponse } from "next/server";
import { SERVICE_NAMES, runCommand } from "../../../../../utils/system/services.mjs";
import { parseSystemctlShow } from "../../../../../utils/system/status.mjs";

export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const { name } = await params;
  if (typeof name !== "string" || !SERVICE_NAMES.includes(name)) {
    return NextResponse.json({ error: "Unknown service" }, { status: 404 });
  }
  const unit = `${name}.service`;
  try {
    const show = await runCommand("/usr/bin/systemctl", [
      "show", "-p", "Id,ActiveState,SubState,ActiveEnterTimestamp", unit,
    ]);
    const st = parseSystemctlShow(show)[name] || { active: "unknown", sub: "", since: null };
    let log = [];
    let log_error;
    try {
      const out = await runCommand("/usr/bin/journalctl", ["-u", unit, "-n", "20", "--no-pager", "-o", "short-iso"]);
      log = out.split(/\r?\n/).filter((l) => l.length > 0 && !l.startsWith("-- ")).slice(-20);
    } catch (e) {
      log = null;
      log_error = e?.message || String(e);
    }
    const body = { name, active: st.active, sub: st.sub, since: st.since, log };
    if (log_error !== undefined) body.log_error = log_error;
    return NextResponse.json(body);
  } catch (e) {
    return NextResponse.json({ error: e?.message || "Failed to query service" }, { status: 500 });
  }
}

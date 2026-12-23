export const PARTS = ['usb', 'net', 'pcb', 'host', 'service'];

// Parse `systemctl show -p Id,ActiveState,SubState,ActiveEnterTimestamp <units>`
// (blocks separated by blank lines). Keys are unit names without ".service".
export function parseSystemctlShow(stdout) {
  const result = {};
  for (const block of String(stdout).split(/\r?\n\s*\r?\n/)) {
    const props = {};
    for (const line of block.split(/\r?\n/)) {
      const i = line.indexOf('=');
      if (i > 0) props[line.slice(0, i)] = line.slice(i + 1);
    }
    if (!props.Id) continue;
    result[props.Id.replace(/\.service$/, '')] = {
      active: props.ActiveState ?? '',
      sub: props.SubState ?? '',
      since: props.ActiveEnterTimestamp ? props.ActiveEnterTimestamp : null,
    };
  }
  return result;
}

// Parse `ip -j addr show`. "up" means the link is operational (operstate UP).
export function parseIpJson(json, ifname) {
  const list = JSON.parse(json);
  const ifc = Array.isArray(list) ? list.find((x) => x.ifname === ifname) : undefined;
  if (!ifc) return { present: false, up: false, ipv4: [], ipv6: [] };
  const addrs = Array.isArray(ifc.addr_info) ? ifc.addr_info : [];
  return {
    present: true,
    // USB gadget links often report operstate UNKNOWN while the carrier is up.
    up: ifc.operstate === 'UP' || (ifc.operstate === 'UNKNOWN' && Array.isArray(ifc.flags) && ifc.flags.includes('LOWER_UP')),
    ipv4: addrs.filter((a) => a.family === 'inet').map((a) => a.local),
    ipv6: addrs.filter((a) => a.family === 'inet6').map((a) => a.local),
  };
}

// Pure helpers for the IP settings route. No shell is ever involved.

export function isIPv4(s) {
  if (typeof s !== 'string') return false;
  const parts = s.split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255);
}

// "24", 24 or "255.255.255.0" -> 24. Non-contiguous masks and out-of-range -> null.
export function toPrefix(netmask) {
  if (typeof netmask === 'number') {
    return Number.isInteger(netmask) && netmask >= 1 && netmask <= 32 ? netmask : null;
  }
  if (typeof netmask !== 'string') return null;
  if (/^\d{1,2}$/.test(netmask)) {
    const n = Number(netmask);
    return n >= 1 && n <= 32 ? n : null;
  }
  if (!isIPv4(netmask)) return null;
  const bits = netmask.split('.').map((p) => Number(p).toString(2).padStart(8, '0')).join('');
  if (!/^1+0*$/.test(bits)) return null;
  return bits.indexOf('0') === -1 ? 32 : bits.indexOf('0');
}

function str(v) {
  if (v === undefined || v === null) return '';
  return typeof v === 'string' ? v.trim() : null;
}

export function buildNmcliArgs(conn, payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Invalid request body' };
  }
  const up = ['connection', 'up', 'id', conn];
  if (payload.mode === 'dhcp') {
    return { modify: ['connection', 'modify', 'id', conn, 'ipv4.method', 'auto'], up };
  }
  if (payload.mode !== 'static') return { error: 'mode must be "dhcp" or "static"' };

  const ip = str(payload.ip);
  const gateway = str(payload.gateway);
  const dns1 = str(payload.dns1);
  const dns2 = str(payload.dns2);
  if (ip === null || gateway === null || dns1 === null || dns2 === null) {
    return { error: 'ip, gateway and dns must be strings' };
  }
  if (!ip || payload.netmask === undefined || payload.netmask === null || payload.netmask === '' || !gateway) {
    return { error: 'ip, netmask, gateway are required' };
  }
  if (!isIPv4(ip)) return { error: 'Invalid ip address' };
  const nm = typeof payload.netmask === 'string' ? payload.netmask.trim() : payload.netmask;
  const prefix = toPrefix(nm);
  if (prefix === null) return { error: 'Invalid netmask' };
  if (!isIPv4(gateway)) return { error: 'Invalid gateway' };
  if (dns2 && !dns1) return { error: 'dns2 requires dns1' };
  const dns = [dns1, dns2].filter(Boolean);
  if (!dns.every(isIPv4)) return { error: 'Invalid dns address' };

  const modify = ['connection', 'modify', 'id', conn, 'ipv4.method', 'manual',
    'ipv4.addresses', `${ip}/${prefix}`, 'ipv4.gateway', gateway];
  // Always set dns; an empty string clears it (matches the previous GUI behaviour).
  modify.push('ipv4.dns', dns.join(','));
  return { modify, up };
}

// Split one line of `nmcli -t` output; "\:" and "\\" are escapes.
export function splitNmcliLine(line) {
  const out = [];
  let cur = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && i + 1 < line.length) {
      cur += line[++i];
    } else if (ch === ':') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

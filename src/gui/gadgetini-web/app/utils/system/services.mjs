import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const SERVICE_NAMES = [
  'data_crawler', 'sensor_exporter', 'display_pannel', 'gadgetini_ui',
  'redis-server', 'prometheus', 'grafana-server', 'nginx', 'usb-gadget-up',
];

// Restart the named services in one systemctl call. Names must be in SERVICE_NAMES.
export async function restartServices(names) {
  if (!Array.isArray(names) || names.length === 0) throw new Error('No services given');
  for (const n of names) {
    if (!SERVICE_NAMES.includes(n)) throw new Error(`Unknown service: ${n}`);
  }
  await execFileAsync('/usr/bin/systemctl', ['restart', ...names], { timeout: 60000 });
}

// Run a binary (absolute path, no shell) and return stdout. 5 s timeout by default.
export async function runCommand(file, args, timeout = 5000) {
  const { stdout } = await execFileAsync(file, args, { timeout, maxBuffer: 1024 * 1024 });
  return stdout;
}

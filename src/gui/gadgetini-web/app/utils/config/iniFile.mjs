import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const DISPLAY_CONFIG_PATH =
  process.env.GADGETINI_DISPLAY_CONFIG ||
  '/home/gadgetini/gadgetini/src/display/config.ini';

const KEY_RE = /^[A-Za-z0-9_.-]+$/;

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);
}

// Value of the first `key=` line (whole file), trimmed. null if absent.
export function readIniValue(text, key) {
  const re = new RegExp('^\\s*' + escapeRe(key) + '\\s*=(.*)$');
  for (const line of text.split(/\r?\n/)) {
    const m = re.exec(line);
    if (m) return m[1].trim();
  }
  return null;
}

// Replace (or append) `key=value` lines inside [section]. Line endings and
// trailing newline are preserved. Throws on CR/LF in values or a missing section.
export function updateIni(text, section, updates) {
  for (const [key, value] of Object.entries(updates)) {
    if (!KEY_RE.test(key)) throw new Error(`Invalid ini key: ${key}`);
    if (typeof value !== 'string') throw new Error(`Value for ${key} must be a string`);
    if (/[\r\n]/.test(value)) throw new Error(`Value for ${key} must not contain line breaks`);
  }

  const lines = text.split('\n');
  const cr = text.includes('\r\n') ? '\r' : '';

  const findSection = () => {
    let start = -1;
    let end = lines.length;
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].trim();
      if (/^\[.*\]$/.test(t)) {
        if (start === -1) {
          if (t === `[${section}]`) start = i;
        } else {
          end = i;
          break;
        }
      }
    }
    return { start, end };
  };

  if (findSection().start === -1) throw new Error(`Section [${section}] not found`);

  for (const [key, value] of Object.entries(updates)) {
    const { start, end } = findSection();
    const keyRe = new RegExp('^\\s*' + escapeRe(key) + '\\s*=');
    let found = -1;
    for (let i = start + 1; i < end; i++) {
      if (keyRe.test(lines[i])) { found = i; break; }
    }
    const newLine = `${key}=${value}`;
    if (found !== -1) {
      const hadCr = lines[found].endsWith('\r');
      lines[found] = newLine + (hadCr ? '\r' : '');
    } else {
      let last = start;
      for (let i = start + 1; i < end; i++) {
        if (lines[i].trim() !== '') last = i;
      }
      lines.splice(last + 1, 0, newLine + cr);
    }
  }
  return lines.join('\n');
}

// Write via temp file in the same directory, then rename. Keeps original mode.
export async function writeFileAtomic(filePath, text) {
  const dir = path.dirname(filePath);
  const tmp = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  let mode;
  let owner;
  try {
    const st = await fs.promises.stat(filePath);
    mode = st.mode & 0o7777;
    owner = { uid: st.uid, gid: st.gid };
  } catch {
    mode = undefined;
  }
  try {
    await fs.promises.writeFile(tmp, text, mode !== undefined ? { mode } : undefined);
    if (mode !== undefined) await fs.promises.chmod(tmp, mode);
    // Running as root: keep the original owner so the file stays editable by its user.
    if (owner && process.getuid?.() === 0) await fs.promises.chown(tmp, owner.uid, owner.gid);
    await fs.promises.rename(tmp, filePath);
  } catch (err) {
    await fs.promises.rm(tmp, { force: true }).catch(() => {});
    throw err;
  }
}

// Lock state lives on globalThis so every route bundle shares one chain per name.
function runLocked(name, fn) {
  const locks = (globalThis.__gadgetiniLocks ??= {});
  const lock = (locks[name] ??= { chain: Promise.resolve() });
  const run = lock.chain.then(() => fn());
  lock.chain = run.then(() => undefined, () => undefined);
  return run;
}

// Run fn after all earlier callers finish. A rejection reaches the caller only.
export function withConfigLock(fn) {
  return runLocked('config-ini', fn);
}

// Same, for read-modify-write of pcb_config.yaml.
export function withYamlLock(fn) {
  return runLocked('pcb-yaml', fn);
}

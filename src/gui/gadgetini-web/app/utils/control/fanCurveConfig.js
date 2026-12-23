// Shared read/write helpers for the fan_curve section of pcb_config.yaml.
// Used by PUT /api/control/fan-curve (operator edits) and by
// POST /api/control/fan-curve/defaults (restore standard settings).
import { promises as fs } from "node:fs";
import yaml from "js-yaml";
import { mergeCurveSources, replaceCurveSources } from "./controlInput.mjs";
import { withYamlLock, writeFileAtomic } from "../config/iniFile.mjs";

export const CONFIG_PATH =
  process.env.CONTROL_BOARD_CONFIG ||
  "/home/gadgetini/gadgetini/src/exporter/pcb_config.yaml";

export async function loadConfig() {
  const raw = await fs.readFile(CONFIG_PATH, "utf8");
  return yaml.load(raw) || {};
}

export function validateSource(source) {
  if (!source || typeof source !== "object") return "each source must be an object";
  const { key, min_temp, max_temp, min_duty, max_duty } = source;
  if (typeof key !== "string") return "source.key must be a string";
  for (const [k, v] of Object.entries({ min_temp, max_temp, min_duty, max_duty })) {
    if (typeof v !== "number" || !Number.isFinite(v)) return `source.${k} must be a finite number`;
  }
  if (min_temp < 0 || min_temp > 100) return "source.min_temp must be in [0, 100]";
  if (max_temp < 0 || max_temp > 100) return "source.max_temp must be in [0, 100]";
  if (min_temp >= max_temp) return "source.min_temp must be < max_temp";
  if (min_duty < 0 || min_duty > 1000) return "source.min_duty must be in [0, 1000]";
  if (max_duty < 0 || max_duty > 1000) return "source.max_duty must be in [0, 1000]";
  if (min_duty >= max_duty) return "source.min_duty must be < max_duty";
  return null;
}

export function validateSources(sources) {
  if (!Array.isArray(sources) || sources.length === 0) return "sources must be a non-empty array";
  for (const src of sources) {
    const err = validateSource(src);
    if (err) return err;
  }
  return null;
}

// Merges the four tunable fields of each incoming source into the config's
// existing sources (key/label/redis_key stay config-owned) and writes the file.
// mode "merge" (operator PUT, default): sources not mentioned in `incoming` are
// kept; unknown keys are rejected unless allowNew with a full definition.
// mode "replace" (Reset to defaults): the result is exactly `incoming` in its
// order (config-owned fields kept for keys already present; extras dropped).
// Invalid input throws an Error with status 400. Returns the sources as written.
export function applyCurveSources(incoming, opts = {}) {
  // Serialize the whole read-modify-write so concurrent calls cannot lose updates.
  return withYamlLock(() => applyCurveSourcesUnlocked(incoming, opts));
}

async function applyCurveSourcesUnlocked(incoming, { allowNew = false, mode = "merge" } = {}) {
  const doc = await loadConfig();
  const current = Array.isArray(doc.fan_curve?.sources) ? doc.fan_curve.sources : [];
  const merged =
    mode === "replace"
      ? replaceCurveSources(current, incoming)
      : mergeCurveSources(current, incoming, { allowNew });
  if (merged.error) {
    const e = new Error(merged.error);
    e.status = 400;
    throw e;
  }

  if (!doc.fan_curve) {
    doc.fan_curve = {};
  }
  doc.fan_curve.sources = merged.sources;

  const out = yaml.dump(doc, { lineWidth: 120, noRefs: true });
  // Atomic write (tmp file + rename, owner/mode preserved): partial reads from
  // the control_board mtime watcher are avoided.
  await writeFileAtomic(CONFIG_PATH, out);

  return merged.sources;
}

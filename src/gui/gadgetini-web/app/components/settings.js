"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowUpIcon,
  ArrowRightIcon,
  ArrowPathIcon,
  CheckIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/solid";
import LoadingSpinner from "../utils/LoadingSpinner";
import EmailAlertCard from "./EmailAlertCard";
import { getDisplayConfig } from "../utils/display/getDisplayConfig";
import { useLocale } from "../i18n";

function Toggle({ value, onChange }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={`relative flex-shrink-0 w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
        value ? "bg-green-400 focus:ring-green-300" : "bg-gray-300 focus:ring-gray-200"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-200 ${
          value ? "translate-x-6" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function SectionHeader({ label, colorClass }) {
  return (
    <div className={`px-3 sm:px-4 py-2.5 ${colorClass}`}>
      <span className="text-base font-bold uppercase tracking-wider text-white/90">
        {label}
      </span>
    </div>
  );
}

function GridCard({ label, stateKey, displayMode, setDisplayMode, activeClass }) {
  const isOn = displayMode[stateKey];
  return (
    <button
      onClick={() =>
        setDisplayMode((p) => ({ ...p, [stateKey]: !p[stateKey] }))
      }
      className={`rounded-xl p-3 flex flex-col gap-2 text-left w-full transition-all duration-200 ${
        isOn ? activeClass : "bg-gray-100 border border-gray-200 text-gray-700"
      }`}
    >
      <span className="text-base font-bold leading-tight sm:text-base">{label}</span>
      <span className="text-sm font-bold text-gray-700 sm:text-sm">
        {isOn ? "● ON" : "○ OFF"}
      </span>
    </button>
  );
}

// A number input driven by a numeric prop would snap an emptied box straight back
// to the committed value ("0"), so the next keystroke lands *after* it and you get
// "03". This keeps the raw text while the field is being edited, pushes only
// parseable values upstream, and re-syncs from the committed value on blur — so
// clearing the box and typing a fresh number just works.
//
// With `integer`, only whole numbers (digits only) inside min..max are committed:
// ".", ",", "e", "+", "-" are blocked at the keyboard, non-digit pastes are refused.
// Anything else the box ends up holding (out of range, empty, or text the browser
// cannot parse, e.g. "4." from a mobile IME) is an invalid entry: it is not committed,
// it keeps a red outline, it stays in the box on blur (never replaced by another
// number), and it is reported through onInvalidChange(fieldId, true) so the matching
// Save can refuse. Note that typing "150" commits "1" and "15" on the way, so the
// committed value is only meaningful while no field is reported invalid.
// The committed value is shown as is (an API value like 8.5 is not rewritten).
// With `allowEmpty`, an empty box is valid and commits "" (the caller treats it as
// "no value").
const DIGITS_RE = /^\d+$/;
const NON_INTEGER_KEYS = new Set([".", ",", "e", "E", "+", "-"]);

function useNumericDraft(value, commit, { integer, min, max, allowEmpty }) {
  // draft: { raw, bad } while the box differs from the committed value; bad is the
  // browser's validity.badInput (unparsable text, which a number input reports as "").
  const [draft, setDraft] = useState(null);
  const inRange = (n) =>
    (min === undefined || n >= Number(min)) && (max === undefined || n <= Number(max));
  const acceptable = (raw) => DIGITS_RE.test(raw) && inRange(Number(raw));
  const isInvalid = (d) =>
    Boolean(integer) && d !== null && (d.bad || (d.raw === "" ? !allowEmpty : !acceptable(d.raw)));
  const invalid = isInvalid(draft);
  const handleInput = (e) => {
    const raw = e.target.value;
    const bad = Boolean(e.target.validity?.badInput);
    setDraft({ raw, bad });
    if (integer) {
      if (bad) return;
      if (raw === "") {
        if (allowEmpty) commit("");
        return;
      }
      if (acceptable(raw)) commit(Number(raw));
      return;
    }
    // Empty box, or a partial entry like "-" / "1e": nothing to commit yet.
    if (raw === "") return;
    const n = Number(raw);
    if (Number.isFinite(n)) commit(n);
  };
  return {
    invalid,
    props: {
      value: draft?.raw ?? (value ?? "").toString(),
      onChange: handleInput,
      // onChange is skipped when the reported value does not change (e.g. "4." -> ""
      // from a mobile IME both read as ""), so onInput re-checks badInput too.
      onInput: handleInput,
      // Focusing an integer field selects its text, so typing replaces a value like
      // 8.5 instead of leaving "8." behind.
      onFocus: integer ? (e) => e.target.select() : undefined,
      // A valid draft was already committed, so it can re-sync from the committed
      // value. An invalid one stays visible (red) until the user fixes it.
      onBlur: () => setDraft((d) => (isInvalid(d) ? d : null)),
    },
  };
}

function NumberInput({
  value,
  onValueChange,
  integer,
  allowEmpty,
  min,
  max,
  style,
  fieldId,
  onInvalidChange,
  ...rest
}) {
  const { invalid, props: draftProps } = useNumericDraft(value, onValueChange, {
    integer,
    min,
    max,
    allowEmpty,
  });
  useEffect(() => {
    if (!fieldId || !onInvalidChange) return undefined;
    onInvalidChange(fieldId, invalid);
    // Unmounting (mode switch, form reset) clears the report.
    return () => onInvalidChange(fieldId, false);
  }, [fieldId, onInvalidChange, invalid]);
  const integerProps = integer
    ? {
        step: 1,
        inputMode: "numeric",
        onKeyDown: (e) => {
          if (NON_INTEGER_KEYS.has(e.key)) e.preventDefault();
        },
        onPaste: (e) => {
          const text = e.clipboardData?.getData("text") ?? "";
          if (!DIGITS_RE.test(text)) e.preventDefault();
        },
      }
    : {};
  return (
    <input
      type="number"
      min={min}
      max={max}
      {...rest}
      {...integerProps}
      {...draftProps}
      aria-invalid={invalid || undefined}
      style={invalid ? { ...style, boxShadow: "0 0 0 2px #ef4444" } : style}
    />
  );
}

function MiniField({ label, value, onChange, disabled, dotClass, fieldId, onInvalidChange }) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1 text-xs text-gray-700 font-bold uppercase tracking-wider">
        <span className={`inline-block w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotClass}`} />
        {label}
      </span>
      <NumberInput
        integer
        min={0}
        max={100}
        disabled={disabled}
        value={value}
        onValueChange={onChange}
        fieldId={fieldId}
        onInvalidChange={onInvalidChange}
        className="w-full border border-gray-200 rounded-md px-2 py-1 text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:bg-gray-50 disabled:text-gray-700"
      />
    </label>
  );
}

const SERVERS = [
  { label: "dg5R", value: "dg5R" },
  { label: "dg5W", value: "dg5W" },
];

export default function Settings() {
  const { t } = useLocale();
  const [currentIP, setCurrentIP] = useState("localhost");
  const [ethActive, setEthActive] = useState(false);
  const [serverName, setServerName] = useState("dg5R");
  const [displayMode, setDisplayMode] = useState({
    orientation: "vertical",
    display: true,
    coolant: false,
    coolant_detail: true,
    coolant_flow: true,
    chassis: true,
    cpu: true,
    gpu: true,
    memory: true,
    fan_rpm: true,
    coolant_daily: true,
    gpu_daily: true,
    cpu_daily: true,
    nvme: true,
    psu: false,
    leak: true,
    rotationTime: 7,
    gpuCount: 8,
    npuCount: 0,
    cpuCount: 2,
    nvmeCount: 2,
  });
  const [IPMode, setIPMode] = useState("dhcp");
  const IPRefs = useRef({
    ip: "",
    netmask: "",
    gateway: "",
    dns1: "",
    dns2: "",
    mode: IPMode,
  });
  useEffect(() => {
    IPRefs.current.mode = IPMode;
  }, [IPMode]);

  const [loadingState, setLoadingState] = useState({
    updateIP: false,
    applyDisplayConfig: false,
  });

  // === Control Board state ===
  // status: { pcb_connected, comm_status, mode }
  // active = pcb_connected (single gate for UI enabled/disabled)
  const [cbStatus, setCbStatus] = useState({
    active: false,
    pcb_connected: false,
    comm_status: "unknown",
    mode: "auto",
  });
  // Pending (unsaved) mode selection — applied only when the user clicks Save.
  const [pendingMode, setPendingMode] = useState("auto");
  const [modeSaving, setModeSaving] = useState(false);
  const [cbPwm, setCbPwm] = useState({
    pump: [null, null, null, null],
    fan: [null, null, null, null, null, null, null, null],
    fanRpm: [null, null, null, null, null, null, null, null],
    coolantFlowLpm: null,
    curvePump: [], // pump channels the controller/manual drives 
    curveFan: [], // fan channels the curve/manual drives 
    curve: {
      sources: [],
      selected: null,
    },
  });
  const [fanCurve, setFanCurve] = useState({
    sources: [],
  });
  // Last fan curve values read from (or accepted by) the API: Save sends only the
  // fields that differ from these.
  const [fanCurveBaseline, setFanCurveBaseline] = useState({ sources: [] });
  const [fanCurveLoading, setFanCurveLoading] = useState(true);
  const [fanCurveSaving, setFanCurveSaving] = useState(false);
  const [fanCurveResetting, setFanCurveResetting] = useState(false);
  const [manualPwmSaving, setManualPwmSaving] = useState(false);
  const [selectedChannels, setSelectedChannels] = useState(new Set());
  const [inputValue, setInputValue] = useState("");
  // Integer inputs currently holding an invalid entry, by field id. Ids are
  // prefixed by the Save they belong to: "display:", "curve:", "pwm:".
  const [invalidFields, setInvalidFields] = useState(() => new Set());
  const reportInvalid = useCallback((fieldId, isInvalid) => {
    setInvalidFields((prev) => {
      if (prev.has(fieldId) === isInvalid) return prev;
      const next = new Set(prev);
      if (isInvalid) next.add(fieldId);
      else next.delete(fieldId);
      return next;
    });
  }, []);
  const hasInvalid = (prefix) => [...invalidFields].some((id) => id.startsWith(prefix));
  const pwmInputInvalid = invalidFields.has("pwm:input");
  // Bumped by Reset so the curve inputs remount and drop any invalid draft.
  const [fanCurveFormKey, setFanCurveFormKey] = useState(0);
  const [pwmInputKey, setPwmInputKey] = useState(0);

  useEffect(() => {
    getDisplayConfig().then(setDisplayMode);

    fetch("/api/ip/self")
      .then((r) => r.json())
      .then((d) => {
        setCurrentIP(d?.ip ?? "localhost");
        setEthActive(d?.ethActive ?? false);
      });
    fetch("/api/server-select")
      .then((r) => r.json())
      .then((d) => { if (d.server) setServerName(d.server); });
  }, []);

  const handleServerChange = async (value) => {
    setServerName(value);
    await fetch("/api/server-select", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ server: value }),
    });
  };

  const handleIPChange = async () => {
    if (!window.confirm(t("ip_change_confirm"))) {
      return;
    }
    setLoadingState({ ...loadingState, updateIP: true });
    const payload = {
      ip: IPRefs.current.ip?.value || "",
      netmask: IPRefs.current.netmask?.value || "",
      gateway: IPRefs.current.gateway?.value || "",
      dns1: IPRefs.current.dns1?.value || "",
      dns2: IPRefs.current.dns2?.value || "",
      mode: IPMode,
    };
    try {
      const response = await fetch("/api/ip/self", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        const data = await response.json();
        alert(
          `IP updated\nmethod:${data.mode}\naddress:${data.ip}/${data.netmask}\ngateway: ${data.gateway}\ndns1: ${data.dns1}\ndns2: ${data.dns2} `
        );
      } else {
        const message = await response.json();
        alert(`${t("ip_update_failed")} \n ${message.error}`);
      }
    } catch (error) {
      console.log(error);
    } finally {
      setLoadingState({ ...loadingState, updateIP: false });
    }
  };

  const handleDisplayMode = async () => {
    if (hasInvalid("display:")) {
      alert(t("invalid_input_refused"));
      return;
    }
    setLoadingState({ ...loadingState, applyDisplayConfig: true });
    try {
      const response = await fetch("/api/display-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(displayMode),
      });
      if (response.ok) {
        console.log("Config updated successfully");
      } else {
        const message = await response.json();
        alert(`${t("config_update_failed")} \n ${message.error}`);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingState({ ...loadingState, applyDisplayConfig: false });
    }
  };

  // === Control Board polls ===
  // Status: 5s cadence — check whether PCB is connected (comm_status === 'ok')
  useEffect(() => {
    const fetchStatus = () =>
      fetch("/api/control/status")
        .then((r) => r.json())
        .then(setCbStatus)
        .catch(() => {});
    fetchStatus();
    const id = setInterval(fetchStatus, 5000);
    return () => clearInterval(id);
  }, []);

  // Keep the pending selection in sync with the actual mode — only fires when the actual
  // mode value changes (e.g. after a save), so an in-progress selection isn't clobbered.
  useEffect(() => {
    setPendingMode(cbStatus.mode);
  }, [cbStatus.mode]);

  // PWM duty readback: 500ms cadence — pump CH1~4 + fan CH5~12 (fixed 8 slots).
  // The API reads the wiring.pwm mapping and remaps to physical channel positions.
  // Fan RPM and estimated pump flow are refreshed on the same cadence.
  // Curve source breakdown (per-source duty + selected source) is also included.
  // 500ms interval ensures faster feedback when manual PWM is applied by data_crawler.
  useEffect(() => {
    const fetchPwm = () =>
      fetch("/api/control/pwm")
        .then((r) => r.json())
        .then((d) => {
          if (d && Array.isArray(d.pump) && Array.isArray(d.fan)) {
            setCbPwm({
              pump: d.pump,
              fan: d.fan,
              fanRpm: Array.isArray(d.fanRpm) ? d.fanRpm : Array(d.fan.length).fill(null),
              coolantFlowLpm:
                typeof d.coolantFlowLpm === "number" ? d.coolantFlowLpm : null,
              curvePump: Array.isArray(d.wiredPumpChannels) ? d.wiredPumpChannels : [],
              curveFan: Array.isArray(d.wiredFanChannels) ? d.wiredFanChannels : [],
              curve: d.curve || { sources: [], selected: null },
            });
          }
        })
        .catch(() => {});
    fetchPwm();
    const id = setInterval(fetchPwm, 500);
    return () => clearInterval(id);
  }, []);

  // fan_curve: fetch only once initially (so external changes don't overwrite edits in progress)
  useEffect(() => {
    setFanCurveLoading(true);
    fetch("/api/control/fan-curve")
      .then((r) => r.json())
      .then((d) => {
        if (d && Array.isArray(d.sources) && d.sources.length > 0) {
          setFanCurve(d);
          setFanCurveBaseline(d);
        }
      })
      .catch(() => {})
      .finally(() => setFanCurveLoading(false));
  }, []);

  const updateSource = (key, field, value) => {
    setFanCurve((p) => ({
      ...p,
      sources: p.sources.map((s) =>
        s.key === key ? { ...s, [field]: value } : s
      ),
    }));
  };

  const CURVE_FIELDS = ["min_temp", "max_temp", "min_duty", "max_duty"];

  const handleFanCurveSave = async () => {
    if (hasInvalid("curve:")) {
      alert(t("invalid_input_refused"));
      return;
    }
    // Send only the sources and fields the user changed since the last load/save,
    // so values the user did not touch (e.g. a stored 8.5%) are never re-sent.
    const changed = [];
    for (const src of fanCurve.sources) {
      const base = fanCurveBaseline.sources.find((b) => b.key === src.key);
      const entry = { key: src.key };
      for (const f of CURVE_FIELDS) {
        if (!base || src[f] !== base[f]) entry[f] = Number(src[f]);
      }
      if (Object.keys(entry).length > 1) changed.push(entry);
    }
    if (changed.length === 0) {
      alert(t("no_changes"));
      return;
    }

    setFanCurveSaving(true);
    try {
      const payload = { sources: changed };
      const r = await fetch("/api/control/fan-curve", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        alert(`${t("save_failed")}: ${e.error || r.status}`);
      } else {
        // Accepted: the saved form becomes the new comparison point.
        setFanCurveBaseline(fanCurve);
      }
    } catch (err) {
      alert(`${t("save_failed")}: ${err?.message || err}`);
    } finally {
      setFanCurveSaving(false);
    }
  };

  // Reset restores the standard settings from the read-only pcb_defaults.yaml and
  // writes them straight into pcb_config.yaml — one confirm, no separate Save.
  // The form is then re-synced from the response so it shows what was applied.
  const handleFanCurveReset = async () => {
    if (!window.confirm(t("reset_defaults_confirm"))) return;

    setFanCurveResetting(true);
    try {
      const r = await fetch("/api/control/fan-curve/defaults", { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        alert(`${t("reset_defaults_failed")}: ${d.error || r.status}`);
        return;
      }
      if (Array.isArray(d.sources) && d.sources.length > 0) {
        setFanCurve({ sources: d.sources });
        setFanCurveBaseline({ sources: d.sources });
        setFanCurveFormKey((k) => k + 1);
      }
    } catch (err) {
      alert(`${t("reset_defaults_failed")}: ${err?.message || err}`);
    } finally {
      setFanCurveResetting(false);
    }
  };

  const handleModeChange = async (newMode) => {
    setModeSaving(true);
    try {
      // Always use /api/control/mode for mode changes to ensure Redis is updated
      const r = await fetch("/api/control/mode", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: newMode }),
      });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        alert(`${t("save_failed")}: ${e.error || r.status}`);
        return;
      }

      // When switching to manual, seed current PWM values to Redis targets
      // (via /api/control/mode PUT handler)
      if (newMode === "manual") {
        // mode API handler already captures current duty and sets manual_pwm_target_* keys
        // no additional action needed here
      }

      setCbStatus((p) => ({ ...p, mode: newMode }));
    } catch (err) {
      alert(`${t("save_failed")}: ${err?.message || err}`);
    } finally {
      setModeSaving(false);
    }
  };

  const handleManualPwmSave = async () => {
    if (hasInvalid("pwm:")) {
      alert(t("invalid_input_refused"));
      return;
    }
    if (selectedChannels.size === 0) {
      alert("Please select at least one channel");
      return;
    }

    if (inputValue === "") {
      alert("Please enter a PWM value");
      return;
    }

    setManualPwmSaving(true);
    try {
      // Send only the selected channels, in percent: pump-i -> channel i+1,
      // fan-i -> channel i+5. Unselected channels keep their current target.
      const inputDuty = Number(inputValue);
      const channels = {};
      selectedChannels.forEach((chId) => {
        const idx = parseInt(chId.split("-")[1], 10);
        if (chId.startsWith("pump-") && idx >= 0 && idx < 4) {
          channels[String(idx + 1)] = inputDuty;
        } else if (chId.startsWith("fan-") && idx >= 0 && idx < 8) {
          channels[String(idx + 5)] = inputDuty;
        }
      });

      const payload = { channels };
      const r = await fetch("/api/control/pwm", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        const errMsg = data?.error || `HTTP ${r.status}`;
        alert(`${t("save_failed")}: ${errMsg}`);
        setManualPwmSaving(false);
        return;
      }

      // Poll for verification: wait for data_crawler to apply changes
      // Check that selected channels' pwm_duty_* keys match target values
      // Timeout after ~6 seconds (data_crawler cycle is 1s)
      const maxAttempts = 12;
      let attempts = 0;
      let targetConfirmed = false;

      while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 500));
        attempts++;

        // Fetch current readback
        const statusResp = await fetch("/api/control/pwm");
        if (!statusResp.ok) continue;
        const status = await statusResp.json();

        // Check if selected channels match target (or are within clamp range)
        let allMatched = true;
        selectedChannels.forEach((chId) => {
          if (chId.startsWith("pump-")) {
            const idx = parseInt(chId.split("-")[1], 10);
            const actual = status.pump?.[idx];
            // Pump may be clamped to [50, 100]%, so accept if equal or actual >= target
            if (!(typeof actual === "number" && actual >= inputDuty)) {
              allMatched = false;
            }
          } else if (chId.startsWith("fan-")) {
            const idx = parseInt(chId.split("-")[1], 10);
            const actual = status.fan?.[idx];
            if (actual !== inputDuty) {
              allMatched = false;
            }
          }
        });

        if (allMatched) {
          targetConfirmed = true;
          break;
        }
      }

      if (targetConfirmed) {
        alert("PWM saved and applied successfully");
        setSelectedChannels(new Set());
        setInputValue("");
      } else {
        alert("PWM saved. Please verify the values were applied (may be clamped for pump channels)");
        // Keep selection/input for user to retry if needed
      }
    } catch (err) {
      alert(`${t("save_failed")}: ${err?.message || err}`);
    } finally {
      setManualPwmSaving(false);
    }
  };

  return (
    <div className="px-2 sm:px-3 lg:px-6 py-4 min-h-screen bg-gray-100">
      <div className="flex flex-col lg:flex-row gap-3 sm:gap-4 lg:gap-6 items-start">

        {/* ══════════════════════════════════════
            LEFT SIDEBAR — System Configuration
        ══════════════════════════════════════ */}
        <div className="w-full lg:w-[24%] lg:min-w-[240px] flex-1 lg:flex-initial">
          <div className="rounded-2xl overflow-hidden shadow-sm">
            <SectionHeader label={t("section_system")} colorClass="bg-slate-800" />
            <div className="bg-white p-3 sm:p-4 space-y-3 sm:space-y-4">

              {/* Current IP */}
              <div>
                <p className="text-xs sm:text-sm text-gray-600 mb-1">{t("current_ip")}</p>
                <p className="text-base font-semibold text-gray-800">{currentIP}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${ethActive ? "bg-green-400" : "bg-red-400"}`} />
                  <span className="text-xs sm:text-sm text-gray-600">
                    {ethActive ? t("eth0_active") : t("eth0_inactive")}
                  </span>
                </div>
              </div>

              {/* Server Select */}
              <div>
                <p className="text-xs sm:text-sm text-gray-700 mb-2">{t("server")}</p>
                <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                  {SERVERS.map(({ label, value }) => (
                    <button
                      key={value}
                      onClick={() => handleServerChange(value)}
                      className={`flex-1 py-1.5 text-xs sm:text-sm rounded-md font-bold uppercase tracking-wider transition-all ${
                        serverName === value
                          ? "bg-slate-800 text-white shadow"
                          : "text-gray-700 hover:text-gray-700"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dashboard Link */}
              <a
                href={`http://${currentIP}/dashboard`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between w-full px-3 py-2 rounded-xl
                  bg-gradient-to-r from-orange-500 to-yellow-400
                  hover:from-orange-600 hover:to-yellow-500
                  text-white text-sm font-semibold shadow transition-all"
              >
                {t("open_dashboard")}
                <ArrowTopRightOnSquareIcon className="w-4 h-4" />
              </a>

              <hr className="border-gray-100" />

              {/* Network Mode */}
              <div>
                <p className="text-xs sm:text-sm text-gray-600 mb-2 font-bold">{t("network_mode")}</p>
                <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                  {["dhcp", "static"].map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setIPMode(mode)}
                      className={`flex-1 py-1.5 text-xs sm:text-sm rounded-md font-bold uppercase tracking-wider transition-all ${
                        IPMode === mode
                          ? "bg-slate-800 text-white shadow"
                          : "text-gray-700 hover:text-gray-700"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Static IP Fields */}
              {IPMode === "static" && (
                <div className="space-y-2">
                  {[
                    { placeholder: t("ip_address"), refKey: "ip" },
                    { placeholder: t("prefix_length"), refKey: "netmask" },
                    { placeholder: t("gateway"), refKey: "gateway" },
                    { placeholder: t("dns1"), refKey: "dns1" },
                    { placeholder: t("dns2"), refKey: "dns2" },
                  ].map(({ placeholder, refKey }) => (
                    <input
                      key={refKey}
                      type="text"
                      placeholder={placeholder}
                      ref={(el) => (IPRefs.current[refKey] = el)}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-slate-400"
                    />
                  ))}
                </div>
              )}

              {/* eth warning */}
              {!ethActive && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {t("eth0_warning")}
                </p>
              )}

              {/* Update Button */}
              <button
                onClick={handleIPChange}
                disabled={loadingState.updateIP}
                className="flex items-center justify-center w-full px-3 sm:px-4 py-2 bg-blue-500 text-white text-sm font-bold rounded-xl hover:bg-blue-600 transition-all disabled:opacity-50"
              >
                {loadingState.updateIP ? t("updating") : t("update_ip")}
                <CheckIcon className="w-4 h-4 ml-2" />
              </button>
            </div>
          </div>

          <div className="mt-3 sm:mt-4">
            <EmailAlertCard />
          </div>
        </div>

        {/* ══════════════════════════════════════
            RIGHT MAIN — LCD Control
        ══════════════════════════════════════ */}
        <div className="w-full lg:flex-1 space-y-2 sm:space-y-3">
          <p className="text-sm sm:text-base font-bold uppercase tracking-wider text-gray-700 px-1">
            {t("section_lcd_control")}
          </p>

          {/* === General === */}
          <div className="rounded-2xl overflow-hidden shadow-sm">
            <SectionHeader label={t("section_general")} colorClass="bg-slate-700" />
            <div className="bg-white p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 lg:gap-4">
              {/* Display master */}
              <div className="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 bg-gray-50 rounded-xl p-3">
                <div>
                  <p className="text-base font-bold text-gray-800">{t("display")}</p>
                  <p className="text-xs sm:text-sm text-gray-600">{t("display_master")}</p>
                </div>
                <Toggle
                  value={displayMode.display}
                  onChange={() =>
                    setDisplayMode((p) => ({ ...p, display: !p.display }))
                  }
                />
              </div>

              {/* Orientation */}
              <div className="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 bg-gray-50 rounded-xl p-3">
                <p className="text-base font-bold text-gray-800">{t("orientation")}</p>
                <div className="flex flex-col sm:flex-row gap-1 bg-white rounded-lg p-1 shadow-sm border border-gray-100">
                  {[
                    { label: t("vertical"), value: "vertical", Icon: ArrowUpIcon },
                    { label: t("horizontal"), value: "horizontal", Icon: ArrowRightIcon },
                  ].map(({ label, value, Icon }) => (
                    <button
                      key={value}
                      onClick={() =>
                        setDisplayMode((p) => ({ ...p, orientation: value }))
                      }
                      className={`flex items-center gap-1 px-3 py-1 text-sm sm:text-sm rounded-md font-bold transition-all ${
                        displayMode.orientation === value
                          ? "bg-slate-700 text-white shadow"
                          : "text-gray-700 hover:text-gray-700"
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rotation */}
              <div className="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 bg-gray-50 rounded-xl p-3">
                <div>
                  <p className="text-base font-bold text-gray-800">{t("rotation")}</p>
                  <p className="text-xs sm:text-sm text-gray-600">{t("rotation_desc")}</p>
                </div>
                <div className="flex items-center gap-2 bg-white rounded-lg px-2 sm:px-3 py-1.5 shadow-sm border border-gray-100">
                  <NumberInput
                    integer
                    min={1}
                    max={300}
                    value={displayMode.rotationTime}
                    fieldId="display:rotationTime"
                    onInvalidChange={reportInvalid}
                    onValueChange={(v) => {
                      setDisplayMode((p) => ({ ...p, rotationTime: v }));
                    }}
                    className="w-12 sm:w-14 text-center text-base font-bold focus:outline-none bg-transparent text-gray-800"
                  />
                  <span className="text-sm text-gray-600">{t("sec_unit")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* === Hardware Count === */}
          <div className="rounded-2xl overflow-hidden shadow-sm">
            <SectionHeader label={t("section_hardware_count")} colorClass="bg-gray-600" />
            <div className="bg-white p-2 sm:p-3 lg:p-4 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 lg:gap-4">
              {[
                { label: t("gpu_count"), key: "gpuCount", min: 0, max: 32 },
                { label: t("npu_count"), key: "npuCount", min: 0, max: 32 },
                { label: t("cpu_count"), key: "cpuCount", min: 1, max: 32 },
              ].map(({ label, key, min, max }) => (
                <div key={key} className="flex flex-col items-start gap-2 bg-gray-50 rounded-xl p-2 sm:p-3">
                  <div className="w-full">
                    <p className="text-sm font-bold text-gray-800">{label}</p>
                    <p className="text-xs text-gray-600">
                      config.ini {{ gpuCount: "gpu_count", npuCount: "npu_count", cpuCount: "cpu_count" }[key]}
                    </p>
                  </div>
                  <div className="w-full flex items-center gap-2 bg-white rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 shadow-sm border border-gray-100">
                    <NumberInput
                      integer
                      min={min}
                      max={max}
                      value={displayMode[key]}
                      fieldId={`display:${key}`}
                      onInvalidChange={reportInvalid}
                      onValueChange={(v) => {
                        setDisplayMode((p) => ({ ...p, [key]: v }));
                      }}
                      className="w-14 sm:w-16 text-center text-sm font-bold focus:outline-none bg-transparent text-gray-800"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* === Compute + Cooling side by side === */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3 lg:gap-4">
            {/* Compute */}
            <div className="rounded-2xl overflow-hidden shadow-sm">
              <SectionHeader label={t("section_compute")} colorClass="bg-blue-600" />
              <div className="bg-blue-50/60 p-2 sm:p-3 grid grid-cols-3 gap-1.5 sm:gap-2">
                {[
                  { label: t("cpu"), key: "cpu" },
                  { label: t("gpu"), key: "gpu" },
                  { label: t("memory"), key: "memory" },
                ].map(({ label, key }) => (
                  <GridCard
                    key={key}
                    label={label}
                    stateKey={key}
                    displayMode={displayMode}
                    setDisplayMode={setDisplayMode}
                    activeClass="bg-blue-100 border border-blue-300 text-blue-800"
                  />
                ))}
              </div>
            </div>

            {/* Cooling & Chassis */}
            <div className="rounded-2xl overflow-hidden shadow-sm">
              <SectionHeader label={t("section_cooling_chassis")} colorClass="bg-teal-600" />
              <div className="bg-teal-50/60 p-2 sm:p-3 grid grid-cols-2 gap-1.5 sm:gap-2">
                {[
                  { label: t("chassis"), key: "chassis" },
                  { label: t("coolant"), key: "coolant" },
                  { label: t("coolant_detail"), key: "coolant_detail" },
                  { label: t("coolant_flow"), key: "coolant_flow" },
                  { label: t("fan_rpm"), key: "fan_rpm" },
                  { label: "NVMe", key: "nvme" },
                  { label: t("leak"), key: "leak" },
                ].map(({ label, key }) => (
                  <GridCard
                    key={key}
                    label={label}
                    stateKey={key}
                    displayMode={displayMode}
                    setDisplayMode={setDisplayMode}
                    activeClass="bg-teal-100 border border-teal-300 text-teal-800"
                  />
                ))}
              </div>
            </div>
          </div>

          {/* === Daily Graphs === */}
          <div className="rounded-2xl overflow-hidden shadow-sm">
            <SectionHeader label={t("section_daily_graphs")} colorClass="bg-violet-600" />
            <div className="bg-violet-50/60 p-2 sm:p-3 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2">
              {[
                { label: t("cpu_daily"), key: "cpu_daily" },
                { label: t("gpu_daily"), key: "gpu_daily" },
                { label: t("coolant_daily"), key: "coolant_daily" },
              ].map(({ label, key }) => (
                <GridCard
                  key={key}
                  label={label}
                  stateKey={key}
                  displayMode={displayMode}
                  setDisplayMode={setDisplayMode}
                  activeClass="bg-violet-100 border border-violet-300 text-violet-800"
                />
              ))}
            </div>
          </div>

          {/* Apply */}
          <div className="flex justify-end pt-2">
            <button
              onClick={handleDisplayMode}
              disabled={loadingState.applyDisplayConfig}
              className="inline-flex items-center justify-center h-8 px-4 sm:px-5 bg-slate-800 text-white text-xs font-bold rounded-xl hover:bg-slate-700 transition-all disabled:opacity-50"
            >
              {loadingState.applyDisplayConfig ? (
                <LoadingSpinner color={"white"} />
              ) : (
                <>
                  <CheckIcon className="w-4 h-4 mr-2" />
                  {t("apply")}
                </>
              )}
            </button>
          </div>

          {/* ══════════════════════════════════════
              Control Board
          ══════════════════════════════════════ */}
          <p className="text-sm sm:text-base font-bold uppercase tracking-wider text-gray-700 px-1 pt-3">
            {t("section_control_board")}
          </p>

          {/* === Status + Mode === */}
          <div className="rounded-2xl overflow-hidden shadow-sm">
            <SectionHeader label={t("section_pcb_status")} colorClass="bg-emerald-700" />
            <div className="bg-white p-3 sm:p-4 flex flex-wrap items-center gap-3 sm:gap-4 lg:gap-6">
              {/* PCB Modbus communication status */}
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                    cbStatus.pcb_connected ? "bg-green-400" : "bg-amber-400"
                  }`}
                />
                <span className="text-base font-semibold text-gray-800">
                  {cbStatus.pcb_connected
                    ? t("pcb_connected")
                    : cbStatus.comm_status === "timeout"
                    ? t("pcb_timeout")
                    : t("pcb_disconnected")}
                </span>
                <span className="text-sm text-gray-700 font-mono">
                  comm: {cbStatus.comm_status}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs sm:text-sm text-gray-600 uppercase tracking-wider font-bold">{t("mode")}</span>
                <label className="flex items-center gap-1.5 text-base cursor-pointer">
                  <input
                    type="radio"
                    name="cb-mode"
                    checked={pendingMode === "auto"}
                    onChange={() => setPendingMode("auto")}
                    disabled={!cbStatus.pcb_connected || modeSaving}
                  />
                  {t("auto")}
                </label>
                <label className="flex items-center gap-1.5 text-base cursor-pointer">
                  <input
                    type="radio"
                    name="cb-mode"
                    checked={pendingMode === "manual"}
                    onChange={() => setPendingMode("manual")}
                    disabled={!cbStatus.pcb_connected || modeSaving}
                  />
                  {t("manual")}
                </label>
                {(() => {
                  const dirty = pendingMode !== cbStatus.mode;
                  const enabled = dirty && cbStatus.pcb_connected && !modeSaving;
                  return (
                    <button
                      onClick={() => handleModeChange(pendingMode)}
                      disabled={!enabled}
                      className={`inline-flex items-center justify-center h-8 px-4 text-xs font-semibold rounded-lg transition-all ${
                        (dirty || modeSaving) && cbStatus.pcb_connected
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-gray-200 text-gray-700 cursor-not-allowed"
                      }`}
                    >
                      {modeSaving ? (
                        <LoadingSpinner color={"white"} />
                      ) : (
                        <>
                          <CheckIcon className="w-3.5 h-3.5 mr-1" />
                          {t("save")}
                        </>
                      )}
                    </button>
                  );
                })()}
              </div>
              {!cbStatus.pcb_connected && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1">
                  {t("pcb_unreachable_warning")}
                </p>
              )}
            </div>
          </div>

          {/* === PWM Duty (read-only) === */}
          <div className="rounded-2xl overflow-hidden shadow-sm">
            <SectionHeader label={t("section_pwm_duty")} colorClass="bg-emerald-600" />
            <div className="bg-emerald-50/60 p-2 sm:p-3 lg:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 lg:gap-4">
              <div className="bg-white rounded-xl p-2 sm:p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-2 sm:mb-3">
                  {t("pumps_label")}
                </p>
                <div className="space-y-1 sm:space-y-2">
                  {cbPwm.pump.map((duty, i) => (
                    <div key={`pump-${i}`} className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                      <span className="text-gray-700 font-mono font-bold flex-shrink-0">CH{i + 1}</span>
                      <span className="font-mono font-semibold text-gray-700 text-right flex-1">
                        {duty === null ? <span className="text-gray-300">—</span> : `${duty.toFixed(1)}%`}
                      </span>
                    </div>
                  ))}
                </div>
                {/* Estimated pump flow — based on duty + topology multiplier (config.yaml § pump). */}
                <div className="mt-2 sm:mt-3 pt-2 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-700 uppercase tracking-wider flex-shrink-0">
                    {t("estimated_flow")}
                  </span>
                  <span className="font-mono text-right">
                    {cbPwm.coolantFlowLpm === null ? (
                      <span className="text-gray-300">—</span>
                    ) : (
                      <>
                        {cbPwm.coolantFlowLpm.toFixed(1)}{" "}
                        <span className="text-gray-600">L/min</span>
                      </>
                    )}
                  </span>
                </div>
              </div>
              <div className="bg-white rounded-xl p-2 sm:p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-2 sm:mb-3">
                  {t("fans_label")}
                </p>
                <div className="space-y-1 sm:space-y-2">
                  {cbPwm.fan.map((duty, i) => (
                    <div key={`fan-${i}`} className="flex items-center justify-between w-full gap-1 sm:gap-2 text-xs sm:text-sm">
                      <span className="text-gray-700 font-mono font-bold flex-shrink-0">CH{i + 5}</span>
                      <span className="font-mono font-semibold text-gray-700">
                        {duty === null ? <span className="text-gray-300">—</span> : `${duty.toFixed(1)}%`}
                      </span>
                      <span className="font-mono text-gray-600 font-semibold text-xs sm:text-sm">
                        {cbPwm.fanRpm[i] === null || cbPwm.fanRpm[i] === undefined ? (
                          <span className="text-gray-300">—</span>
                        ) : (
                          <>
                            {cbPwm.fanRpm[i]}{" "}
                            <span className="text-xs text-gray-600">rpm</span>
                          </>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* === Manual PWM (show only in manual mode) === */}
          {cbStatus.mode === "manual" && (
            <div className="rounded-2xl overflow-hidden shadow-sm">
              <SectionHeader label={t("manual_pwm_title") || "Manual PWM Control"} colorClass="bg-emerald-600" />
              <div className="bg-white p-2 sm:p-3 lg:p-4">
                <p className="text-xs sm:text-sm text-gray-600 mb-2 sm:mb-3 lg:mb-4 font-semibold">
                  {t("manual_pwm_desc") || "Select channels and set PWM duty (0-100%)"}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3 lg:gap-4 mb-2 sm:mb-3 lg:mb-4">
                  {/* Pump Channel Selection */}
                  <div className="border border-gray-200 rounded-lg p-2 sm:p-3 bg-gray-50">
                    <h5 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                      {t("pumps_label")}
                    </h5>
                    <div className="space-y-1">
                      {cbPwm.pump.map((duty, i) => {
                        const chId = `pump-${i}`;
                        const isSelected = selectedChannels.has(chId);
                        const dutyPct = duty !== null ? duty : "—";
                        const previewDuty = isSelected && inputValue !== "" && !pwmInputInvalid ? inputValue : null;
                        return (
                          <label key={chId} className={`flex items-center gap-1 sm:gap-2 p-1.5 sm:p-2 rounded-lg cursor-pointer transition-colors text-xs ${
                            isSelected ? "bg-emerald-100 border border-emerald-300" : "hover:bg-gray-100"
                          }`}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                const newSelected = new Set(selectedChannels);
                                if (e.target.checked) {
                                  newSelected.add(chId);
                                } else {
                                  newSelected.delete(chId);
                                }
                                setSelectedChannels(newSelected);
                                // The box is disabled with no channel selected: clear it
                                // (and any invalid entry) so it is never stuck red.
                                if (newSelected.size === 0) {
                                  setInputValue("");
                                  setPwmInputKey((k) => k + 1);
                                }
                              }}
                              disabled={!cbStatus.pcb_connected}
                              className="w-3.5 h-3.5"
                            />
                            <span className="text-gray-700 font-mono font-bold flex-shrink-0">CH{i + 1}</span>
                            <span className="text-gray-600 font-semibold hidden sm:inline flex-shrink-0">Current:</span>
                            <span className="font-mono text-gray-800 text-right font-semibold">
                              {dutyPct}%
                            </span>
                            {previewDuty !== null && (
                              <>
                                <span className="text-gray-600 flex-shrink-0">→</span>
                                <span className="font-mono text-emerald-600 text-right font-semibold">
                                  {previewDuty}%
                                </span>
                              </>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fan Channel Selection */}
                  <div className="border border-gray-200 rounded-lg p-2 sm:p-3 bg-gray-50">
                    <h5 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                      {t("fans_label")}
                    </h5>
                    <div className="space-y-1">
                      {cbPwm.fan.map((duty, i) => {
                        const chId = `fan-${i}`;
                        const isSelected = selectedChannels.has(chId);
                        const dutyPct = duty !== null ? duty : "—";
                        const previewDuty = isSelected && inputValue !== "" && !pwmInputInvalid ? inputValue : null;
                        return (
                          <label key={chId} className={`flex items-center gap-1 sm:gap-2 p-1.5 sm:p-2 rounded-lg cursor-pointer transition-colors text-xs ${
                            isSelected ? "bg-emerald-100 border border-emerald-300" : "hover:bg-gray-100"
                          }`}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                const newSelected = new Set(selectedChannels);
                                if (e.target.checked) {
                                  newSelected.add(chId);
                                } else {
                                  newSelected.delete(chId);
                                }
                                setSelectedChannels(newSelected);
                                // The box is disabled with no channel selected: clear it
                                // (and any invalid entry) so it is never stuck red.
                                if (newSelected.size === 0) {
                                  setInputValue("");
                                  setPwmInputKey((k) => k + 1);
                                }
                              }}
                              disabled={!cbStatus.pcb_connected}
                              className="w-3.5 h-3.5"
                            />
                            <span className="text-gray-700 font-mono font-bold flex-shrink-0">CH{i + 5}</span>
                            <span className="text-gray-600 font-semibold hidden sm:inline flex-shrink-0">Current:</span>
                            <span className="font-mono text-gray-800 text-right font-semibold">
                              {dutyPct}%
                            </span>
                            {previewDuty !== null && (
                              <>
                                <span className="text-gray-600 flex-shrink-0">→</span>
                                <span className="font-mono text-emerald-600 text-right font-semibold">
                                  {previewDuty}%
                                </span>
                              </>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Value Input Section */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2 sm:p-3 lg:p-4 mb-2 sm:mb-3 lg:mb-4">
                  <p className="text-xs text-gray-600 mb-2">
                    <span className="font-bold">
                      {selectedChannels.size === 0 ? "Select channels to modify" : `${selectedChannels.size} channel(s) selected`}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <NumberInput
                      key={pwmInputKey}
                      integer
                      allowEmpty
                      min={0}
                      max={100}
                      value={inputValue}
                      onValueChange={setInputValue}
                      fieldId="pwm:input"
                      onInvalidChange={reportInvalid}
                      disabled={!cbStatus.pcb_connected || selectedChannels.size === 0}
                      className="flex-1 border border-emerald-300 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-mono font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:bg-gray-100 disabled:text-gray-400"
                      placeholder="0-100"
                    />
                    <span className="text-xs font-bold text-emerald-700 flex-shrink-0">%</span>
                  </div>
                </div>

                <div className="flex justify-end items-center pt-2">
                  <button
                    disabled={!cbStatus.pcb_connected || manualPwmSaving}
                    onClick={handleManualPwmSave}
                    className="inline-flex items-center justify-center h-8 px-4 sm:px-5 bg-emerald-700 text-white text-xs font-bold rounded-xl hover:bg-emerald-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {manualPwmSaving ? (
                      <LoadingSpinner color={"white"} />
                    ) : (
                      <>
                        <CheckIcon className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-1.5 sm:mr-2" />
                        {t("save")}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* === Merged Fan Curve Panel (settings + live breakdown) === */}
          {cbStatus.mode === "auto" && (
            <div className="rounded-2xl overflow-hidden shadow-sm">
              <SectionHeader label={t("fan_curve_title")} colorClass="bg-emerald-500" />
              <div className="bg-white p-2 sm:p-3 lg:p-4">
                {fanCurveLoading ? (
                  <p className="text-xs text-gray-600">{t("loading")}</p>
                ) : (
                  <>
                    <p className="text-xs text-gray-600 mb-2 sm:mb-3 lg:mb-4 font-semibold">{t("fan_curve_desc")}</p>
                    <div className="space-y-2">
                      {fanCurve.sources?.map((source) => {
                        const live = cbPwm.curve?.sources?.find((s) => s.key === source.key);
                        const isSelected = source.key === cbPwm.curve?.selected;
                        return (
                          <div
                            key={`${source.key}-${fanCurveFormKey}`}
                            className={`rounded-xl border p-2 sm:p-3 transition-colors ${
                              isSelected ? "border-emerald-400 bg-emerald-50/50" : "border-gray-200 bg-white"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="text-xs sm:text-sm font-bold text-gray-800 uppercase tracking-wider truncate">
                                {source.label}
                              </span>
                              <div className="flex items-baseline gap-1.5 flex-shrink-0">
                                <span className="font-mono text-xs sm:text-sm text-gray-600">
                                  {live?.current_temp != null ? `${live.current_temp.toFixed(1)}°C` : "—"}
                                </span>
                                <span className="text-gray-400 text-xs">→</span>
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                  {t("live_pwm_label")}
                                </span>
                                <span className="font-mono text-sm sm:text-base font-bold text-gray-800">
                                  {live?.duty != null ? `${live.duty.toFixed(1)}%` : "—"}
                                </span>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-2">
                              <MiniField
                                label={t("idle_temp_short")}
                                dotClass="bg-emerald-400"
                                value={source.min_temp}
                                disabled={!cbStatus.active}
                                onChange={(v) => updateSource(source.key, "min_temp", v)}
                                fieldId={`curve:${source.key}:min_temp`}
                                onInvalidChange={reportInvalid}
                              />
                              <MiniField
                                label={t("idle_pwm_short")}
                                dotClass="bg-emerald-400"
                                value={source.min_duty}
                                disabled={!cbStatus.active}
                                onChange={(v) => updateSource(source.key, "min_duty", v)}
                                fieldId={`curve:${source.key}:min_duty`}
                                onInvalidChange={reportInvalid}
                              />
                              <MiniField
                                label={t("warning_temp_short")}
                                dotClass="bg-rose-400"
                                value={source.max_temp}
                                disabled={!cbStatus.active}
                                onChange={(v) => updateSource(source.key, "max_temp", v)}
                                fieldId={`curve:${source.key}:max_temp`}
                                onInvalidChange={reportInvalid}
                              />
                              <MiniField
                                label={t("max_pwm_short")}
                                dotClass="bg-rose-400"
                                value={source.max_duty}
                                disabled={!cbStatus.active}
                                onChange={(v) => updateSource(source.key, "max_duty", v)}
                                fieldId={`curve:${source.key}:max_duty`}
                                onInvalidChange={reportInvalid}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex justify-end items-center gap-2 pt-2 mt-3 border-t border-gray-100">
                      <button
                        disabled={!cbStatus.active || fanCurveSaving || fanCurveResetting}
                        onClick={handleFanCurveReset}
                        title={!cbStatus.active ? t("service_inactive_tooltip") : ""}
                        className="inline-flex items-center justify-center h-8 px-4 sm:px-5 bg-white text-gray-700 text-xs font-bold rounded-xl border border-gray-300 hover:bg-gray-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {fanCurveResetting ? (
                          <LoadingSpinner color={"black"} />
                        ) : (
                          <>
                            <ArrowPathIcon className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-1.5 sm:mr-2" />
                            {t("reset_defaults")}
                          </>
                        )}
                      </button>
                      <button
                        disabled={!cbStatus.active || fanCurveSaving || fanCurveResetting}
                        onClick={handleFanCurveSave}
                        title={!cbStatus.active ? t("service_inactive_tooltip") : ""}
                        className="inline-flex items-center justify-center h-8 px-4 sm:px-5 bg-emerald-700 text-white text-xs font-bold rounded-xl hover:bg-emerald-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {fanCurveSaving ? (
                          <LoadingSpinner color={"white"} />
                        ) : (
                          <>
                            <CheckIcon className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-1.5 sm:mr-2" />
                            {t("save")}
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}


#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ISO = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const SHA = /^[a-f0-9]{64}$/i;
const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => ISO.test(str(v)) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : NaN;

export function evaluate(register, options = {}) {
  const findings = [];
  const add = (code, severity, pathName, message) => findings.push({ code, severity, path: pathName, message });
  if (!register || typeof register !== "object" || Array.isArray(register)) {
    add("REGISTER_INVALID", "BLOCKER", "$", "Expected a JSON object register.");
  }
  const data = register && typeof register === "object" ? register : {};
  if (data.schemaVersion !== 1) add("SCHEMA_VERSION_UNSUPPORTED", "BLOCKER", "schemaVersion", "schemaVersion must equal 1.");
  if (!Array.isArray(data.suppressions)) add("SUPPRESSIONS_MISSING", "BLOCKER", "suppressions", "Expected a suppressions array.");
  if (!Array.isArray(data.alerts)) add("ALERTS_MISSING", "BLOCKER", "alerts", "Expected an alerts array.");
  if (!Array.isArray(data.maintenanceWindows)) add("WINDOWS_MISSING", "BLOCKER", "maintenanceWindows", "Expected a maintenanceWindows array.");

  const alerts = arr(data.alerts);
  const windows = arr(data.maintenanceWindows);
  const suppressions = arr(data.suppressions);
  const alertById = new Map();
  alerts.forEach((a, i) => {
    const id = str(a?.id);
    if (!id) add("ALERT_ID_MISSING", "BLOCKER", `alerts[${i}].id`, "Alert requires a stable id.");
    else if (alertById.has(id)) add("ALERT_ID_DUPLICATE", "BLOCKER", `alerts[${i}].id`, `Duplicate alert id ${id}.`);
    else alertById.set(id, a);
    if (!str(a?.severity)) add("ALERT_SEVERITY_MISSING", "BLOCKER", `alerts[${i}].severity`, "Alert severity is required.");
  });
  const windowById = new Map();
  windows.forEach((w, i) => {
    const id = str(w?.id), start = date(w?.startsAt), end = date(w?.endsAt);
    if (!id) add("WINDOW_ID_MISSING", "BLOCKER", `maintenanceWindows[${i}].id`, "Maintenance window requires a stable id.");
    else if (windowById.has(id)) add("WINDOW_ID_DUPLICATE", "BLOCKER", `maintenanceWindows[${i}].id`, `Duplicate window id ${id}.`);
    else windowById.set(id, w);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      add("WINDOW_BOUNDARY_INVALID", "BLOCKER", `maintenanceWindows[${i}]`, "Window requires valid UTC startsAt and endsAt with end after start.");
    if (!str(w?.owner) || !str(w?.approver)) add("WINDOW_AUTHORITY_MISSING", "BLOCKER", `maintenanceWindows[${i}]`, "Window owner and independent approver are required.");
    if (str(w?.owner) && str(w?.owner) === str(w?.approver)) add("WINDOW_SOD_VIOLATION", "BLOCKER", `maintenanceWindows[${i}]`, "Owner and approver must be distinct.");
    if (!str(w?.changeReference)) add("WINDOW_CHANGE_REFERENCE_MISSING", "WARNING", `maintenanceWindows[${i}].changeReference`, "Record the approved change or maintenance reference.");
  });
  const suppressionIds = new Set();
  suppressions.forEach((s, i) => {
    const p = `suppressions[${i}]`;
    const id = str(s?.id), alertId = str(s?.alertId), windowId = str(s?.maintenanceWindowId);
    const start = date(s?.startsAt), end = date(s?.endsAt), expires = date(s?.expiresAt);
    if (!id) add("SUPPRESSION_ID_MISSING", "BLOCKER", `${p}.id`, "Suppression requires a stable id.");
    else if (suppressionIds.has(id)) add("SUPPRESSION_ID_DUPLICATE", "BLOCKER", `${p}.id`, `Duplicate suppression id ${id}.`);
    suppressionIds.add(id);
    if (!alertById.has(alertId)) add("SUPPRESSION_ALERT_ORPHAN", "BLOCKER", `${p}.alertId`, "Suppression references an unknown alert.");
    if (!windowById.has(windowId)) add("SUPPRESSION_WINDOW_ORPHAN", "BLOCKER", `${p}.maintenanceWindowId`, "Suppression references an unknown maintenance window.");
    if (!str(s?.owner) || !str(s?.approver)) add("SUPPRESSION_AUTHORITY_MISSING", "BLOCKER", p, "Suppression owner and approver are required.");
    if (str(s?.owner) && str(s?.owner) === str(s?.approver)) add("SUPPRESSION_SOD_VIOLATION", "BLOCKER", p, "Suppression owner and approver must be distinct.");
    if (!str(s?.reason) || !str(s?.approvalReference)) add("SUPPRESSION_RATIONALE_OR_APPROVAL_MISSING", "BLOCKER", p, "Document rationale and approval reference.");
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) add("SUPPRESSION_INTERVAL_INVALID", "BLOCKER", p, "Suppression interval must be valid UTC with end after start.");
    if (!Number.isFinite(expires) || (Number.isFinite(end) && expires < end)) add("SUPPRESSION_EXPIRY_INVALID", "BLOCKER", `${p}.expiresAt`, "Expiry must be valid UTC and not precede the suppression end.");
    const w = windowById.get(windowId);
    if (w && Number.isFinite(start) && Number.isFinite(end)) {
      const ws = date(w.startsAt), we = date(w.endsAt);
      if (start < ws || end > we) add("SUPPRESSION_OUTSIDE_WINDOW", "BLOCKER", p, "Suppression must be contained within its referenced maintenance window.");
    }
    const alert = alertById.get(alertId);
    if (alert && /critical|emergency|sev[ -]?0|sev[ -]?1/i.test(str(alert.severity)) && s?.criticalOverride !== true)
      add("CRITICAL_ALERT_SUPPRESSED", "BLOCKER", p, "Critical or emergency alerts cannot be suppressed without an explicit documented criticalOverride.");
    if (s?.criticalOverride === true && (!str(s?.overrideReason) || !str(s?.overrideApprover)))
      add("CRITICAL_OVERRIDE_UNDOCUMENTED", "BLOCKER", p, "Critical override requires separate rationale and approver.");
    if (s?.status === "active" && s?.recoveredAt) add("ACTIVE_SUPPRESSION_HAS_RECOVERY", "WARNING", p, "Active suppression also records recoveredAt; reconcile lifecycle state.");
    if (s?.status === "ended" && !Number.isFinite(date(s?.recoveredAt))) add("RECOVERY_EVIDENCE_MISSING", "WARNING", p, "Ended suppression should record recoveredAt.");
    if (!["planned", "active", "ended", "expired", "revoked"].includes(str(s?.status)))
      add("SUPPRESSION_STATUS_INVALID", "BLOCKER", `${p}.status`, "Status must be planned, active, ended, expired, or revoked.");
    if (!str(s?.recoveryEvidence)) add("RECOVERY_EVIDENCE_REFERENCE_MISSING", "WARNING", `${p}.recoveryEvidence`, "Record evidence that normal alerting resumed.");
  });
  for (let i = 0; i < suppressions.length; i++) for (let j = i + 1; j < suppressions.length; j++) {
    const a = suppressions[i], b = suppressions[j];
    if (str(a?.alertId) !== str(b?.alertId)) continue;
    const as = date(a?.startsAt), ae = date(a?.endsAt), bs = date(b?.startsAt), be = date(b?.endsAt);
    if ([as, ae, bs, be].every(Number.isFinite) && as < be && bs < ae)
      add("SUPPRESSION_OVERLAP", "WARNING", `suppressions[${i}],suppressions[${j}]`, "Overlapping suppressions target the same alert; prove the overlap is intentional and bounded.");
  }
  const blockers = findings.filter(x => x.severity === "BLOCKER").length;
  const warnings = findings.filter(x => x.severity === "WARNING").length;
  return { schemaVersion: 1, audit: "GOVERNANCE_MONITORING_EXCEPTION_SUPPRESSION_MAINTENANCE_WINDOW_AUDIT", status: blockers ? "BLOCKED" : "PASS", summary: { suppressionCount: suppressions.length, alertCount: alerts.length, maintenanceWindowCount: windows.length, blockerCount: blockers, warningCount: warnings }, findings, mutated: false, missingCount: 0 };
}

function safePath(value) {
  const resolved = path.resolve(ROOT, value);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("Input/output path must remain inside repository root.");
  return resolved;
}
function selfTest() {
  const fixture = { schemaVersion: 1, alerts: [{ id: "a1", severity: "high" }], maintenanceWindows: [{ id: "w1", startsAt: "2027-01-01T00:00:00Z", endsAt: "2027-01-01T03:00:00Z", owner: "ops", approver: "security", changeReference: "CHG-1" }], suppressions: [{ id: "s1", alertId: "a1", maintenanceWindowId: "w1", startsAt: "2027-01-01T01:00:00Z", endsAt: "2027-01-01T02:00:00Z", expiresAt: "2027-01-01T02:00:00Z", owner: "ops", approver: "security", reason: "planned maintenance", approvalReference: "APR-1", status: "ended", recoveredAt: "2027-01-01T02:00:05Z", recoveryEvidence: "EV-1" }] };
  const pass = evaluate(fixture).status === "PASS";
  const bad = structuredClone(fixture); bad.suppressions[0].maintenanceWindowId = "missing";
  const blocked = evaluate(bad).status === "BLOCKED";
  if (!pass || !blocked) throw new Error("Phase250 self-test failed.");
  process.stdout.write(JSON.stringify({ status: "PASS", cases: 2 }) + "\n");
}
if (process.argv.includes("--self-test")) selfTest();
else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), input = args[args.indexOf("--input") + 1], outputIndex = args.indexOf("--output");
  if (!input) { process.stderr.write("Usage: node scripts/phase250-governance-suppression-window-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exit(2); }
  try {
    const result = evaluate(JSON.parse(fs.readFileSync(safePath(input), "utf8")));
    const json = JSON.stringify(result, null, 2) + "\n";
    if (outputIndex >= 0 && args[outputIndex + 1]) fs.writeFileSync(safePath(args[outputIndex + 1]), json);
    else process.stdout.write(json);
    if (result.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error.message || error) + "\n"); process.exit(2); }
}

#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const present = v => typeof v === "string" && v.trim().length > 0;
const validDate = v => Number.isFinite(Date.parse(v));
function add(issues, code, severity, message, ref) { issues.push({ code, severity, message, ...(ref ? { ref } : {}) }); }
export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  const systems = Array.isArray(input.systems) ? input.systems : [];
  const baselines = Array.isArray(input.baselines) ? input.baselines : [];
  const changes = Array.isArray(input.changes) ? input.changes : [];
  const drift = Array.isArray(input.driftFindings) ? input.driftFindings : [];
  if (!systems.length) add(issues, "SYSTEM_INVENTORY_EMPTY", "critical", "No managed systems were supplied.");
  if (!baselines.length) add(issues, "BASELINE_REGISTER_EMPTY", "high", "No approved configuration baselines were supplied.");
  const systemIds = new Set();
  for (const s of systems) {
    if (!present(s?.id)) { add(issues, "SYSTEM_ID_MISSING", "high", "System lacks a stable identifier."); continue; }
    if (systemIds.has(s.id)) add(issues, "SYSTEM_ID_DUPLICATE", "high", "System identifier is duplicated.", s.id);
    systemIds.add(s.id);
    if (!present(s.owner)) add(issues, "SYSTEM_OWNER_MISSING", "high", "System has no accountable owner.", s.id);
    if (!present(s.environment)) add(issues, "SYSTEM_ENVIRONMENT_MISSING", "medium", "System environment is not identified.", s.id);
  }
  const baselineIds = new Set();
  for (const b of baselines) {
    if (!present(b?.id)) { add(issues, "BASELINE_ID_MISSING", "high", "Configuration baseline lacks a stable identifier."); continue; }
    if (baselineIds.has(b.id)) add(issues, "BASELINE_ID_DUPLICATE", "high", "Baseline identifier is duplicated.", b.id);
    baselineIds.add(b.id);
    if (!systemIds.has(b.systemId)) add(issues, "BASELINE_SYSTEM_UNKNOWN", "high", "Baseline references an unknown system.", b.id);
    if (!present(b.version) || !present(b.approver) || !validDate(b.approvedAt)) add(issues, "BASELINE_APPROVAL_INCOMPLETE", "high", "Baseline version, approver, or approval date is missing.", b.id);
    if (!present(b.evidenceRef)) add(issues, "BASELINE_EVIDENCE_MISSING", "high", "Baseline lacks configuration evidence reference.", b.id);
    if (b.reviewDueAt && validDate(b.reviewDueAt) && Date.parse(b.reviewDueAt) < at.getTime()) add(issues, "BASELINE_REVIEW_OVERDUE", "high", "Configuration baseline review is overdue.", b.id);
  }
  const changeIds = new Set();
  for (const c of changes) {
    if (!present(c?.id)) { add(issues, "CHANGE_ID_MISSING", "high", "Change record lacks a stable identifier."); continue; }
    if (changeIds.has(c.id)) add(issues, "CHANGE_ID_DUPLICATE", "high", "Change identifier is duplicated.", c.id);
    changeIds.add(c.id);
    if (!systemIds.has(c.systemId)) add(issues, "CHANGE_SYSTEM_UNKNOWN", "high", "Change references an unknown system.", c.id);
    if (!present(c.requester) || !present(c.approver) || !validDate(c.approvedAt)) add(issues, "CHANGE_APPROVAL_INCOMPLETE", "high", "Change lacks requester, approver, or approval timestamp.", c.id);
    if (c.emergency === true && (!present(c.postReviewOwner) || !validDate(c.postReviewDueAt))) add(issues, "EMERGENCY_CHANGE_REVIEW_MISSING", "high", "Emergency change lacks post-implementation review ownership or due date.", c.id);
    if (c.status === "implemented" && !present(c.validationEvidenceRef)) add(issues, "CHANGE_VALIDATION_MISSING", "high", "Implemented change lacks validation evidence.", c.id);
    if (c.status === "failed" && !present(c.rollbackEvidenceRef)) add(issues, "CHANGE_ROLLBACK_EVIDENCE_MISSING", "high", "Failed change lacks rollback evidence.", c.id);
  }
  for (const d of drift) {
    if (!systemIds.has(d?.systemId)) add(issues, "DRIFT_SYSTEM_UNKNOWN", "high", "Drift finding references an unknown system.", d?.id);
    if (!present(d?.detectedAt)) add(issues, "DRIFT_TIMESTAMP_MISSING", "medium", "Configuration drift finding lacks detection timestamp.", d?.id);
    if (d?.status !== "resolved" && (!present(d?.owner) || !validDate(d?.dueAt))) add(issues, "DRIFT_REMEDIATION_UNOWNED", "high", "Open drift finding lacks owner or due date.", d?.id);
    if (d?.status !== "resolved" && validDate(d?.dueAt) && Date.parse(d.dueAt) < at.getTime()) add(issues, "DRIFT_REMEDIATION_OVERDUE", "high", "Configuration drift remediation is overdue.", d?.id);
    if (d?.status === "resolved" && !present(d?.resolutionEvidenceRef)) add(issues, "DRIFT_CLOSURE_UNVERIFIED", "medium", "Resolved drift finding lacks closure evidence.", d?.id);
    if (d?.risk === "critical" && d?.status !== "resolved" && d?.riskAccepted !== true) add(issues, "CRITICAL_DRIFT_UNACCEPTED", "critical", "Critical configuration drift remains unresolved without explicit risk acceptance.", d?.id);
  }
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { systems: systems.length, baselines: baselines.length, changes: changes.length, driftFindings: drift.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const fixture = { systems: [{ id: "sys1", owner: "ops", environment: "production" }], baselines: [{ id: "base1", systemId: "sys1", version: "v1", approver: "security", approvedAt: "2026-12-01T00:00:00Z", evidenceRef: "baseline/1", reviewDueAt: "2027-02-01T00:00:00Z" }], changes: [{ id: "chg1", systemId: "sys1", requester: "engineer", approver: "lead", approvedAt: "2026-12-30T00:00:00Z", status: "implemented", validationEvidenceRef: "validation/1" }], driftFindings: [] };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ systems: [{ id: "sys2", owner: "ops" }], baselines: [], driftFindings: [{ id: "d1", systemId: "sys2", risk: "critical", status: "open" }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "CRITICAL_DRIFT_UNACCEPTED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase275-governance-configuration-baseline-change-drift-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

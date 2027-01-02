#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const present = v => typeof v === "string" && v.trim().length > 0;
const dateOk = v => Number.isFinite(Date.parse(v));
const add = (issues, code, severity, message, ref) => issues.push({ code, severity, message, ...(ref ? { ref } : {}) });
export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  const processes = Array.isArray(input.processes) ? input.processes : [];
  const impacts = Array.isArray(input.impactAssessments) ? input.impactAssessments : [];
  const dependencies = Array.isArray(input.dependencies) ? input.dependencies : [];
  const actions = Array.isArray(input.correctiveActions) ? input.correctiveActions : [];
  if (!processes.length) add(issues, "PROCESS_REGISTER_EMPTY", "critical", "No business process inventory was supplied.");
  const ids = new Set();
  for (const p of processes) {
    if (!present(p?.id)) { add(issues, "PROCESS_ID_MISSING", "high", "Business process lacks a stable identifier."); continue; }
    if (ids.has(p.id)) add(issues, "PROCESS_ID_DUPLICATE", "high", "Business process identifier is duplicated.", p.id);
    ids.add(p.id);
    if (!present(p.owner) || !present(p.businessUnit)) add(issues, "PROCESS_ACCOUNTABILITY_MISSING", "high", "Process owner or business unit is missing.", p.id);
    if (!present(p.description) || !present(p.criticality)) add(issues, "PROCESS_CLASSIFICATION_MISSING", "high", "Process description or criticality classification is missing.", p.id);
    if (p.criticality === "critical" && (!present(p.recoveryTier) || !present(p.biaRef))) add(issues, "CRITICAL_PROCESS_RECOVERY_MAPPING_MISSING", "high", "Critical process lacks recovery tier or BIA reference.", p.id);
    if (!dateOk(p.lastReviewedAt) || !Number.isFinite(Number(p.reviewIntervalDays)) || Number(p.reviewIntervalDays) <= 0) add(issues, "PROCESS_REVIEW_SCHEDULE_MISSING", "medium", "Process review date or valid review interval is missing.", p.id);
    else if (Date.parse(p.lastReviewedAt) + Number(p.reviewIntervalDays) * 86400000 < at.getTime()) add(issues, "PROCESS_REVIEW_OVERDUE", "high", "Process classification review is overdue.", p.id);
  }
  const impactIds = new Set();
  for (const b of impacts) {
    if (!present(b?.id)) { add(issues, "BIA_ID_MISSING", "high", "Impact assessment lacks a stable identifier."); continue; }
    if (impactIds.has(b.id)) add(issues, "BIA_ID_DUPLICATE", "high", "Impact assessment identifier is duplicated.", b.id);
    impactIds.add(b.id);
    if (!ids.has(b.processId)) add(issues, "BIA_PROCESS_UNKNOWN", "high", "Impact assessment references an unknown process.", b.id);
    if (!present(b.assessor) || !present(b.approver) || !dateOk(b.assessedAt) || !dateOk(b.approvedAt)) add(issues, "BIA_APPROVAL_TRACE_MISSING", "high", "Assessment lacks assessor, approver, or dated approval evidence.", b.id);
    if (!Array.isArray(b.impactCategories) || b.impactCategories.length === 0 || b.impactCategories.some(x => !present(x))) add(issues, "BIA_IMPACT_CATEGORIES_MISSING", "high", "Assessment has no documented impact categories.", b.id);
    if (!Number.isFinite(Number(b.maximumTolerableDisruptionHours)) || Number(b.maximumTolerableDisruptionHours) <= 0) add(issues, "MTPD_INVALID", "high", "Maximum tolerable period of disruption is missing or invalid.", b.id);
    if (!Number.isFinite(Number(b.rtoHours)) || Number(b.rtoHours) <= 0 || !Number.isFinite(Number(b.rpoHours)) || Number(b.rpoHours) < 0) add(issues, "BIA_RECOVERY_TARGET_INVALID", "high", "BIA RTO/RPO targets are missing or invalid.", b.id);
    if (Number.isFinite(Number(b.rtoHours)) && Number.isFinite(Number(b.maximumTolerableDisruptionHours)) && Number(b.rtoHours) > Number(b.maximumTolerableDisruptionHours)) add(issues, "RTO_EXCEEDS_TOLERABLE_DISRUPTION", "critical", "RTO exceeds the documented maximum tolerable disruption.", b.id);
    if (!present(b.recoveryPriority)) add(issues, "RECOVERY_PRIORITY_MISSING", "high", "Assessment lacks an explicit recovery priority.", b.id);
    if (b.reviewDueAt && dateOk(b.reviewDueAt) && Date.parse(b.reviewDueAt) < at.getTime()) add(issues, "BIA_REVIEW_OVERDUE", "high", "Impact assessment review is overdue.", b.id);
    if (b.changeTriggerReviewRequired === true && b.changeTriggerReviewed !== true) add(issues, "BIA_CHANGE_TRIGGER_UNREVIEWED", "high", "A material change trigger has not received a documented BIA review.", b.id);
    if (b.approvedRtoHours != null && Number(b.rtoHours) > Number(b.approvedRtoHours)) add(issues, "BIA_RTO_APPROVAL_MISMATCH", "high", "Current RTO exceeds the approved recovery target.", b.id);
    if (b.approvedRpoHours != null && Number(b.rpoHours) > Number(b.approvedRpoHours)) add(issues, "BIA_RPO_APPROVAL_MISMATCH", "high", "Current RPO exceeds the approved recovery target.", b.id);
  }
  for (const d of dependencies) {
    if (!present(d?.id) || !present(d?.processId) || !present(d?.dependencyName)) add(issues, "BIA_DEPENDENCY_INCOMPLETE", "high", "Dependency lacks identifier, process, or dependency name.", d?.id);
    if (!ids.has(d?.processId)) add(issues, "BIA_DEPENDENCY_PROCESS_UNKNOWN", "high", "Dependency references an unknown process.", d?.id);
    if (d?.critical === true && (!present(d?.impactIfUnavailable) || !present(d?.contingencyRef))) add(issues, "CRITICAL_DEPENDENCY_IMPACT_UNASSESSED", "high", "Critical dependency lacks outage impact or contingency evidence.", d?.id);
    if (d?.direction && !["upstream", "downstream", "both"].includes(d.direction)) add(issues, "DEPENDENCY_DIRECTION_INVALID", "medium", "Dependency direction must be upstream, downstream, or both.", d?.id);
  }
  for (const a of actions) {
    if (!present(a?.id) || !present(a?.owner) || !present(a?.status)) add(issues, "BIA_ACTION_INCOMPLETE", "high", "BIA corrective action lacks identifier, owner, or status.", a?.id);
    if (a?.status !== "closed" && dateOk(a?.dueAt) && Date.parse(a.dueAt) < at.getTime()) add(issues, "BIA_ACTION_OVERDUE", "high", "BIA corrective action is overdue.", a?.id);
    if (a?.status === "closed" && !present(a?.closureEvidenceRef)) add(issues, "BIA_ACTION_CLOSURE_EVIDENCE_MISSING", "medium", "Closed BIA action lacks closure evidence.", a?.id);
  }
  for (const p of processes) if (present(p?.biaRef) && !impactIds.has(p.biaRef)) add(issues, "PROCESS_BIA_REFERENCE_UNKNOWN", "high", "Process references an unknown impact assessment.", p.id);
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { processes: processes.length, impactAssessments: impacts.length, dependencies: dependencies.length, correctiveActions: actions.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const goodInput = {
    processes: [{ id: "proc-1", owner: "operations", businessUnit: "platform", description: "Core service", criticality: "critical", recoveryTier: "tier-1", biaRef: "bia-1", lastReviewedAt: "2026-12-01T00:00:00Z", reviewIntervalDays: 365 }],
    impactAssessments: [{ id: "bia-1", processId: "proc-1", assessor: "analyst", approver: "owner", assessedAt: "2026-12-01T00:00:00Z", approvedAt: "2026-12-02T00:00:00Z", impactCategories: ["operational", "financial"], maximumTolerableDisruptionHours: 24, rtoHours: 4, rpoHours: 1, recoveryPriority: "P1", reviewDueAt: "2027-12-01T00:00:00Z", approvedRtoHours: 4, approvedRpoHours: 1 }],
    dependencies: [{ id: "dep-1", processId: "proc-1", dependencyName: "identity", critical: true, impactIfUnavailable: "service unavailable", contingencyRef: "plan/1", direction: "upstream" }],
    correctiveActions: [{ id: "act-1", owner: "risk", status: "closed", closureEvidenceRef: "evidence/1" }]
  };
  const good = evaluate(goodInput, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ processes: [{ id: "proc-x", owner: "ops", businessUnit: "core", description: "Critical", criticality: "critical", recoveryTier: "tier-1", biaRef: "bia-x" }], impactAssessments: [{ id: "bia-x", processId: "proc-x", assessor: "a", approver: "b", assessedAt: "2026-12-01", approvedAt: "2026-12-01", impactCategories: ["operational"], maximumTolerableDisruptionHours: 2, rtoHours: 5, rpoHours: 1, recoveryPriority: "P1" }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "RTO_EXCEEDS_TOLERABLE_DISRUPTION")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase280-governance-business-impact-analysis-criticality-prioritization-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

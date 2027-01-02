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
  const services = Array.isArray(input.services) ? input.services : [];
  const objectives = Array.isArray(input.continuityObjectives) ? input.continuityObjectives : [];
  const exercises = Array.isArray(input.exercises) ? input.exercises : [];
  const dependencies = Array.isArray(input.dependencies) ? input.dependencies : [];
  const actions = Array.isArray(input.correctiveActions) ? input.correctiveActions : [];
  if (!services.length) add(issues, "SERVICE_REGISTER_EMPTY", "critical", "No service continuity records were supplied.");
  const serviceIds = new Set();
  for (const s of services) {
    if (!present(s?.id)) { add(issues, "SERVICE_ID_MISSING", "high", "Service lacks a stable identifier."); continue; }
    if (serviceIds.has(s.id)) add(issues, "SERVICE_ID_DUPLICATE", "high", "Service identifier is duplicated.", s.id);
    serviceIds.add(s.id);
    if (!present(s.owner) || !present(s.criticality)) add(issues, "SERVICE_OWNERSHIP_CRITICALITY_MISSING", "high", "Service owner or criticality is missing.", s.id);
    if (s.criticality === "critical" && !present(s.recoveryPlanRef)) add(issues, "CRITICAL_SERVICE_PLAN_MISSING", "critical", "Critical service lacks recovery-plan evidence.", s.id);
    if (s.criticality === "critical" && !present(s.businessImpactAssessmentRef)) add(issues, "CRITICAL_SERVICE_BIA_MISSING", "high", "Critical service lacks business-impact assessment evidence.", s.id);
  }
  const objectiveIds = new Set();
  for (const o of objectives) {
    if (!present(o?.id)) { add(issues, "OBJECTIVE_ID_MISSING", "high", "Continuity objective lacks a stable identifier."); continue; }
    if (objectiveIds.has(o.id)) add(issues, "OBJECTIVE_ID_DUPLICATE", "high", "Continuity objective identifier is duplicated.", o.id);
    objectiveIds.add(o.id);
    if (!serviceIds.has(o.serviceId)) add(issues, "OBJECTIVE_SERVICE_UNKNOWN", "high", "Continuity objective references an unknown service.", o.id);
    if (!Number.isFinite(Number(o.rtoMinutes)) || Number(o.rtoMinutes) <= 0 || !Number.isFinite(Number(o.rpoMinutes)) || Number(o.rpoMinutes) < 0) add(issues, "RECOVERY_OBJECTIVE_INVALID", "high", "RTO/RPO values are missing or invalid.", o.id);
    if (!present(o.approver) || !validDate(o.approvedAt)) add(issues, "RECOVERY_OBJECTIVE_APPROVAL_MISSING", "high", "Recovery objective lacks approval identity or timestamp.", o.id);
    if (o.measuredRtoMinutes != null && Number(o.measuredRtoMinutes) > Number(o.rtoMinutes)) add(issues, "RTO_TARGET_BREACHED", "high", "Measured recovery time exceeded the approved RTO.", o.id);
    if (o.measuredRpoMinutes != null && Number(o.measuredRpoMinutes) > Number(o.rpoMinutes)) add(issues, "RPO_TARGET_BREACHED", "high", "Measured recovery point exceeded the approved RPO.", o.id);
  }
  for (const e of exercises) {
    if (!present(e?.id) || !present(e?.serviceId)) add(issues, "EXERCISE_RECORD_INCOMPLETE", "high", "Exercise lacks identifier or service link.", e?.id);
    if (!serviceIds.has(e?.serviceId)) add(issues, "EXERCISE_SERVICE_UNKNOWN", "high", "Exercise references an unknown service.", e?.id);
    if (!validDate(e?.completedAt) || !present(e?.scenario)) add(issues, "EXERCISE_SCOPE_DATE_MISSING", "high", "Exercise lacks scenario or completion date.", e?.id);
    if (e?.outcome === "failed" || e?.outcome === "partial") if (!present(e?.findingsRef)) add(issues, "EXERCISE_FINDINGS_MISSING", "high", "Failed/partial exercise lacks findings evidence.", e?.id);
    if (e?.criticalService === true && e?.outcome !== "passed") add(issues, "CRITICAL_EXERCISE_NOT_PASSED", "critical", "Critical service exercise did not pass.", e?.id);
    if (e?.criticalService === true && !present(e?.evidenceRef)) add(issues, "CRITICAL_EXERCISE_EVIDENCE_MISSING", "high", "Critical service exercise lacks evidence reference.", e?.id);
  }
  for (const d of dependencies) {
    if (!present(d?.id) || !present(d?.serviceId) || !present(d?.dependencyName)) add(issues, "DEPENDENCY_RECORD_INCOMPLETE", "high", "Dependency lacks identifier, service link, or name.", d?.id);
    if (!serviceIds.has(d?.serviceId)) add(issues, "DEPENDENCY_SERVICE_UNKNOWN", "high", "Dependency references an unknown service.", d?.id);
    if (d?.critical === true && !present(d?.contingencyRef)) add(issues, "CRITICAL_DEPENDENCY_CONTINGENCY_MISSING", "high", "Critical dependency lacks contingency evidence.", d?.id);
    if (d?.singlePointOfFailure === true && d?.riskAccepted !== true) add(issues, "SINGLE_POINT_OF_FAILURE_UNACCEPTED", "high", "Single point of failure lacks explicit risk acceptance.", d?.id);
  }
  for (const a of actions) {
    if (!present(a?.id) || !present(a?.owner) || !present(a?.status)) add(issues, "CORRECTIVE_ACTION_INCOMPLETE", "high", "Corrective action lacks identifier, owner, or status.", a?.id);
    if (a?.status !== "closed" && validDate(a?.dueAt) && Date.parse(a.dueAt) < at.getTime()) add(issues, "CORRECTIVE_ACTION_OVERDUE", "high", "Continuity corrective action is overdue.", a?.id);
    if (a?.status === "closed" && !present(a?.effectivenessEvidenceRef)) add(issues, "CORRECTIVE_ACTION_EFFECTIVENESS_MISSING", "medium", "Closed corrective action lacks effectiveness evidence.", a?.id);
  }
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { services: services.length, continuityObjectives: objectives.length, exercises: exercises.length, dependencies: dependencies.length, correctiveActions: actions.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const fixture = { services: [{ id: "svc1", owner: "ops", criticality: "critical", recoveryPlanRef: "plan/1", businessImpactAssessmentRef: "bia/1" }], continuityObjectives: [{ id: "obj1", serviceId: "svc1", rtoMinutes: 120, rpoMinutes: 30, approver: "risk-owner", approvedAt: "2026-12-01T00:00:00Z", measuredRtoMinutes: 90, measuredRpoMinutes: 15 }], exercises: [{ id: "ex1", serviceId: "svc1", completedAt: "2026-12-15T00:00:00Z", scenario: "regional outage", outcome: "passed", criticalService: true, evidenceRef: "exercise/1" }], dependencies: [{ id: "dep1", serviceId: "svc1", dependencyName: "identity", critical: true, contingencyRef: "contingency/1" }], correctiveActions: [{ id: "ca1", owner: "ops", status: "closed", effectivenessEvidenceRef: "effectiveness/1" }] };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ services: [{ id: "svc2", owner: "ops", criticality: "critical" }], continuityObjectives: [], exercises: [{ id: "ex2", serviceId: "svc2", completedAt: "2026-12-01T00:00:00Z", scenario: "outage", outcome: "failed", criticalService: true }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "CRITICAL_EXERCISE_NOT_PASSED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase279-governance-business-continuity-recovery-exercise-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

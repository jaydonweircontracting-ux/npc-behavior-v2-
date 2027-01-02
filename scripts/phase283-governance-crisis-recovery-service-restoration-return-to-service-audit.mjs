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
  const recoveries = Array.isArray(input.recoveries) ? input.recoveries : [];
  const services = Array.isArray(input.services) ? input.services : [];
  const validations = Array.isArray(input.restorationValidations) ? input.restorationValidations : [];
  const approvals = Array.isArray(input.returnToServiceApprovals) ? input.returnToServiceApprovals : [];
  const communications = Array.isArray(input.stakeholderUpdates) ? input.stakeholderUpdates : [];
  const actions = Array.isArray(input.correctiveActions) ? input.correctiveActions : [];
  if (!recoveries.length) add(issues, "RECOVERY_REGISTER_EMPTY", "critical", "No service recovery records were supplied.");
  const recoveryIds = new Set();
  for (const r of recoveries) {
    if (!present(r?.id)) { add(issues, "RECOVERY_ID_MISSING", "high", "Recovery record lacks a stable identifier."); continue; }
    if (recoveryIds.has(r.id)) add(issues, "RECOVERY_ID_DUPLICATE", "high", "Recovery identifier is duplicated.", r.id);
    recoveryIds.add(r.id);
    if (!present(r.incidentId) || !present(r.recoveryLead) || !present(r.status) || !dateOk(r.startedAt)) add(issues, "RECOVERY_OWNERSHIP_STATUS_INCOMPLETE", "high", "Recovery record lacks incident link, lead, status, or start date.", r.id);
    if (r.status === "completed" && (!dateOk(r.completedAt) || !present(r.completionEvidenceRef))) add(issues, "RECOVERY_COMPLETION_EVIDENCE_MISSING", "high", "Completed recovery lacks completion date or evidence.", r.id);
    if (r.status !== "completed" && dateOk(r.dueAt) && Date.parse(r.dueAt) < at.getTime()) add(issues, "RECOVERY_OVERDUE", "high", "Recovery remains open beyond its due date.", r.id);
    if (r.critical === true && r.status === "completed" && r.postRecoveryReviewRequired === true && !present(r.postRecoveryReviewRef)) add(issues, "POST_RECOVERY_REVIEW_MISSING", "high", "Critical recovery lacks required post-recovery review evidence.", r.id);
  }
  const serviceIds = new Set();
  for (const s of services) {
    if (!present(s?.id)) { add(issues, "RESTORED_SERVICE_ID_MISSING", "high", "Restored service lacks a stable identifier."); continue; }
    if (serviceIds.has(s.id)) add(issues, "RESTORED_SERVICE_ID_DUPLICATE", "high", "Restored service identifier is duplicated.", s.id);
    serviceIds.add(s.id);
    if (!present(s.recoveryId) || !recoveryIds.has(s.recoveryId)) add(issues, "RESTORED_SERVICE_RECOVERY_UNKNOWN", "high", "Restored service references an unknown recovery record.", s.id);
    if (!present(s.serviceOwner) || !present(s.restorationState)) add(issues, "RESTORATION_STATE_INCOMPLETE", "high", "Restored service lacks owner or restoration state.", s.id);
    if (s.critical === true && s.restorationState === "restored" && !present(s.validationId)) add(issues, "CRITICAL_SERVICE_VALIDATION_LINK_MISSING", "high", "Critical restored service lacks a validation link.", s.id);
  }
  const validationIds = new Set();
  for (const v of validations) {
    if (!present(v?.id)) { add(issues, "RESTORATION_VALIDATION_ID_MISSING", "high", "Restoration validation lacks a stable identifier."); continue; }
    if (validationIds.has(v.id)) add(issues, "RESTORATION_VALIDATION_DUPLICATE", "high", "Restoration validation identifier is duplicated.", v.id);
    validationIds.add(v.id);
    if (!serviceIds.has(v.serviceId)) add(issues, "VALIDATION_SERVICE_UNKNOWN", "high", "Validation references an unknown restored service.", v.id);
    if (!present(v.validator) || !dateOk(v.validatedAt) || !present(v.testScope) || !present(v.outcome) || !present(v.evidenceRef)) add(issues, "RESTORATION_VALIDATION_INCOMPLETE", "high", "Validation lacks validator, date, scope, outcome, or evidence.", v.id);
    if (v.criticalService === true && v.outcome !== "passed") add(issues, "CRITICAL_RESTORATION_VALIDATION_FAILED", "critical", "Critical service restoration validation did not pass.", v.id);
    if (v.outcome === "failed" && !present(v.findingsRef)) add(issues, "RESTORATION_VALIDATION_FINDINGS_MISSING", "high", "Failed validation lacks findings evidence.", v.id);
  }
  for (const s of services) if (present(s?.validationId) && !validationIds.has(s.validationId)) add(issues, "SERVICE_VALIDATION_UNKNOWN", "high", "Service references an unknown restoration validation.", s.id);
  for (const a of approvals) {
    if (!present(a?.id) || !present(a?.serviceId) || !serviceIds.has(a?.serviceId)) add(issues, "RETURN_APPROVAL_LINK_INVALID", "high", "Return-to-service approval lacks identifier or valid service link.", a?.id);
    if (!present(a.approver) || !present(a.authorityRef) || !dateOk(a.approvedAt)) add(issues, "RETURN_APPROVAL_AUTHORITY_MISSING", "high", "Return-to-service approval lacks approver, authority, or timestamp.", a?.id);
    if (!present(a.validationRef) || !validationIds.has(a.validationRef)) add(issues, "RETURN_APPROVAL_VALIDATION_MISSING", "high", "Return-to-service approval lacks a known validation reference.", a?.id);
    if (a.emergencyException === true && !present(a.exceptionRationaleRef)) add(issues, "RETURN_EXCEPTION_RATIONALE_MISSING", "high", "Emergency return exception lacks documented rationale.", a?.id);
  }
  for (const c of communications) {
    if (!present(c?.id) || !present(c?.incidentId) || !present(c?.audience) || !dateOk(c?.sentAt)) add(issues, "RECOVERY_COMMUNICATION_INCOMPLETE", "medium", "Recovery update lacks identifier, incident, audience, or timestamp.", c?.id);
    if (!present(c?.messageEvidenceRef)) add(issues, "RECOVERY_COMMUNICATION_EVIDENCE_MISSING", "medium", "Recovery update lacks message evidence reference.", c?.id);
  }
  for (const a of actions) {
    if (!present(a?.id) || !present(a?.owner) || !present(a?.status)) add(issues, "RESTORATION_ACTION_INCOMPLETE", "high", "Restoration corrective action lacks identifier, owner, or status.", a?.id);
    if (a?.status !== "closed" && dateOk(a?.dueAt) && Date.parse(a.dueAt) < at.getTime()) add(issues, "RESTORATION_ACTION_OVERDUE", "high", "Restoration corrective action is overdue.", a?.id);
    if (a?.status === "closed" && !present(a?.closureEvidenceRef)) add(issues, "RESTORATION_ACTION_CLOSURE_EVIDENCE_MISSING", "medium", "Closed restoration action lacks closure evidence.", a?.id);
  }
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { recoveries: recoveries.length, services: services.length, restorationValidations: validations.length, returnToServiceApprovals: approvals.length, stakeholderUpdates: communications.length, correctiveActions: actions.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const fixture = {
    recoveries: [{ id: "rec-1", incidentId: "inc-1", recoveryLead: "ops-lead", status: "completed", startedAt: "2026-12-20T00:00:00Z", completedAt: "2026-12-20T04:00:00Z", completionEvidenceRef: "completion/1", critical: true, postRecoveryReviewRequired: true, postRecoveryReviewRef: "review/1" }],
    services: [{ id: "svc-1", recoveryId: "rec-1", serviceOwner: "platform", restorationState: "restored", critical: true, validationId: "val-1" }],
    restorationValidations: [{ id: "val-1", serviceId: "svc-1", validator: "qa", validatedAt: "2026-12-20T04:30:00Z", testScope: "smoke and integrity", outcome: "passed", evidenceRef: "validation/1", criticalService: true }],
    returnToServiceApprovals: [{ id: "approval-1", serviceId: "svc-1", approver: "service-owner", authorityRef: "authority/1", approvedAt: "2026-12-20T05:00:00Z", validationRef: "val-1" }],
    stakeholderUpdates: [{ id: "update-1", incidentId: "inc-1", audience: "customers", sentAt: "2026-12-20T05:10:00Z", messageEvidenceRef: "message/1" }],
    correctiveActions: [{ id: "action-1", owner: "ops", status: "closed", closureEvidenceRef: "closure/1" }]
  };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ recoveries: [{ id: "rec-x", incidentId: "inc-x", recoveryLead: "ops", status: "completed", startedAt: "2026-12-01", completedAt: "2026-12-02", completionEvidenceRef: "done" }], services: [{ id: "svc-x", recoveryId: "rec-x", serviceOwner: "ops", restorationState: "restored", critical: true, validationId: "val-x" }], restorationValidations: [{ id: "val-x", serviceId: "svc-x", validator: "qa", validatedAt: "2026-12-02", testScope: "smoke", outcome: "failed", evidenceRef: "failed", findingsRef: "findings", criticalService: true }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "CRITICAL_RESTORATION_VALIDATION_FAILED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase283-governance-crisis-recovery-service-restoration-return-to-service-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

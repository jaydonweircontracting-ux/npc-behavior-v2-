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
  const plans = Array.isArray(input.crisisPlans) ? input.crisisPlans : [];
  const roles = Array.isArray(input.responseRoles) ? input.responseRoles : [];
  const channels = Array.isArray(input.communicationChannels) ? input.communicationChannels : [];
  const exercises = Array.isArray(input.communicationExercises) ? input.communicationExercises : [];
  const actions = Array.isArray(input.correctiveActions) ? input.correctiveActions : [];
  if (!plans.length) add(issues, "CRISIS_PLAN_REGISTER_EMPTY", "critical", "No crisis communication plans were supplied.");
  const planIds = new Set();
  for (const p of plans) {
    if (!present(p?.id)) { add(issues, "CRISIS_PLAN_ID_MISSING", "high", "Crisis plan lacks a stable identifier."); continue; }
    if (planIds.has(p.id)) add(issues, "CRISIS_PLAN_ID_DUPLICATE", "high", "Crisis plan identifier is duplicated.", p.id);
    planIds.add(p.id);
    if (!present(p.owner) || !present(p.scope) || !present(p.approver) || !dateOk(p.approvedAt)) add(issues, "CRISIS_PLAN_GOVERNANCE_INCOMPLETE", "high", "Plan lacks scope, owner, approver, or dated approval.", p.id);
    if (!Array.isArray(p.audienceGroups) || p.audienceGroups.length === 0) add(issues, "CRISIS_AUDIENCE_MAP_MISSING", "high", "Plan has no defined stakeholder/audience groups.", p.id);
    if (!present(p.escalationCriteriaRef) || !present(p.messageApprovalProcessRef)) add(issues, "CRISIS_ESCALATION_OR_APPROVAL_MISSING", "high", "Plan lacks escalation criteria or message approval process.", p.id);
    if (!dateOk(p.lastReviewedAt) || !Number.isFinite(Number(p.reviewIntervalDays)) || Number(p.reviewIntervalDays) <= 0) add(issues, "CRISIS_PLAN_REVIEW_SCHEDULE_MISSING", "medium", "Plan review date or interval is missing.", p.id);
    else if (Date.parse(p.lastReviewedAt) + Number(p.reviewIntervalDays) * 86400000 < at.getTime()) add(issues, "CRISIS_PLAN_REVIEW_OVERDUE", "high", "Crisis plan review is overdue.", p.id);
    if (p.regulatoryNotificationRequired === true && !present(p.notificationDecisionProcedureRef)) add(issues, "REGULATORY_NOTIFICATION_PROCEDURE_MISSING", "high", "Plan lacks a documented procedure for assessing regulatory notification duties.", p.id);
  }
  const roleIds = new Set();
  for (const r of roles) {
    if (!present(r?.id)) { add(issues, "RESPONSE_ROLE_ID_MISSING", "high", "Response role lacks a stable identifier."); continue; }
    if (roleIds.has(r.id)) add(issues, "RESPONSE_ROLE_DUPLICATE", "high", "Response role identifier is duplicated.", r.id);
    roleIds.add(r.id);
    if (!present(r.roleName) || !present(r.primaryOwner) || !present(r.backupOwner)) add(issues, "RESPONSE_ROLE_COVERAGE_INCOMPLETE", "high", "Response role lacks named primary or backup coverage.", r.id);
    if (!present(r.authorityRef)) add(issues, "RESPONSE_ROLE_AUTHORITY_MISSING", "medium", "Response role lacks documented authority reference.", r.id);
  }
  for (const c of channels) {
    if (!present(c?.id) || !present(c?.channelName) || !present(c?.owner)) add(issues, "COMMUNICATION_CHANNEL_INCOMPLETE", "high", "Channel lacks identifier, name, or owner.", c?.id);
    if (c?.critical === true && (!present(c?.fallbackChannelRef) || !present(c?.availabilityEvidenceRef))) add(issues, "CRITICAL_CHANNEL_FALLBACK_MISSING", "high", "Critical channel lacks fallback or availability evidence.", c?.id);
    if (c?.testedAt && !dateOk(c.testedAt)) add(issues, "CHANNEL_TEST_DATE_INVALID", "medium", "Channel test date is invalid.", c?.id);
    if (c?.critical === true && (!dateOk(c?.testedAt) || (c?.testIntervalDays && Date.parse(c.testedAt) + Number(c.testIntervalDays) * 86400000 < at.getTime()))) add(issues, "CRITICAL_CHANNEL_TEST_OVERDUE", "high", "Critical communication channel has no current test evidence.", c?.id);
  }
  for (const e of exercises) {
    if (!present(e?.id) || !present(e?.planId) || !dateOk(e?.completedAt) || !present(e?.scenario)) add(issues, "COMMUNICATION_EXERCISE_INCOMPLETE", "high", "Exercise lacks identifier, plan link, date, or scenario.", e?.id);
    if (!planIds.has(e?.planId)) add(issues, "COMMUNICATION_EXERCISE_PLAN_UNKNOWN", "high", "Exercise references an unknown crisis plan.", e?.id);
    if (!present(e?.outcome) || !present(e?.evidenceRef)) add(issues, "COMMUNICATION_EXERCISE_EVIDENCE_MISSING", "high", "Exercise lacks outcome or evidence reference.", e?.id);
    if (["failed", "partial"].includes(e?.outcome) && !present(e?.findingsRef)) add(issues, "COMMUNICATION_EXERCISE_FINDINGS_MISSING", "high", "Failed/partial exercise lacks findings record.", e?.id);
    if (e?.criticalPlan === true && e?.outcome !== "passed") add(issues, "CRITICAL_COMMUNICATION_EXERCISE_FAILED", "critical", "Critical plan communication exercise did not pass.", e?.id);
  }
  for (const a of actions) {
    if (!present(a?.id) || !present(a?.owner) || !present(a?.status)) add(issues, "CRISIS_ACTION_INCOMPLETE", "high", "Crisis communication corrective action lacks identifier, owner, or status.", a?.id);
    if (a?.status !== "closed" && dateOk(a?.dueAt) && Date.parse(a.dueAt) < at.getTime()) add(issues, "CRISIS_ACTION_OVERDUE", "high", "Crisis communication corrective action is overdue.", a?.id);
    if (a?.status === "closed" && !present(a?.closureEvidenceRef)) add(issues, "CRISIS_ACTION_CLOSURE_EVIDENCE_MISSING", "medium", "Closed corrective action lacks closure evidence.", a?.id);
  }
  for (const e of exercises) if (present(e?.planId) && !planIds.has(e.planId)) add(issues, "EXERCISE_PLAN_LINK_INVALID", "high", "Exercise plan reference does not resolve.", e.id);
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { crisisPlans: plans.length, responseRoles: roles.length, communicationChannels: channels.length, communicationExercises: exercises.length, correctiveActions: actions.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const goodInput = {
    crisisPlans: [{ id: "plan-1", owner: "continuity", scope: "service outage", approver: "executive", approvedAt: "2026-12-01T00:00:00Z", audienceGroups: ["staff", "customers"], escalationCriteriaRef: "criteria/1", messageApprovalProcessRef: "approval/1", lastReviewedAt: "2026-12-01T00:00:00Z", reviewIntervalDays: 365, regulatoryNotificationRequired: true, notificationDecisionProcedureRef: "procedure/1" }],
    responseRoles: [{ id: "role-1", roleName: "incident lead", primaryOwner: "owner-a", backupOwner: "owner-b", authorityRef: "authority/1" }],
    communicationChannels: [{ id: "channel-1", channelName: "status page", owner: "comms", critical: true, fallbackChannelRef: "channel-2", availabilityEvidenceRef: "uptime/1", testedAt: "2026-12-20T00:00:00Z", testIntervalDays: 90 }],
    communicationExercises: [{ id: "exercise-1", planId: "plan-1", completedAt: "2026-12-20T00:00:00Z", scenario: "regional outage", outcome: "passed", evidenceRef: "exercise/1", criticalPlan: true }],
    correctiveActions: [{ id: "action-1", owner: "comms", status: "closed", closureEvidenceRef: "closure/1" }]
  };
  const good = evaluate(goodInput, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ crisisPlans: [{ id: "plan-x", owner: "ops", scope: "outage", approver: "exec", approvedAt: "2026-12-01", audienceGroups: ["staff"], escalationCriteriaRef: "criteria", messageApprovalProcessRef: "approval", lastReviewedAt: "2026-12-01", reviewIntervalDays: 365 }], communicationExercises: [{ id: "exercise-x", planId: "plan-x", completedAt: "2026-12-20", scenario: "outage", outcome: "failed", evidenceRef: "evidence", criticalPlan: true }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "CRITICAL_COMMUNICATION_EXERCISE_FAILED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase281-governance-crisis-communications-stakeholder-notification-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

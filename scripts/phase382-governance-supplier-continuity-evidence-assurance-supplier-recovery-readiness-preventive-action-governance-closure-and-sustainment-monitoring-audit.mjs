#!/usr/bin/env node
/**
 * Phase 382 — Preventive Action Governance Closure and Sustainment Monitoring
 * Deterministic, read-only metadata audit. Does not authenticate evidence or
 * execute controls; it evaluates supplied register fields only.
 */
import fs from "node:fs";

const iso = v => v == null || v === "" ? null : (Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null);
const arr = v => Array.isArray(v) ? v : [];
const str = v => typeof v === "string" ? v.trim() : "";
const add = (issues, severity, code, recordId, message) => issues.push({severity, code, recordId: recordId || null, message});

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new Error("nowValue must be a valid date");
  const issues = [];
  const actions = arr(input?.actions);
  const reviews = arr(input?.monitoringReviews);
  const risks = arr(input?.residualRisks);
  const seen = new Set();
  for (const action of actions) {
    const id = str(action?.id);
    if (!id) add(issues, "BLOCKER", "ACTION_ID_MISSING", null, "Preventive action has no stable identifier.");
    else if (seen.has(id)) add(issues, "BLOCKER", "ACTION_ID_DUPLICATE", id, "Preventive action identifier is duplicated.");
    else seen.add(id);
    if (!str(action?.rootCauseId)) add(issues, "REVIEW", "ROOT_CAUSE_LINK_MISSING", id, "Action is not linked to a root-cause record.");
    if (!str(action?.owner)) add(issues, "BLOCKER", "SUSTAINMENT_OWNER_MISSING", id, "No accountable sustainment owner is recorded.");
    if (!iso(action?.closedAt)) add(issues, "REVIEW", "CLOSURE_DATE_INVALID", id, "Closure date is missing or invalid.");
    if (!str(action?.closureApprovedBy) || !iso(action?.closureApprovedAt)) add(issues, "BLOCKER", "CLOSURE_AUTHORIZATION_INCOMPLETE", id, "Closure approver and valid approval timestamp are both required.");
    if (!str(action?.closureEvidenceRef)) add(issues, "REVIEW", "CLOSURE_EVIDENCE_MISSING", id, "Closure evidence reference is absent.");
    if (!str(action?.residualRiskDecision) || !["accepted","mitigated","transferred","open"].includes(action.residualRiskDecision)) add(issues, "REVIEW", "RESIDUAL_RISK_DISPOSITION_MISSING", id, "Residual-risk disposition is absent or outside accepted/mitigated/transferred/open.");
    if (action?.residualRiskDecision === "accepted" && (!str(action?.riskAcceptedBy) || !iso(action?.riskAcceptanceExpiresAt))) add(issues, "BLOCKER", "RISK_ACCEPTANCE_UNCONTROLLED", id, "Accepted residual risk lacks an accountable approver or expiry.");
    const cadence = Number(action?.monitoringCadenceDays);
    if (!Number.isInteger(cadence) || cadence <= 0) add(issues, "REVIEW", "MONITORING_CADENCE_INVALID", id, "A positive whole-day monitoring cadence is required.");
    const start = Date.parse(action?.sustainmentStartAt || action?.closedAt || "");
    if (Number.isFinite(start) && Number.isInteger(cadence) && cadence > 0) {
      const due = start + cadence * 86400000;
      if (due < now && !arr(action?.monitoringReviewIds).length) add(issues, "REVIEW", "FIRST_MONITORING_REVIEW_OVERDUE", id, "The first scheduled monitoring review is overdue and none is linked.");
    }
    if (action?.reopenTriggerDefined !== true) add(issues, "REVIEW", "REOPEN_TRIGGER_UNDEFINED", id, "No explicit recurrence, control-failure, or threshold trigger is recorded.");
    if (!str(action?.retentionPolicyRef)) add(issues, "REVIEW", "RETENTION_POLICY_MISSING", id, "Evidence retention policy reference is absent.");
  }
  const actionById = new Map(actions.map(a => [str(a?.id), a]));
  const reviewIds = new Set();
  for (const review of reviews) {
    const id = str(review?.id);
    if (!id || reviewIds.has(id)) add(issues, "BLOCKER", "MONITORING_REVIEW_ID_INVALID", id, "Monitoring review ID is missing or duplicated.");
    reviewIds.add(id);
    const actionId = str(review?.actionId);
    if (!actionById.has(actionId)) add(issues, "BLOCKER", "ORPHAN_MONITORING_REVIEW", id, "Monitoring review references an unknown action.");
    if (!iso(review?.reviewedAt)) add(issues, "REVIEW", "REVIEW_DATE_INVALID", id, "Monitoring review date is missing or invalid.");
    if (!str(review?.reviewer)) add(issues, "REVIEW", "REVIEWER_MISSING", id, "Monitoring review has no named reviewer.");
    if (!str(review?.controlTestEvidenceRef)) add(issues, "REVIEW", "CONTROL_TEST_EVIDENCE_MISSING", id, "No control-test evidence reference is recorded.");
    if (!["effective","ineffective","inconclusive"].includes(review?.effectiveness)) add(issues, "REVIEW", "EFFECTIVENESS_UNASSESSED", id, "Effectiveness must be effective, ineffective, or inconclusive.");
    if (review?.effectiveness === "ineffective" && review?.reopened !== true && !str(review?.replacementActionId)) add(issues, "BLOCKER", "FAILED_ACTION_NOT_REOPENED", id, "Ineffective sustainment review has neither reopened the action nor linked a replacement.");
  }
  for (const risk of risks) {
    const id = str(risk?.id);
    if (!str(risk?.owner)) add(issues, "REVIEW", "RESIDUAL_RISK_OWNER_MISSING", id, "Residual risk has no owner.");
    if (!iso(risk?.nextReviewAt)) add(issues, "REVIEW", "RESIDUAL_RISK_REVIEW_DATE_MISSING", id, "Residual risk has no valid next review date.");
    else if (Date.parse(risk.nextReviewAt) < now && risk?.status !== "closed") add(issues, "BLOCKER", "RESIDUAL_RISK_REVIEW_OVERDUE", id, "Open residual risk is past its next review date.");
    if (risk?.status !== "closed" && !str(risk?.decisionRef)) add(issues, "REVIEW", "RESIDUAL_RISK_DECISION_REF_MISSING", id, "Open residual risk lacks a decision reference.");
  }
  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const status = blockers ? "BLOCKED" : issues.length ? "REVIEW" : "PASS";
  return {
    schemaVersion: 1, phase: 382,
    audit: "preventive-action-governance-closure-and-sustainment-monitoring",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status, issues,
    summary: { actions: actions.length, monitoringReviews: reviews.length, residualRisks: risks.length, blockers, reviews: issues.length - blockers },
    limitations: ["Checks register metadata and declared references only.", "Does not inspect evidence contents, verify approvals, test controls, or prove sustained effectiveness."]
  };
}

function selfTest() {
  const empty = evaluate({});
  if (empty.status !== "PASS" || empty.mutated !== false) throw new Error("empty-register test failed");
  const bad = evaluate({actions:[{id:"A1", residualRiskDecision:"accepted"}], monitoringReviews:[{id:"R1",actionId:"MISSING",effectiveness:"ineffective"}], residualRisks:[{id:"RR1",status:"open",nextReviewAt:"2026-01-01"}]});
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "FAILED_ACTION_NOT_REOPENED") || !bad.issues.some(x => x.code === "ORPHAN_MONITORING_REVIEW")) throw new Error("failure-detection test failed");
  return {passed:2};
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); process.exit(0); }
  const inputAt = args.indexOf("--input");
  if (inputAt < 0 || !args[inputAt + 1]) { console.error("Usage: node phase382-...mjs --input register.json [--output report.json] [--self-test]"); process.exit(2); }
  const report = evaluate(JSON.parse(fs.readFileSync(args[inputAt + 1], "utf8")));
  const outputAt = args.indexOf("--output");
  const json = JSON.stringify(report, null, 2) + "\n";
  if (outputAt >= 0 && args[outputAt + 1]) fs.writeFileSync(args[outputAt + 1], json);
  else process.stdout.write(json);
  process.exit(report.status === "BLOCKED" ? 2 : report.status === "REVIEW" ? 1 : 0);
}

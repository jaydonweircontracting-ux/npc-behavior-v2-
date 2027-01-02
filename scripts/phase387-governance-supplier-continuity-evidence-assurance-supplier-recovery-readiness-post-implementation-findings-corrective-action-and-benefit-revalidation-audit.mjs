#!/usr/bin/env node
/**
 * Phase 387 — Post-Implementation Findings, Corrective Action Governance,
 * and Benefit Revalidation. Read-only deterministic register audit.
 */
import fs from "node:fs";

const date = value => {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const textValue = value => typeof value === "string" && value.trim().length > 0;
const list = value => Array.isArray(value) ? value : [];
const issue = (issues, severity, code, path, message) =>
  issues.push({ severity, code, path, message });

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = date(nowValue);
  if (now === null) throw new Error("nowValue must be a valid date");
  const issues = [];
  if (!Array.isArray(input?.findings)) {
    issue(issues, "BLOCKER", "FINDINGS_REGISTER_MISSING", "findings", "A findings array is required.");
  }
  const findings = list(input?.findings);
  const ids = new Set();
  const actions = new Set();
  const counts = { findings: findings.length, overdueActions: 0, closedWithoutEvidence: 0,
    ineffectiveClosures: 0, independenceGaps: 0, benefitRevalidationsDue: 0,
    blockers: 0, reviews: 0 };

  for (let i = 0; i < findings.length; i++) {
    const f = findings[i] ?? {};
    const p = `findings[${i}]`;
    if (!textValue(f.id)) issue(issues, "BLOCKER", "FINDING_ID_MISSING", p + ".id", "Finding requires a stable identifier.");
    else if (ids.has(f.id)) issue(issues, "BLOCKER", "FINDING_ID_DUPLICATE", p + ".id", "Finding identifier is duplicated.");
    else ids.add(f.id);

    if (!["critical", "high", "medium", "low"].includes(f.severity))
      issue(issues, "REVIEW", "SEVERITY_INVALID", p + ".severity", "Severity must be critical, high, medium, or low.");
    if (!["open", "contained", "action-in-progress", "pending-validation", "closed", "accepted"].includes(f.status))
      issue(issues, "REVIEW", "FINDING_STATUS_INVALID", p + ".status", "Finding status is missing or unsupported.");
    if (!textValue(f.rootCauseRef))
      issue(issues, "REVIEW", "ROOT_CAUSE_LINK_MISSING", p + ".rootCauseRef", "Finding is not linked to a documented root-cause reference.");

    const action = f.correctiveAction;
    if (!action || typeof action !== "object") {
      issue(issues, "REVIEW", "CORRECTIVE_ACTION_MISSING", p + ".correctiveAction", "No corrective action record is attached.");
      continue;
    }
    if (!textValue(action.id)) issue(issues, "BLOCKER", "ACTION_ID_MISSING", p + ".correctiveAction.id", "Corrective action requires a stable identifier.");
    else if (actions.has(action.id)) issue(issues, "BLOCKER", "ACTION_ID_DUPLICATE", p + ".correctiveAction.id", "Corrective action identifier is duplicated.");
    else actions.add(action.id);
    if (!textValue(action.owner)) issue(issues, "REVIEW", "ACTION_OWNER_MISSING", p + ".correctiveAction.owner", "Corrective action has no accountable owner.");
    const due = date(action.dueAt);
    if (due === null) issue(issues, "REVIEW", "ACTION_DUE_DATE_INVALID", p + ".correctiveAction.dueAt", "Corrective action needs a valid due date.");
    else if (due < now && !["closed", "cancelled"].includes(action.status)) {
      counts.overdueActions++;
      issue(issues, "REVIEW", "ACTION_OVERDUE", p + ".correctiveAction.dueAt", "Corrective action is overdue and remains unresolved.");
    }
    if (!["planned", "in-progress", "pending-validation", "closed", "cancelled"].includes(action.status))
      issue(issues, "REVIEW", "ACTION_STATUS_INVALID", p + ".correctiveAction.status", "Corrective action status is missing or unsupported.");

    const closed = f.status === "closed" || action.status === "closed";
    if (closed && !textValue(action.closureEvidence)) {
      counts.closedWithoutEvidence++;
      issue(issues, "BLOCKER", "CLOSURE_EVIDENCE_MISSING", p + ".correctiveAction.closureEvidence", "A closed finding/action has no closure evidence reference.");
    }
    if (closed && !action.effectivenessReview) {
      issue(issues, "REVIEW", "EFFECTIVENESS_REVIEW_MISSING", p + ".correctiveAction.effectivenessReview", "Closure has no documented effectiveness review.");
    }
    const review = action.effectivenessReview;
    if (review) {
      if (!textValue(review.reviewer) || review.independent !== true) {
        counts.independenceGaps++;
        issue(issues, "REVIEW", "INDEPENDENCE_NOT_ESTABLISHED", p + ".correctiveAction.effectivenessReview", "Effectiveness reviewer is missing or not recorded as independent.");
      }
      if (!["effective", "partially-effective", "ineffective"].includes(review.outcome))
        issue(issues, "REVIEW", "EFFECTIVENESS_OUTCOME_INVALID", p + ".correctiveAction.effectivenessReview.outcome", "Effectiveness outcome is missing or invalid.");
      if (!date(review.reviewedAt)) issue(issues, "REVIEW", "EFFECTIVENESS_DATE_INVALID", p + ".correctiveAction.effectivenessReview.reviewedAt", "Effectiveness review needs a valid date.");
      if (!textValue(review.evidence)) issue(issues, "REVIEW", "EFFECTIVENESS_EVIDENCE_MISSING", p + ".correctiveAction.effectivenessReview.evidence", "Effectiveness review has no evidence reference.");
      if (review.outcome === "ineffective") {
        counts.ineffectiveClosures++;
        issue(issues, "BLOCKER", "CORRECTIVE_ACTION_INEFFECTIVE", p + ".correctiveAction.effectivenessReview.outcome", "Ineffective action must be reopened or replaced; closure is not assurance.");
      }
      if (review.outcome === "partially-effective")
        issue(issues, "REVIEW", "PARTIAL_EFFECTIVENESS", p + ".correctiveAction.effectivenessReview.outcome", "Residual gap requires an owned follow-up action.");
    }

    const revalidation = f.benefitRevalidation;
    if (revalidation?.required === true) {
      const completedAt = date(revalidation.completedAt);
      if (completedAt === null || completedAt > now || !textValue(revalidation.evidence)) {
        counts.benefitRevalidationsDue++;
        issue(issues, "REVIEW", "BENEFIT_REVALIDATION_INCOMPLETE", p + ".benefitRevalidation", "Required benefit revalidation is incomplete, future-dated, or lacks evidence.");
      }
      if (!["confirmed", "not-confirmed", "inconclusive"].includes(revalidation.outcome))
        issue(issues, "REVIEW", "BENEFIT_REVALIDATION_OUTCOME_MISSING", p + ".benefitRevalidation.outcome", "Required benefit revalidation needs an explicit outcome.");
      if (revalidation.outcome === "not-confirmed")
        issue(issues, "BLOCKER", "BENEFIT_NOT_RECONFIRMED", p + ".benefitRevalidation.outcome", "Expected benefit was not reconfirmed; corrective governance review is required.");
    }
    if (f.status === "accepted" && !textValue(f.riskAcceptanceRef))
      issue(issues, "REVIEW", "RISK_ACCEPTANCE_UNSUPPORTED", p + ".riskAcceptanceRef", "Accepted finding lacks a documented risk-acceptance reference.");
  }

  counts.blockers = issues.filter(x => x.severity === "BLOCKER").length;
  counts.reviews = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1, phase: 387,
    audit: "post-implementation-findings-corrective-action-benefit-revalidation",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status: counts.blockers ? "BLOCKED" : counts.reviews ? "REVIEW" : "PASS",
    summary: counts, issues
  };
}

function selfTest() {
  const valid = { findings: [{
    id:"F-1", severity:"high", status:"closed", rootCauseRef:"RC-1",
    correctiveAction:{ id:"CA-1", owner:"Control owner", dueAt:"2026-12-01", status:"closed",
      closureEvidence:"EV-1", effectivenessReview:{ reviewer:"Independent reviewer", independent:true,
        outcome:"effective", reviewedAt:"2026-12-15", evidence:"EV-2" } },
    benefitRevalidation:{ required:true, completedAt:"2026-12-20", evidence:"EV-3", outcome:"confirmed" }
  }] };
  const good = evaluate(valid).status === "PASS";
  const bad = evaluate({ findings:[{ id:"F-2", severity:"critical", status:"closed",
    correctiveAction:{ id:"CA-2", status:"closed", dueAt:"2026-01-01",
      effectivenessReview:{ reviewer:"Owner", independent:false, outcome:"ineffective", reviewedAt:"2026-01-02" } },
    benefitRevalidation:{ required:true, outcome:"not-confirmed" } }] });
  if (!good || bad.status !== "BLOCKED" || bad.summary.ineffectiveClosures !== 1)
    throw new Error("Phase 387 self-test failed");
  return { pass:true, cases:2 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); return; }
  const at = args.indexOf("--input");
  if (at < 0 || !args[at + 1]) throw new Error("Usage: node phase387...mjs --input findings.json [--output report.json] [--self-test]");
  const report = evaluate(JSON.parse(fs.readFileSync(args[at + 1], "utf8")));
  const json = JSON.stringify(report, null, 2) + "\n";
  const out = args.indexOf("--output");
  if (out >= 0 && args[out + 1]) fs.writeFileSync(args[out + 1], json);
  else process.stdout.write(json);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) main();

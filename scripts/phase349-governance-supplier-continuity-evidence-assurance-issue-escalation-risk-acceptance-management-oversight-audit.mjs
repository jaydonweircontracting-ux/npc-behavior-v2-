#!/usr/bin/env node
/**
 * Phase 349 — Supplier continuity issue escalation, risk acceptance and management oversight.
 * Read-only register metadata audit. Does not validate underlying evidence or make risk decisions.
 */
import fs from "node:fs";

const DAY = 86400000;
const text = v => typeof v === "string" ? v.trim() : "";
const date = v => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const arr = v => Array.isArray(v) ? v : [];
const issue = (issues, severity, code, path, message) => issues.push({ severity, code, path, message });

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = date(nowValue);
  if (now === null) throw new Error("nowValue must be a valid date");
  const issues = [];
  const escalations = arr(input?.escalations);
  const acceptances = arr(input?.riskAcceptances);
  const reviews = arr(input?.oversightReviews);
  const escalationIds = new Set();
  const acceptanceIds = new Set();
  const reviewIds = new Set();
  const escalationById = new Map();

  escalations.forEach((e, i) => {
    const p = `escalations[${i}]`;
    const id = text(e?.id);
    if (!id) issue(issues, "BLOCKER", "ESCALATION_ID_MISSING", p, "Escalation record requires a stable id.");
    else if (escalationIds.has(id)) issue(issues, "BLOCKER", "ESCALATION_ID_DUPLICATE", p, `Duplicate escalation id: ${id}.`);
    else { escalationIds.add(id); escalationById.set(id, e); }
    if (!text(e?.issueId)) issue(issues, "BLOCKER", "ISSUE_LINK_MISSING", p, "Escalation must reference its source issue.");
    if (!text(e?.owner)) issue(issues, "REVIEW", "ESCALATION_OWNER_MISSING", p, "Assign an accountable escalation owner.");
    if (!text(e?.level)) issue(issues, "REVIEW", "ESCALATION_LEVEL_MISSING", p, "Record the escalation level or destination.");
    const raised = date(e?.raisedAt);
    if (e?.raisedAt && raised === null) issue(issues, "REVIEW", "ESCALATION_DATE_INVALID", p, "raisedAt is not a valid date.");
    if (e?.dueAt) {
      const due = date(e.dueAt);
      if (due === null) issue(issues, "REVIEW", "ESCALATION_DUE_INVALID", p, "dueAt is not a valid date.");
      else if (due < now && !["resolved", "closed"].includes(text(e?.status).toLowerCase()))
        issue(issues, "BLOCKER", "ESCALATION_OVERDUE", p, "Open escalation is past its due date.");
    }
    if (!text(e?.status)) issue(issues, "REVIEW", "ESCALATION_STATUS_MISSING", p, "Record the current escalation status.");
    if (["resolved", "closed"].includes(text(e?.status).toLowerCase()) && !text(e?.resolutionEvidenceRef))
      issue(issues, "REVIEW", "ESCALATION_CLOSURE_EVIDENCE_MISSING", p, "Closed escalation lacks a resolution evidence reference.");
    if (e?.managementNotified === false && ["critical", "high", "urgent"].includes(text(e?.severity).toLowerCase()))
      issue(issues, "BLOCKER", "URGENT_ESCALATION_NOT_NOTIFIED", p, "High-priority escalation is explicitly marked as not notified to management.");
  });

  acceptances.forEach((a, i) => {
    const p = `riskAcceptances[${i}]`;
    const id = text(a?.id);
    if (!id) issue(issues, "BLOCKER", "ACCEPTANCE_ID_MISSING", p, "Risk acceptance requires a stable id.");
    else if (acceptanceIds.has(id)) issue(issues, "BLOCKER", "ACCEPTANCE_ID_DUPLICATE", p, `Duplicate risk acceptance id: ${id}.`);
    else acceptanceIds.add(id);
    if (!text(a?.riskId)) issue(issues, "BLOCKER", "ACCEPTED_RISK_MISSING", p, "Risk acceptance must identify the accepted risk.");
    if (!text(a?.acceptedBy)) issue(issues, "BLOCKER", "ACCEPTOR_MISSING", p, "Name the accountable risk acceptor.");
    if (!text(a?.authorityBasis)) issue(issues, "BLOCKER", "ACCEPTANCE_AUTHORITY_MISSING", p, "Record the authority or delegation basis.");
    const acceptedAt = date(a?.acceptedAt);
    if (!a?.acceptedAt || acceptedAt === null) issue(issues, "REVIEW", "ACCEPTANCE_DATE_MISSING_OR_INVALID", p, "Record a valid acceptance date.");
    if (!a?.expiresAt || date(a.expiresAt) === null) issue(issues, "BLOCKER", "ACCEPTANCE_EXPIRY_MISSING_OR_INVALID", p, "Risk acceptance must have a valid expiry date.");
    else if (date(a.expiresAt) < now) issue(issues, "BLOCKER", "RISK_ACCEPTANCE_EXPIRED", p, "Risk acceptance has expired and requires reassessment or renewal.");
    if (!text(a?.rationale)) issue(issues, "REVIEW", "ACCEPTANCE_RATIONALE_MISSING", p, "Document the rationale and residual exposure.");
    if (!text(a?.reviewDate) || date(a.reviewDate) === null) issue(issues, "REVIEW", "ACCEPTANCE_REVIEW_DATE_MISSING", p, "Set a valid next review date.");
    else if (date(a.reviewDate) < now) issue(issues, "BLOCKER", "ACCEPTANCE_REVIEW_OVERDUE", p, "Risk acceptance review date is overdue.");
    if (!text(a?.conditions)) issue(issues, "REVIEW", "ACCEPTANCE_CONDITIONS_MISSING", p, "Record any conditions, safeguards or compensating controls.");
  });

  reviews.forEach((r, i) => {
    const p = `oversightReviews[${i}]`;
    const id = text(r?.id);
    if (!id) issue(issues, "BLOCKER", "OVERSIGHT_ID_MISSING", p, "Management oversight review requires a stable id.");
    else if (reviewIds.has(id)) issue(issues, "BLOCKER", "OVERSIGHT_ID_DUPLICATE", p, `Duplicate oversight review id: ${id}.`);
    else reviewIds.add(id);
    if (!text(r?.reviewer)) issue(issues, "REVIEW", "OVERSIGHT_REVIEWER_MISSING", p, "Identify the management reviewer.");
    if (!text(r?.reviewedAt) || date(r.reviewedAt) === null) issue(issues, "REVIEW", "OVERSIGHT_DATE_MISSING", p, "Record a valid review date.");
    if (!text(r?.scope)) issue(issues, "REVIEW", "OVERSIGHT_SCOPE_MISSING", p, "Describe the suppliers, risks and escalations reviewed.");
    if (!text(r?.decision)) issue(issues, "REVIEW", "OVERSIGHT_DECISION_MISSING", p, "Record the management decision or disposition.");
    if (!text(r?.minutesRef) && !text(r?.decisionEvidenceRef)) issue(issues, "REVIEW", "OVERSIGHT_EVIDENCE_MISSING", p, "Provide minutes or a decision evidence reference.");
    if (r?.actionsRequired === true && !text(r?.actionRegisterRef)) issue(issues, "REVIEW", "OVERSIGHT_ACTIONS_UNLINKED", p, "Actions required by management are not linked to an action register.");
  });

  const acceptanceRiskIds = new Set(acceptances.map(a => text(a?.riskId)).filter(Boolean));
  escalations.forEach((e, i) => {
    if (e?.riskAcceptanceRequired === true && !acceptanceRiskIds.has(text(e?.riskId)))
      issue(issues, "BLOCKER", "REQUIRED_RISK_ACCEPTANCE_ABSENT", `escalations[${i}]`, "Escalation indicates risk acceptance is required but no acceptance record references the risk.");
  });

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviewsCount = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1, phase: 349,
    audit: "supplier-continuity-issue-escalation-risk-acceptance-management-oversight",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviewsCount ? "REVIEW" : "PASS",
    summary: { escalations: escalations.length, riskAcceptances: acceptances.length, oversightReviews: reviews.length, blockers, reviewItems: reviewsCount },
    issues
  };
}

function runSelfTest() {
  const clean = evaluate({ escalations: [], riskAcceptances: [], oversightReviews: [] });
  if (clean.status !== "PASS" || clean.mutated !== false) throw new Error("empty-register self-test failed");
  const bad = evaluate({ riskAcceptances: [{ id: "ra1", riskId: "r1", acceptedBy: "A", authorityBasis: "delegation", acceptedAt: "2026-01-01", expiresAt: "2026-01-02", reviewDate: "2026-01-01" }] });
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "RISK_ACCEPTANCE_EXPIRED")) throw new Error("expired-acceptance self-test failed");
  return { passed: 2 };
}

function main(argv) {
  if (argv.includes("--self-test")) { process.stdout.write(JSON.stringify(runSelfTest(), null, 2) + "\n"); return; }
  const inputIndex = argv.indexOf("--input");
  if (inputIndex < 0 || !argv[inputIndex + 1]) throw new Error("Usage: node phase349...mjs --input <register.json> [--output <report.json>] [--self-test]");
  const input = JSON.parse(fs.readFileSync(argv[inputIndex + 1], "utf8"));
  const report = evaluate(input);
  const outputIndex = argv.indexOf("--output");
  const serialized = JSON.stringify(report, null, 2) + "\n";
  if (outputIndex >= 0 && argv[outputIndex + 1]) fs.writeFileSync(argv[outputIndex + 1], serialized);
  else process.stdout.write(serialized);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) main(process.argv.slice(2));

#!/usr/bin/env node
/**
 * Phase 375 — Supplier Recovery Readiness Escalation and Risk Acceptance Oversight
 * Read-only metadata audit. It does not contact suppliers or validate evidence contents.
 */
import fs from "node:fs";

const DAY = 86400000;
const dateMs = value => {
  if (typeof value !== "string" || !value.trim()) return NaN;
  return Date.parse(value);
};
const present = value => value !== undefined && value !== null && String(value).trim() !== "";
const issue = (issues, severity, code, path, message) => issues.push({ severity, code, path, message });

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const issues = [];
  const now = dateMs(nowValue);
  if (!Number.isFinite(now)) throw new Error("nowValue must be a valid ISO date");
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    issue(issues, "BLOCKER", "INVALID_REGISTER", "$", "Input must be a register object.");
  }
  const data = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const policies = Array.isArray(data.escalationPolicies) ? data.escalationPolicies : [];
  const cases = Array.isArray(data.riskAcceptances) ? data.riskAcceptances : [];
  const findings = Array.isArray(data.criticalFindings) ? data.criticalFindings : [];
  const reviews = Array.isArray(data.oversightReviews) ? data.oversightReviews : [];
  const policyById = new Map();

  policies.forEach((p, i) => {
    const path = `escalationPolicies[${i}]`;
    if (!present(p?.id)) issue(issues, "BLOCKER", "POLICY_ID_MISSING", path, "Escalation policy requires an id.");
    else if (policyById.has(p.id)) issue(issues, "BLOCKER", "POLICY_ID_DUPLICATE", path, "Escalation policy id is duplicated.");
    else policyById.set(p.id, p);
    for (const field of ["trigger", "threshold", "accountableOwner", "escalationTarget", "responseDueAt", "reviewCadence"]) {
      if (!present(p?.[field])) issue(issues, "REVIEW", "POLICY_FIELD_MISSING", `${path}.${field}`, `Policy field ${field} is missing.`);
    }
    if (present(p?.responseDueAt) && !Number.isFinite(dateMs(p.responseDueAt))) {
      issue(issues, "BLOCKER", "POLICY_DUE_DATE_INVALID", `${path}.responseDueAt`, "Response due date is invalid.");
    } else if (present(p?.responseDueAt) && dateMs(p.responseDueAt) < now && p.status !== "closed") {
      issue(issues, "BLOCKER", "ESCALATION_OVERDUE", path, "Escalation response due date has passed while policy is not closed.");
    }
    if (p?.status === "closed" && !present(p?.closureEvidenceRef)) {
      issue(issues, "REVIEW", "ESCALATION_CLOSURE_EVIDENCE_MISSING", `${path}.closureEvidenceRef`, "Closed escalation has no closure evidence reference.");
    }
  });

  cases.forEach((r, i) => {
    const path = `riskAcceptances[${i}]`;
    if (!present(r?.id)) issue(issues, "BLOCKER", "ACCEPTANCE_ID_MISSING", path, "Risk acceptance requires an id.");
    for (const field of ["riskDescription", "rationale", "decisionMaker", "authorityBasis", "approvedAt", "expiresAt", "reviewAt", "status"]) {
      if (!present(r?.[field])) issue(issues, "REVIEW", "ACCEPTANCE_FIELD_MISSING", `${path}.${field}`, `Risk acceptance field ${field} is missing.`);
    }
    const approved = dateMs(r?.approvedAt), expiry = dateMs(r?.expiresAt), review = dateMs(r?.reviewAt);
    for (const [field, value] of [["approvedAt", approved], ["expiresAt", expiry], ["reviewAt", review]]) {
      if (present(r?.[field]) && !Number.isFinite(value)) issue(issues, "BLOCKER", "ACCEPTANCE_DATE_INVALID", `${path}.${field}`, ` ${field} is not a valid date.`.trim());
    }
    if (Number.isFinite(approved) && Number.isFinite(expiry) && expiry <= approved) {
      issue(issues, "BLOCKER", "ACCEPTANCE_EXPIRY_NOT_AFTER_APPROVAL", path, "Acceptance expiry must be later than approval.");
    }
    if (Number.isFinite(expiry) && expiry <= now && r?.status === "active") {
      issue(issues, "BLOCKER", "RISK_ACCEPTANCE_EXPIRED", path, "Active risk acceptance has expired and requires reassessment.");
    }
    if (Number.isFinite(review) && review < now && r?.status === "active") {
      issue(issues, "BLOCKER", "RISK_REVIEW_OVERDUE", path, "Active risk acceptance review date has passed.");
    }
    if (r?.status === "active" && (!present(r?.approvalEvidenceRef) || !present(r?.decisionRecordRef))) {
      issue(issues, "REVIEW", "ACTIVE_ACCEPTANCE_RECORD_INCOMPLETE", path, "Active acceptance should reference both approval evidence and its decision record.");
    }
    if (r?.status === "rejected" && !present(r?.rejectionRationale)) {
      issue(issues, "REVIEW", "REJECTION_RATIONALE_MISSING", path, "Rejected acceptance has no recorded rationale.");
    }
  });

  findings.forEach((f, i) => {
    const path = `criticalFindings[${i}]`;
    if (f?.severity !== "critical" || f?.status === "closed") return;
    if (!present(f?.owner)) issue(issues, "BLOCKER", "CRITICAL_FINDING_OWNER_MISSING", path, "Open critical finding has no accountable owner.");
    if (!present(f?.escalationPolicyId) || !policyById.has(f.escalationPolicyId)) {
      issue(issues, "BLOCKER", "CRITICAL_FINDING_ESCALATION_UNLINKED", path, "Open critical finding is not linked to a known escalation policy.");
    }
    const linkedAcceptance = cases.find(r => r?.id === f?.riskAcceptanceId);
    if (f?.riskAccepted === true && (!linkedAcceptance || linkedAcceptance.status !== "active")) {
      issue(issues, "BLOCKER", "CRITICAL_RISK_ACCEPTANCE_UNSUPPORTED", path, "Finding is marked risk-accepted without a matching active acceptance record.");
    }
  });

  reviews.forEach((r, i) => {
    const path = `oversightReviews[${i}]`;
    for (const field of ["reviewedAt", "reviewBody", "reviewer", "decision", "minutesOrRecordRef"]) {
      if (!present(r?.[field])) issue(issues, "REVIEW", "OVERSIGHT_FIELD_MISSING", `${path}.${field}`, `Oversight review field ${field} is missing.`);
    }
    const reviewedAt = dateMs(r?.reviewedAt);
    if (present(r?.reviewedAt) && !Number.isFinite(reviewedAt)) {
      issue(issues, "BLOCKER", "OVERSIGHT_DATE_INVALID", `${path}.reviewedAt`, "Oversight review date is invalid.");
    } else if (Number.isFinite(reviewedAt) && reviewedAt > now) {
      issue(issues, "REVIEW", "OVERSIGHT_REVIEW_FUTURE_DATED", path, "Oversight review is dated in the future relative to the audit clock.");
    }
  });

  if (policies.length === 0) issue(issues, "REVIEW", "NO_ESCALATION_POLICIES", "escalationPolicies", "No escalation thresholds or ownership rules were supplied.");
  if (cases.length === 0) issue(issues, "REVIEW", "NO_RISK_ACCEPTANCES", "riskAcceptances", "No risk acceptance records were supplied.");
  if (findings.some(f => f?.severity === "critical" && f?.status !== "closed") && reviews.length === 0) {
    issue(issues, "REVIEW", "CRITICAL_FINDINGS_WITHOUT_OVERSIGHT", "oversightReviews", "Open critical findings exist but no management oversight reviews were supplied.");
  }

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviewsCount = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1,
    phase: 375,
    audit: "supplier-recovery-readiness-escalation-risk-acceptance-oversight",
    readOnly: true,
    mutated: false,
    evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviewsCount ? "REVIEW" : "PASS",
    issues,
    summary: {
      escalationPolicies: policies.length,
      riskAcceptances: cases.length,
      criticalFindings: findings.length,
      oversightReviews: reviews.length,
      blockers,
      reviewItems: reviewsCount
    }
  };
}

function selfTest() {
  const clean = evaluate({
    escalationPolicies: [{id:"P1",trigger:"critical outage",threshold:"any",accountableOwner:"Ops lead",escalationTarget:"Executive",responseDueAt:"2027-01-03T00:00:00Z",reviewCadence:"weekly",status:"open"}],
    riskAcceptances: [{id:"R1",riskDescription:"temporary recovery gap",rationale:"documented",decisionMaker:"Director",authorityBasis:"delegation",approvedAt:"2027-01-01T00:00:00Z",expiresAt:"2027-02-01T00:00:00Z",reviewAt:"2027-01-15T00:00:00Z",status:"active",approvalEvidenceRef:"e1",decisionRecordRef:"d1"}],
    criticalFindings: [], oversightReviews: [{reviewedAt:"2027-01-01T00:00:00Z",reviewBody:"Steering committee",reviewer:"Chair",decision:"monitor",minutesOrRecordRef:"m1"}]
  });
  if (clean.status !== "PASS") throw new Error("clean fixture should PASS");
  const expired = evaluate({riskAcceptances:[{id:"R2",riskDescription:"x",rationale:"x",decisionMaker:"x",authorityBasis:"x",approvedAt:"2026-01-01T00:00:00Z",expiresAt:"2026-02-01T00:00:00Z",reviewAt:"2026-01-15T00:00:00Z",status:"active"}]});
  if (!expired.issues.some(x => x.code === "RISK_ACCEPTANCE_EXPIRED")) throw new Error("expired acceptance must be flagged");
  return {passed:2};
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const args = process.argv.slice(2);
  const inputIndex = args.indexOf("--input");
  if (inputIndex < 0 || !args[inputIndex + 1]) {
    process.stderr.write("Usage: node phase375-...mjs --input register.json [--output report.json] [--self-test]\n");
    process.exitCode = 2;
  } else {
    const input = JSON.parse(fs.readFileSync(args[inputIndex + 1], "utf8"));
    const report = evaluate(input);
    const outputIndex = args.indexOf("--output");
    const json = JSON.stringify(report, null, 2) + "\n";
    if (outputIndex >= 0 && args[outputIndex + 1]) fs.writeFileSync(args[outputIndex + 1], json);
    else process.stdout.write(json);
    if (report.status === "BLOCKED") process.exitCode = 1;
  }
}

#!/usr/bin/env node
/**
 * Phase 372 — Supplier Recovery Findings Remediation and Readiness Sign-off
 * Deterministic, read-only register metadata audit. No operational readiness is tested.
 */
import fs from "node:fs";

const arr = v => Array.isArray(v) ? v : [];
const str = v => typeof v === "string" ? v.trim() : "";
const parsed = v => str(v) ? Date.parse(v) : NaN;
const issue = (out, severity, code, path, message) => out.push({severity, code, path, message});

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new Error("nowValue must be a valid date");
  const issues = [];
  const suppliers = arr(input?.suppliers);
  if (!suppliers.length) issue(issues, "REVIEW", "SUPPLIERS_MISSING", "suppliers", "No supplier readiness records supplied.");

  suppliers.forEach((s, i) => {
    const p = `suppliers[${i}]`;
    if (!str(s?.supplierId)) issue(issues, "BLOCKER", "SUPPLIER_ID_MISSING", p, "Supplier identifier is required.");
    const actions = arr(s?.remediationActions);
    if (!actions.length) issue(issues, "REVIEW", "REMEDIATION_REGISTER_MISSING", p, "No recovery remediation actions are recorded.");
    actions.forEach((a, j) => {
      const q = `${p}.remediationActions[${j}]`;
      if (!str(a?.actionId) || !str(a?.findingId)) issue(issues, "BLOCKER", "ACTION_LINKAGE_MISSING", q, "Action and originating finding identifiers are required.");
      if (!str(a?.owner) || !str(a?.description)) issue(issues, "REVIEW", "ACTION_ACCOUNTABILITY_INCOMPLETE", q, "Action owner and description should be recorded.");
      const due = parsed(a?.dueDate);
      if (!Number.isFinite(due)) issue(issues, "REVIEW", "ACTION_DUE_DATE_MISSING", q, "A valid remediation due date is required.");
      else if (due < now && a?.status !== "CLOSED") issue(issues, "BLOCKER", "ACTION_OVERDUE", q, "Open remediation action is past its due date.");
      if (a?.status === "CLOSED" && !str(a?.closureEvidenceRef)) issue(issues, "REVIEW", "ACTION_CLOSURE_EVIDENCE_MISSING", q, "Closed action lacks a closure evidence reference.");
      if (a?.requiresIndependentRetest === true && a?.independentRetest?.outcome !== "PASS")
        issue(issues, "BLOCKER", "INDEPENDENT_RETEST_NOT_PASSED", q, "Required independent retest is not recorded as PASS.");
      if (a?.independentRetest?.outcome === "PASS" && !str(a?.independentRetest?.evidenceRef))
        issue(issues, "REVIEW", "RETEST_EVIDENCE_MISSING", q, "Retest PASS lacks an evidence reference.");
    });

    const risks = arr(s?.residualRisks);
    risks.forEach((r, j) => {
      const q = `${p}.residualRisks[${j}]`;
      if (!str(r?.riskId) || !str(r?.description)) issue(issues, "REVIEW", "RESIDUAL_RISK_INCOMPLETE", q, "Residual risk identifier and description should be recorded.");
      if (r?.accepted === true) {
        if (!str(r?.acceptedBy) || !str(r?.authority)) issue(issues, "BLOCKER", "RISK_ACCEPTANCE_AUTHORITY_MISSING", q, "Risk acceptance requires a named approver and authority basis.");
        const expiry = parsed(r?.expiresAt);
        if (!Number.isFinite(expiry) || expiry <= now) issue(issues, "BLOCKER", "RISK_ACCEPTANCE_EXPIRED", q, "Accepted residual risk must have a future expiry date.");
        if (!str(r?.rationale)) issue(issues, "REVIEW", "RISK_ACCEPTANCE_RATIONALE_MISSING", q, "Risk acceptance rationale is missing.");
      }
    });

    const signoff = s?.readinessSignoff;
    if (!signoff) {
      issue(issues, "REVIEW", "READINESS_SIGNOFF_MISSING", p, "Formal recovery-readiness sign-off is not recorded.");
    } else {
      if (!str(signoff?.approvedBy) || !str(signoff?.authority)) issue(issues, "BLOCKER", "SIGNOFF_AUTHORITY_MISSING", p + ".readinessSignoff", "Sign-off approver and delegated authority are required.");
      if (!Number.isFinite(parsed(signoff?.approvedAt))) issue(issues, "REVIEW", "SIGNOFF_DATE_MISSING", p + ".readinessSignoff", "A valid approval timestamp is required.");
      if (!str(signoff?.decision)) issue(issues, "REVIEW", "SIGNOFF_DECISION_MISSING", p + ".readinessSignoff", "Readiness decision is not recorded.");
      if (signoff?.decision === "APPROVED" && !str(signoff?.evidencePackRef))
        issue(issues, "BLOCKER", "APPROVAL_EVIDENCE_PACK_MISSING", p + ".readinessSignoff", "Approved readiness decision lacks an evidence-pack reference.");
      if (signoff?.decision === "APPROVED" && signoff?.conditionsOutstanding === true)
        issue(issues, "BLOCKER", "APPROVED_WITH_OPEN_CONDITIONS", p + ".readinessSignoff", "Readiness is approved while conditions remain outstanding.");
      if (signoff?.decision === "APPROVED" && signoff?.independentReview !== "CONFIRMED")
        issue(issues, "REVIEW", "INDEPENDENT_REVIEW_UNCONFIRMED", p + ".readinessSignoff", "Independent review is not confirmed in the register.");
    }
  });

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  return {
    schemaVersion: 1, phase: 372, audit: "supplier-recovery-findings-remediation-and-readiness-signoff",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    issues,
    summary: { suppliers: suppliers.length, remediationActions: suppliers.reduce((n,s)=>n+arr(s.remediationActions).length,0),
      residualRisks: suppliers.reduce((n,s)=>n+arr(s.residualRisks).length,0), blockers, reviews: issues.length-blockers }
  };
}

function selfTest() {
  const fixture = {suppliers:[{supplierId:"SUP-1",remediationActions:[{
    actionId:"ACT-1",findingId:"F-1",owner:"Recovery lead",description:"Update alternate-site runbook",
    dueDate:"2027-01-01",status:"CLOSED",closureEvidenceRef:"evidence://closure-1",
    requiresIndependentRetest:true,independentRetest:{outcome:"PASS",evidenceRef:"evidence://retest-1"}
  }],residualRisks:[{riskId:"R-1",description:"Short-term manual fallback",accepted:true,acceptedBy:"Risk committee",
    authority:"Delegated risk authority",expiresAt:"2027-06-01",rationale:"Temporary mitigation pending automation"}],
  readinessSignoff:{approvedBy:"Continuity executive",authority:"Delegated approval",approvedAt:"2027-01-01",
    decision:"APPROVED",evidencePackRef:"evidence://readiness-pack",conditionsOutstanding:false,independentReview:"CONFIRMED"}}]};
  if (evaluate(fixture).status !== "PASS") throw new Error("complete fixture should PASS");
  const overdue = {suppliers:[{supplierId:"SUP-2",remediationActions:[{actionId:"A",findingId:"F",owner:"Owner",description:"Fix",dueDate:"2026-01-01",status:"OPEN"}]}]};
  if (evaluate(overdue).status !== "BLOCKED") throw new Error("overdue action fixture should be BLOCKED");
  return {completeFixture:"PASS",overdueActionFixture:"BLOCKED"};
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i+1]) { console.error("Usage: node phase372-...mjs --input readiness.json [--output report.json] [--self-test]"); process.exit(2); }
  const report = evaluate(JSON.parse(fs.readFileSync(process.argv[i+1], "utf8")));
  const output = JSON.stringify(report, null, 2) + "\n";
  const o = process.argv.indexOf("--output");
  if (o >= 0 && process.argv[o+1]) fs.writeFileSync(process.argv[o+1], output); else process.stdout.write(output);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}

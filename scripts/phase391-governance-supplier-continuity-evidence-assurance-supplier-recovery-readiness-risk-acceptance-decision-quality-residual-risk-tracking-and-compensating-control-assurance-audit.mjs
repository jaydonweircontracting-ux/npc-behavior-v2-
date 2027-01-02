#!/usr/bin/env node
/**
 * Phase 391 — Risk Acceptance Decision Quality, Residual Risk Tracking,
 * and Compensating Control Assurance.
 * Deterministic, read-only metadata audit. No source records are mutated.
 */
import fs from "node:fs";

const has = v => typeof v === "string" && v.trim().length > 0;
const list = v => Array.isArray(v) ? v : [];
const date = v => {
  if (v === undefined || v === null || v === "") return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const rank = v => ({ low: 1, medium: 2, high: 3, critical: 4 }[String(v ?? "").toLowerCase()] ?? null);

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = date(nowValue);
  if (now === null) throw new Error("Invalid evaluation timestamp");
  const issues = [];
  const add = (severity, code, id, message) => issues.push({ severity, code, recordId: id ?? null, message });
  const records = list(input?.riskAcceptances);
  if (!Array.isArray(input?.riskAcceptances)) add("BLOCKER", "REGISTER_MISSING", null, "riskAcceptances must be an array.");

  const ids = new Set();
  let residualTracked = 0, controlsReviewed = 0, decisionsReviewed = 0, staleControls = 0;
  for (const r of records) {
    const id = has(r?.id) ? r.id.trim() : null;
    if (!id) add("BLOCKER", "ID_MISSING", null, "Risk acceptance has no stable id.");
    else if (ids.has(id)) add("BLOCKER", "ID_DUPLICATE", id, "Risk acceptance id is duplicated.");
    else ids.add(id);

    if (r?.status !== "accepted" && r?.status !== "closed" && r?.status !== "rejected")
      add("REVIEW", "STATUS_UNRECOGNIZED", id, "Status is missing or outside accepted, closed, rejected.");
    if (r?.status !== "accepted") continue;

    decisionsReviewed++;
    const decision = r?.decision ?? {};
    for (const field of ["rationale", "alternativesConsidered", "businessJustification", "decisionOwner", "decisionAt", "approvalRef"])
      if (!has(decision[field])) add("REVIEW", "DECISION_BASIS_INCOMPLETE", id, "Decision record is missing " + field + ".");
    if (date(decision.decisionAt) === null && has(decision.decisionAt))
      add("BLOCKER", "DECISION_DATE_INVALID", id, "Decision date is not parseable.");
    if (date(decision.decisionAt) !== null && date(decision.decisionAt) > now)
      add("REVIEW", "DECISION_IN_FUTURE", id, "Decision date is in the future.");
    if (decision.approvalLimit !== undefined && decision.requestedExposure !== undefined &&
        Number.isFinite(Number(decision.approvalLimit)) && Number.isFinite(Number(decision.requestedExposure)) &&
        Number(decision.requestedExposure) > Number(decision.approvalLimit))
      add("BLOCKER", "DELEGATED_LIMIT_EXCEEDED", id, "Requested exposure exceeds the recorded approval limit.");

    const residual = r?.residualRisk ?? {};
    if (has(residual.rating) || has(residual.description)) residualTracked++;
    if (!has(residual.rating) || !has(residual.description))
      add("BLOCKER", "RESIDUAL_RISK_INCOMPLETE", id, "Residual risk requires both a rating and description.");
    const inherentRank = rank(r?.inherentRisk?.rating);
    const residualRank = rank(residual.rating);
    if (inherentRank !== null && residualRank !== null && residualRank > inherentRank)
      add("REVIEW", "RESIDUAL_EXCEEDS_INHERENT", id, "Residual rating exceeds inherent rating; verify scale and assessment.");
    if (residual.lastAssessedAt && date(residual.lastAssessedAt) === null)
      add("BLOCKER", "RESIDUAL_ASSESSMENT_DATE_INVALID", id, "Residual-risk assessment date is invalid.");
    if (!has(residual.lastAssessedAt))
      add("REVIEW", "RESIDUAL_ASSESSMENT_DATE_MISSING", id, "No date is recorded for the latest residual-risk assessment.");
    else if (date(residual.lastAssessedAt) !== null && date(residual.lastAssessedAt) < now - 365*86400000)
      add("REVIEW", "RESIDUAL_ASSESSMENT_STALE", id, "Residual-risk assessment is more than 365 days old.");

    const controls = list(r?.compensatingControls);
    if (!controls.length) add("BLOCKER", "COMPENSATING_CONTROLS_MISSING", id, "No compensating controls are linked to the accepted risk.");
    const controlIds = new Set();
    for (const c of controls) {
      const cid = has(c?.id) ? c.id.trim() : null;
      if (!cid) add("BLOCKER", "CONTROL_ID_MISSING", id, "A compensating control has no stable id.");
      else if (controlIds.has(cid)) add("BLOCKER", "CONTROL_ID_DUPLICATE", id, "Compensating control id is duplicated: " + cid + ".");
      else controlIds.add(cid);
      if (!has(c?.owner)) add("BLOCKER", "CONTROL_OWNER_MISSING", id, "A compensating control has no accountable owner.");
      if (!has(c?.description)) add("REVIEW", "CONTROL_DESCRIPTION_MISSING", id, "A compensating control has no description.");
      if (!has(c?.evidenceRef)) add("REVIEW", "CONTROL_EVIDENCE_MISSING", id, "A compensating control has no evidence reference.");
      if (!has(c?.testCadence)) add("REVIEW", "CONTROL_CADENCE_MISSING", id, "A compensating control has no test cadence.");
      if (!has(c?.lastTestedAt) || date(c?.lastTestedAt) === null) {
        add("REVIEW", "CONTROL_TEST_DATE_MISSING_OR_INVALID", id, "A compensating control lacks a valid last-tested date.");
      } else if (date(c.lastTestedAt) < now - 180*86400000) {
        staleControls++;
        add("BLOCKER", "CONTROL_TEST_STALE", id, "A compensating control has not been tested within 180 days.");
      }
      if (c?.effectiveness !== "effective")
        add(c?.effectiveness === "ineffective" ? "BLOCKER" : "REVIEW", "CONTROL_EFFECTIVENESS_UNCONFIRMED", id,
          "Control effectiveness is not recorded as effective.");
      if (c?.effectiveness === "effective" && !has(c?.effectivenessEvidenceRef))
        add("REVIEW", "EFFECTIVENESS_EVIDENCE_MISSING", id, "Effective status has no supporting evidence reference.");
      if (c?.exceptionOpen === true)
        add("BLOCKER", "CONTROL_EXCEPTION_OPEN", id, "A compensating control has an open exception.");
      controlsReviewed++;
    }
    if (r?.riskTrend === "increasing" && r?.reassessmentRequired !== true)
      add("BLOCKER", "INCREASING_RISK_NOT_FLAGGED", id, "Increasing risk trend is not flagged for reassessment.");
    if (r?.reassessmentRequired === true && !has(r?.reassessmentOwner))
      add("REVIEW", "REASSESSMENT_OWNER_MISSING", id, "Reassessment is required but no owner is assigned.");
  }

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviews = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1, phase: 391,
    audit: "risk-acceptance-decision-quality-residual-risk-and-compensating-control-assurance",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviews ? "REVIEW" : "PASS",
    summary: { acceptances: records.length, decisionsReviewed, residualRiskTracked: residualTracked,
      compensatingControlsReviewed: controlsReviewed, staleControls, blockers, reviews },
    issues
  };
}

function selfTest() {
  const fixture = { riskAcceptances: [{
    id:"RA-1", status:"accepted", inherentRisk:{rating:"high"},
    decision:{rationale:"Temporary exception", alternativesConsidered:"Remediation deferred",
      businessJustification:"Continuity", decisionOwner:"Risk owner", decisionAt:"2026-12-01",
      approvalRef:"APR-1", approvalLimit:100, requestedExposure:120},
    residualRisk:{rating:"medium", description:"Exposure reduced by monitoring", lastAssessedAt:"2026-12-15"},
    compensatingControls:[{id:"CC-1",owner:"Ops",description:"Daily reconciliation",
      evidenceRef:"EV-1",testCadence:"monthly",lastTestedAt:"2026-12-20",
      effectiveness:"effective",effectivenessEvidenceRef:"TEST-1"}],
    riskTrend:"increasing", reassessmentRequired:false
  }]};
  const first = evaluate(fixture);
  if (first.status !== "BLOCKED" || !first.issues.some(x=>x.code==="DELEGATED_LIMIT_EXCEEDED") ||
      !first.issues.some(x=>x.code==="INCREASING_RISK_NOT_FLAGGED"))
    throw new Error("Phase 391 decision-quality self-test failed");
  if (JSON.stringify(first) !== JSON.stringify(evaluate(fixture)))
    throw new Error("Phase 391 determinism self-test failed");
  return { passed:true, assertions:3 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2)+"\n"); return; }
  const inputIndex = args.indexOf("--input");
  if (inputIndex < 0 || !args[inputIndex+1])
    throw new Error("Usage: node phase391...mjs --input register.json [--output report.json] [--self-test]");
  const input = JSON.parse(fs.readFileSync(args[inputIndex+1], "utf8"));
  const report = evaluate(input, process.env.AUDIT_NOW || "2027-01-02T00:00:00.000Z");
  const output = JSON.stringify(report, null, 2)+"\n";
  const outputIndex = args.indexOf("--output");
  if (outputIndex >= 0 && args[outputIndex+1]) fs.writeFileSync(args[outputIndex+1], output);
  else process.stdout.write(output);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) main();

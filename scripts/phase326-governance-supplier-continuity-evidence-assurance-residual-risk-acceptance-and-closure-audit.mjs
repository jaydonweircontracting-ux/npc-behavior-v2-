#!/usr/bin/env node
/**
 * Phase 326 — Supplier Continuity Evidence Assurance: Residual Risk Acceptance and Closure Audit
 * Read-only register audit. No network access and no mutation.
 */
import fs from "node:fs";

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => {
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};
const add = (issues, code, severity, path, message) => issues.push({ code, severity, path, message });

export function evaluate(input, nowValue = new Date().toISOString()) {
  const issues = [];
  const now = date(nowValue);
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    add(issues, "INPUT_INVALID", "BLOCKER", "$", "Expected a JSON object.");
    return report(issues, 0, 0);
  }
  const risks = arr(input.residualRisks);
  const closures = arr(input.closures);
  const controls = arr(input.compensatingControls);
  const riskIds = new Set();
  const controlIds = new Set();
  for (let i = 0; i < controls.length; i++) {
    const c = controls[i] || {};
    const id = str(c.id);
    if (!id) add(issues, "CONTROL_ID_MISSING", "BLOCKER", `compensatingControls[${i}].id`, "Control requires a stable ID.");
    else if (controlIds.has(id)) add(issues, "CONTROL_ID_DUPLICATE", "BLOCKER", `compensatingControls[${i}].id`, `Duplicate control ID: ${id}.`);
    else controlIds.add(id);
    if (!str(c.owner)) add(issues, "CONTROL_OWNER_MISSING", "HIGH", `compensatingControls[${i}].owner`, "Compensating control has no accountable owner.");
    if (!str(c.effectivenessEvidence)) add(issues, "CONTROL_EVIDENCE_MISSING", "HIGH", `compensatingControls[${i}].effectivenessEvidence`, "Control effectiveness evidence is not referenced.");
    if (c.status !== "active" && c.status !== "retired") add(issues, "CONTROL_STATUS_INVALID", "HIGH", `compensatingControls[${i}].status`, "Status must be active or retired.");
  }
  for (let i = 0; i < risks.length; i++) {
    const r = risks[i] || {};
    const p = `residualRisks[${i}]`;
    const id = str(r.id);
    if (!id) add(issues, "RISK_ID_MISSING", "BLOCKER", p + ".id", "Residual risk requires a stable ID.");
    else if (riskIds.has(id)) add(issues, "RISK_ID_DUPLICATE", "BLOCKER", p + ".id", `Duplicate residual risk ID: ${id}.`);
    else riskIds.add(id);
    for (const f of ["description", "sourceFindingId", "owner", "inherentRating", "residualRating"]) {
      if (r[f] === undefined || r[f] === null || str(r[f]) === "") add(issues, "RISK_FIELD_MISSING", "HIGH", p + "." + f, `Required risk field ${f} is missing.`);
    }
    if (!["low","medium","high","critical"].includes(str(r.residualRating).toLowerCase()))
      add(issues, "RESIDUAL_RATING_INVALID", "HIGH", p + ".residualRating", "Residual rating must be low, medium, high, or critical.");
    const acceptance = r.acceptance || {};
    if (r.disposition === "accepted") {
      for (const f of ["decisionMaker", "authorityBasis", "rationale", "decisionDate", "expiresOn"]) {
        if (!str(acceptance[f])) add(issues, "ACCEPTANCE_EVIDENCE_MISSING", "BLOCKER", p + ".acceptance." + f, `Accepted risk requires ${f}.`);
      }
      if (acceptance.decisionDate && !date(acceptance.decisionDate)) add(issues, "ACCEPTANCE_DATE_INVALID", "HIGH", p + ".acceptance.decisionDate", "Decision date is not parseable.");
      const expiry = date(acceptance.expiresOn);
      if (expiry === null) add(issues, "ACCEPTANCE_EXPIRY_INVALID", "BLOCKER", p + ".acceptance.expiresOn", "Acceptance expiry must be a valid date.");
      else if (now !== null && expiry < now) add(issues, "ACCEPTANCE_EXPIRED", "BLOCKER", p + ".acceptance.expiresOn", "Risk acceptance has expired.");
      if (["high","critical"].includes(str(r.residualRating).toLowerCase()) && !str(acceptance.executiveApprovalRef))
        add(issues, "SENIOR_APPROVAL_MISSING", "BLOCKER", p + ".acceptance.executiveApprovalRef", "High or critical residual risk requires an explicit senior approval reference.");
    } else if (r.disposition === "mitigating") {
      if (!arr(r.compensatingControlIds).length) add(issues, "MITIGATION_CONTROL_MISSING", "HIGH", p + ".compensatingControlIds", "Mitigating disposition must reference at least one compensating control.");
    } else if (r.disposition === "closed") {
      if (!str(r.closureId)) add(issues, "RISK_CLOSURE_LINK_MISSING", "HIGH", p + ".closureId", "Closed risk must link to a closure record.");
    } else {
      add(issues, "RISK_DISPOSITION_INVALID", "HIGH", p + ".disposition", "Disposition must be accepted, mitigating, or closed.");
    }
    for (const cid of arr(r.compensatingControlIds)) if (!controlIds.has(str(cid)))
      add(issues, "CONTROL_REFERENCE_UNRESOLVED", "HIGH", p + ".compensatingControlIds", `Unknown compensating control: ${cid}.`);
  }
  const closureIds = new Set();
  for (let i = 0; i < closures.length; i++) {
    const c = closures[i] || {};
    const p = `closures[${i}]`;
    const id = str(c.id);
    if (!id) add(issues, "CLOSURE_ID_MISSING", "BLOCKER", p + ".id", "Closure record requires a stable ID.");
    else if (closureIds.has(id)) add(issues, "CLOSURE_ID_DUPLICATE", "BLOCKER", p + ".id", `Duplicate closure ID: ${id}.`);
    else closureIds.add(id);
    for (const f of ["riskId", "closureOwner", "verificationEvidence", "approvedBy", "approvalDate"]) {
      if (!str(c[f])) add(issues, "CLOSURE_FIELD_MISSING", "HIGH", p + "." + f, `Closure requires ${f}.`);
    }
    if (c.riskId && !riskIds.has(str(c.riskId))) add(issues, "CLOSURE_RISK_UNRESOLVED", "HIGH", p + ".riskId", "Closure references an unknown residual risk.");
    if (c.approvalDate && !date(c.approvalDate)) add(issues, "CLOSURE_DATE_INVALID", "HIGH", p + ".approvalDate", "Closure approval date is not parseable.");
    if (c.status !== "approved" && c.status !== "pending") add(issues, "CLOSURE_STATUS_INVALID", "HIGH", p + ".status", "Closure status must be approved or pending.");
    if (c.status === "approved" && (!str(c.verificationEvidence) || !str(c.approvedBy)))
      add(issues, "APPROVED_CLOSURE_UNSUPPORTED", "BLOCKER", p, "Approved closure lacks verification evidence or approver.");
  }
  for (let i = 0; i < risks.length; i++) {
    const r = risks[i] || {};
    if (r.disposition === "closed" && !closures.some(c => str(c?.id) === str(r.closureId) && str(c?.riskId) === str(r.id) && c?.status === "approved"))
      add(issues, "CLOSURE_NOT_APPROVED", "BLOCKER", `residualRisks[${i}].closureId`, "Closed risk lacks a matching approved closure record.");
  }
  return report(issues, risks.length, closures.length);
}
function report(issues, riskCount, closureCount) {
  const status = issues.some(x => x.severity === "BLOCKER") ? "BLOCKED" : issues.length ? "REVIEW" : "PASS";
  return { schemaVersion: 1, readOnly: true, mutated: false, status, issues,
    summary: { residualRisks: riskCount, closures: closureCount, issueCount: issues.length,
      blockers: issues.filter(x => x.severity === "BLOCKER").length,
      high: issues.filter(x => x.severity === "HIGH").length } };
}
function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    const good = evaluate({ residualRisks: [], closures: [], compensatingControls: [] });
    if (good.status !== "PASS") process.exitCode = 1;
    console.log(JSON.stringify(good, null, 2));
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) { console.error("Usage: node phase326-*.mjs --input register.json [--output report.json]"); process.exitCode = 2; return; }
  let input;
  try { input = JSON.parse(fs.readFileSync(args[ix + 1], "utf8")); }
  catch (e) { console.error("Unable to read/parse input:", e.message); process.exitCode = 2; return; }
  const result = evaluate(input);
  const ox = args.indexOf("--output");
  const json = JSON.stringify(result, null, 2) + "\n";
  if (ox >= 0 && args[ox + 1]) fs.writeFileSync(args[ox + 1], json);
  else process.stdout.write(json);
  if (result.status === "BLOCKED") process.exitCode = 2;
  else if (result.status === "REVIEW") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) main();

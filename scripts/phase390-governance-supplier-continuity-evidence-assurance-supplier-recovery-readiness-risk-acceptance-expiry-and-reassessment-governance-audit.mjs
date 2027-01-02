#!/usr/bin/env node
/**
 * Phase 390 — Risk Acceptance Expiry and Reassessment Governance
 * Read-only, deterministic metadata audit. Evidence references are not proof of contents.
 */
import fs from "node:fs";

const iso = v => {
  if (v === undefined || v === null || v === "") return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const text = v => typeof v === "string" && v.trim().length > 0;
const arr = v => Array.isArray(v) ? v : [];

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = iso(nowValue);
  if (now === null) throw new Error("Invalid injected evaluation time");
  const issues = [];
  const add = (severity, code, id, message) => issues.push({ severity, code, recordId: id ?? null, message });
  const records = arr(input?.riskAcceptances);
  if (!Array.isArray(input?.riskAcceptances)) add("BLOCKER", "REGISTER_MISSING", null, "riskAcceptances must be an array.");

  const seen = new Set();
  let expired = 0, overdue = 0, changed = 0, invalid = 0, accepted = 0;
  for (const r of records) {
    const id = text(r?.id) ? r.id.trim() : null;
    if (!id) { add("BLOCKER", "ID_MISSING", null, "Risk acceptance has no stable id."); invalid++; }
    else if (seen.has(id)) { add("BLOCKER", "ID_DUPLICATE", id, "Risk acceptance id is duplicated."); invalid++; }
    else seen.add(id);
    if (r?.status === "accepted") accepted++;
    const required = ["riskId", "owner", "approver", "approvalAuthority", "acceptedAt", "expiresAt", "reviewDueAt"];
    for (const field of required) if (!text(r?.[field])) {
      add("BLOCKER", "FIELD_MISSING", id, "Required field is missing: " + field + "."); invalid++;
    }
    const acceptedAt = iso(r?.acceptedAt), expiresAt = iso(r?.expiresAt), reviewDueAt = iso(r?.reviewDueAt);
    for (const [field, value] of [["acceptedAt",acceptedAt],["expiresAt",expiresAt],["reviewDueAt",reviewDueAt]]) {
      if (text(r?.[field]) && value === null) { add("BLOCKER", "DATE_INVALID", id, field + " is not a valid date."); invalid++; }
    }
    if (acceptedAt !== null && expiresAt !== null && expiresAt <= acceptedAt)
      add("BLOCKER", "EXPIRY_NOT_AFTER_ACCEPTANCE", id, "Expiry must be later than acceptance.");
    if (acceptedAt !== null && acceptedAt > now)
      add("REVIEW", "FUTURE_ACCEPTANCE", id, "Acceptance date is in the future.");
    if (r?.status === "accepted" && expiresAt !== null && expiresAt <= now) {
      expired++; add("BLOCKER", "ACCEPTANCE_EXPIRED", id, "Acceptance is still marked accepted after its expiry.");
    }
    if (r?.status === "accepted" && reviewDueAt !== null && reviewDueAt <= now) {
      overdue++; add("BLOCKER", "REASSESSMENT_OVERDUE", id, "Scheduled reassessment is overdue.");
    }
    if (r?.status === "accepted" && r?.approvalAuthorityValid !== true)
      add("BLOCKER", "AUTHORITY_UNCONFIRMED", id, "Approval authority is not explicitly confirmed as valid.");
    if (r?.status === "accepted" && !text(r?.approvalEvidenceRef))
      add("REVIEW", "APPROVAL_EVIDENCE_MISSING", id, "No approval evidence reference is recorded.");
    if (r?.status === "accepted" && !text(r?.reviewOwner))
      add("REVIEW", "REVIEW_OWNER_MISSING", id, "No reassessment owner is assigned.");
    const events = arr(r?.exposureChanges);
    const lastAssessment = iso(r?.lastAssessedAt ?? r?.acceptedAt);
    const material = events.filter(e => e?.material === true && iso(e?.occurredAt) !== null &&
      (lastAssessment === null || iso(e.occurredAt) > lastAssessment));
    if (material.length) {
      changed += material.length;
      add("BLOCKER", "MATERIAL_EXPOSURE_CHANGE", id, material.length + " material exposure change(s) occurred after the last assessment.");
    }
    for (const e of events) if (e?.material === true && iso(e?.occurredAt) === null)
      add("REVIEW", "CHANGE_DATE_INVALID", id, "A material exposure change has an invalid or missing occurredAt date.");
    if (r?.status === "accepted" && expiresAt !== null && expiresAt > now && expiresAt - now <= 30*86400000)
      add("REVIEW", "EXPIRY_WITHIN_30_DAYS", id, "Acceptance expires within 30 days; renewal or exit decision is needed.");
    if (r?.renewal?.requested === true && !text(r?.renewal?.evidenceRef))
      add("REVIEW", "RENEWAL_EVIDENCE_MISSING", id, "Renewal is requested without an evidence reference.");
    if (r?.renewal?.approved === true && (!text(r?.renewal?.approver) || !text(r?.renewal?.decisionAt) || !text(r?.renewal?.decisionRef)))
      add("BLOCKER", "RENEWAL_DECISION_INCOMPLETE", id, "Approved renewal lacks approver, decision date, or decision reference.");
    if (r?.renewal?.approved === true && iso(r?.renewal?.decisionAt) === null)
      add("BLOCKER", "RENEWAL_DATE_INVALID", id, "Renewal decision date is invalid.");
    if (r?.status === "accepted" && r?.riskTreatmentChanged === true)
      add("REVIEW", "TREATMENT_CHANGED", id, "Risk treatment changed; reassess whether acceptance remains appropriate.");
    if (r?.status === "accepted" && !text(r?.residualRisk))
      add("REVIEW", "RESIDUAL_RISK_UNRECORDED", id, "Residual risk statement or rating is not recorded.");
  }
  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviews = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1, phase: 390, audit: "risk-acceptance-expiry-and-reassessment-governance",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviews ? "REVIEW" : "PASS",
    summary: { records: records.length, accepted, expired, overdue, materialExposureChanges: changed, invalidMetadata: invalid, blockers, reviews },
    issues
  };
}

function selfTest() {
  const sample = { riskAcceptances: [
    { id:"expired", riskId:"R-1", status:"accepted", owner:"A", approver:"B", approvalAuthority:"C",
      approvalAuthorityValid:true, acceptedAt:"2026-01-01", expiresAt:"2026-12-01", reviewDueAt:"2026-11-01",
      approvalEvidenceRef:"E-1", reviewOwner:"C", residualRisk:"High" },
    { id:"changed", riskId:"R-2", status:"accepted", owner:"A", approver:"B", approvalAuthority:"C",
      approvalAuthorityValid:true, acceptedAt:"2026-12-01", expiresAt:"2027-06-01", reviewDueAt:"2027-03-01",
      approvalEvidenceRef:"E-2", reviewOwner:"C", residualRisk:"Medium", lastAssessedAt:"2026-12-01",
      exposureChanges:[{ material:true, occurredAt:"2026-12-20", description:"Supplier concentration increased" }] }
  ]};
  const result = evaluate(sample);
  if (result.status !== "BLOCKED" || !result.issues.some(x=>x.code==="ACCEPTANCE_EXPIRED") ||
      !result.issues.some(x=>x.code==="MATERIAL_EXPOSURE_CHANGE")) throw new Error("Phase 390 self-test failed");
  const repeat = evaluate(sample);
  if (JSON.stringify(result) !== JSON.stringify(repeat)) throw new Error("Determinism self-test failed");
  return { passed: true, assertions: 3 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2)+"\n"); return; }
  const at = args.indexOf("--input");
  if (at < 0 || !args[at+1]) throw new Error("Usage: node phase390...mjs --input register.json [--output report.json] [--self-test]");
  const input = JSON.parse(fs.readFileSync(args[at+1], "utf8"));
  const result = evaluate(input, process.env.AUDIT_NOW || "2027-01-02T00:00:00.000Z");
  const outAt = args.indexOf("--output");
  const output = JSON.stringify(result, null, 2)+"\n";
  if (outAt >= 0 && args[outAt+1]) fs.writeFileSync(args[outAt+1], output);
  else process.stdout.write(output);
  if (result.status === "BLOCKED") process.exitCode = 2;
  else if (result.status === "REVIEW") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) main();

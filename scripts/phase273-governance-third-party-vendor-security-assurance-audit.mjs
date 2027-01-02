#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const present = v => typeof v === "string" && v.trim().length > 0;
const date = v => Number.isFinite(Date.parse(v));
function add(issues, code, severity, message, ref) { issues.push({ code, severity, message, ...(ref ? { ref } : {}) }); }
export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  const vendors = Array.isArray(input.vendors) ? input.vendors : [];
  if (!vendors.length) add(issues, "VENDOR_REGISTER_EMPTY", "critical", "No third-party vendor records were supplied.");
  const ids = new Set();
  for (const v of vendors) {
    const id = v?.id;
    if (!present(id)) { add(issues, "VENDOR_ID_MISSING", "high", "Vendor record lacks a stable identifier."); continue; }
    if (ids.has(id)) add(issues, "VENDOR_ID_DUPLICATE", "high", "Vendor identifier is duplicated.", id);
    ids.add(id);
    if (!present(v.owner)) add(issues, "VENDOR_OWNER_MISSING", "high", "Vendor has no accountable internal owner.", id);
    if (!present(v.serviceDescription) || !present(v.dataClassification)) add(issues, "VENDOR_SCOPE_INCOMPLETE", "high", "Service description or data classification is missing.", id);
    if (v.criticality === "critical" && !present(v.businessImpactAssessmentRef)) add(issues, "VENDOR_BIA_MISSING", "high", "Critical vendor lacks business-impact assessment evidence.", id);
    if (!date(v.assessedAt)) add(issues, "VENDOR_ASSESSMENT_MISSING", "high", "Vendor risk assessment date is missing or invalid.", id);
    else if (at.getTime() - Date.parse(v.assessedAt) > Number(v.assessmentCadenceDays ?? 365) * 86400000) add(issues, "VENDOR_ASSESSMENT_OVERDUE", "high", "Vendor risk assessment is outside its review cadence.", id);
    if (!date(v.contractReviewedAt)) add(issues, "VENDOR_CONTRACT_REVIEW_MISSING", "medium", "Contract/security terms review evidence is missing.", id);
    if (v.handlesSensitiveData === true && (!present(v.securityAttestationRef) || !date(v.securityAttestationAt))) add(issues, "VENDOR_SECURITY_ATTESTATION_MISSING", "high", "Sensitive-data vendor lacks current security attestation evidence.", id);
    if (v.handlesSensitiveData === true && !present(v.dpaRef)) add(issues, "VENDOR_DPA_MISSING", "high", "Sensitive-data vendor lacks data-processing agreement reference.", id);
    if (v.usesSubprocessors === true && (!Array.isArray(v.subprocessors) || !v.subprocessors.length)) add(issues, "SUBPROCESSOR_REGISTER_MISSING", "high", "Vendor uses subprocessors but none are declared.", id);
    if (v.dataAccess === true && !present(v.accessReviewRef)) add(issues, "VENDOR_ACCESS_REVIEW_MISSING", "high", "Vendor data access lacks access-review evidence.", id);
    if (v.status === "terminated" && v.retainsData === true) add(issues, "TERMINATED_VENDOR_DATA_RETAINED", "critical", "Terminated vendor is still recorded as retaining data.", id);
    if (v.status === "terminated" && !present(v.deletionEvidenceRef)) add(issues, "VENDOR_DELETION_EVIDENCE_MISSING", "high", "Terminated vendor lacks data-return/deletion evidence.", id);
    if (v.criticality === "critical" && !present(v.exitPlanRef)) add(issues, "VENDOR_EXIT_PLAN_MISSING", "high", "Critical vendor lacks documented exit/transition plan.", id);
    if (v.exception && (!present(v.exception.approver) || !date(v.exception.expiresAt) || Date.parse(v.exception.expiresAt) <= at.getTime())) add(issues, "VENDOR_EXCEPTION_INVALID", "high", "Vendor exception lacks approval or has expired/missing expiry.", id);
  }
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { vendors: vendors.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const good = evaluate({ vendors: [{ id: "v1", owner: "procurement", serviceDescription: "Hosted service", dataClassification: "internal", criticality: "low", assessedAt: "2026-12-31T00:00:00Z", contractReviewedAt: "2026-12-31T00:00:00Z" }] }, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS") throw new Error("valid fixture failed");
  const bad = evaluate({ vendors: [{ id: "v2", status: "terminated", retainsData: true }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "TERMINATED_VENDOR_DATA_RETAINED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase273-governance-third-party-vendor-security-assurance-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

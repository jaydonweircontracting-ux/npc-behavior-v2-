#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function validDate(v) {
  if (typeof v !== "string" || !DATE.test(v)) return false;
  const d = new Date(v + "T00:00:00.000Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
function add(issues, code, severity, vendorId, message) {
  issues.push({ code, severity, vendorId: vendorId ?? null, message });
}
export function evaluate(input, now = new Date().toISOString().slice(0, 10)) {
  if (!validDate(now)) throw new Error("now must be a valid YYYY-MM-DD date");
  if (!input || typeof input !== "object" || !Array.isArray(input.vendors)) throw new Error("input.vendors must be an array");
  const issues = [], ids = new Set();
  for (const [index, v] of input.vendors.entries()) {
    const id = typeof v?.vendorId === "string" && v.vendorId.trim() ? v.vendorId.trim() : null;
    if (!id) add(issues, "VENDOR_ID_MISSING", "high", null, "Vendor record at index " + index + " has no identifier.");
    else if (ids.has(id)) add(issues, "VENDOR_ID_DUPLICATE", "high", id, "Vendor identifier is duplicated.");
    else ids.add(id);
    if (!v || typeof v !== "object") continue;
    const critical = ["critical", "high"].includes(String(v.criticality || "").toLowerCase());
    if (!v.service || !v.owner || !v.criticality) add(issues, "VENDOR_PROFILE_INCOMPLETE", "medium", id, "Service, accountable owner and criticality are required.");
    if (!validDate(v.nextReviewDate)) add(issues, "VENDOR_REVIEW_DATE_MISSING", critical ? "high" : "medium", id, "A valid nextReviewDate is required.");
    else if (v.nextReviewDate < now) add(issues, "VENDOR_REVIEW_OVERDUE", critical ? "high" : "medium", id, "Vendor risk review is overdue.");
    if (!validDate(v.lastAssessmentDate)) add(issues, "VENDOR_ASSESSMENT_MISSING", critical ? "high" : "medium", id, "A valid lastAssessmentDate is required.");
    const contract = v.contract || {};
    if (!contract.reference || !validDate(contract.effectiveDate) || !validDate(contract.expiryDate)) {
      add(issues, "CONTRACT_TRACEABILITY_INCOMPLETE", critical ? "high" : "medium", id, "Contract reference, effective date and expiry date are required.");
    } else if (contract.expiryDate < now && v.status === "active") {
      add(issues, "ACTIVE_VENDOR_CONTRACT_EXPIRED", "high", id, "Vendor is active despite an expired contract.");
    }
    const security = v.securityReview || {};
    if (!security.evidence || !validDate(security.reviewedAt) || security.result == null) {
      add(issues, "SECURITY_DUE_DILIGENCE_INCOMPLETE", critical ? "high" : "medium", id, "Security review requires evidence, review date and result.");
    }
    if (v.processesPersonalData === true) {
      const privacy = v.privacyReview || {};
      if (!privacy.evidence || !validDate(privacy.reviewedAt) || !privacy.result) {
        add(issues, "PRIVACY_REVIEW_INCOMPLETE", "high", id, "Personal-data processing requires a documented privacy review.");
      }
      if (!v.dataProcessingAgreement?.reference) add(issues, "DATA_PROCESSING_TERMS_MISSING", "high", id, "Personal-data processing lacks a data-processing agreement reference.");
      if (!Array.isArray(v.subprocessors) || v.subprocessors.length === 0) {
        add(issues, "SUBPROCESSOR_REGISTER_MISSING", "medium", id, "Subprocessor register is missing or empty; confirm whether none are used.");
      }
    }
    if (v.hasProductionAccess === true && !v.accessControlEvidence) {
      add(issues, "VENDOR_PRODUCTION_ACCESS_UNVERIFIED", "high", id, "Production access requires an access-control evidence reference.");
    }
    if (critical) {
      if (!v.exitPlan?.owner || !v.exitPlan?.evidence) add(issues, "CRITICAL_VENDOR_EXIT_PLAN_MISSING", "high", id, "High/critical vendor requires an owned, evidenced exit plan.");
      if (!Number.isInteger(v.incidentNotificationHours) || v.incidentNotificationHours < 0) {
        add(issues, "INCIDENT_NOTIFICATION_TERM_MISSING", "high", id, "High/critical vendor requires a documented incident-notification timeframe.");
      }
      if (v.businessContinuity?.evidence == null) add(issues, "CONTINUITY_ASSURANCE_MISSING", "medium", id, "High/critical vendor lacks business-continuity evidence.");
    }
    if (v.status && !["active", "onboarding", "suspended", "terminated"].includes(v.status)) {
      add(issues, "VENDOR_STATUS_UNKNOWN", "medium", id, "Vendor status is not in the supported lifecycle set.");
    }
  }
  const counts = issues.reduce((a, x) => (a[x.severity] = (a[x.severity] || 0) + 1, a), {});
  const blocked = issues.some(x => x.severity === "critical" || x.severity === "high");
  return { schemaVersion: 1, readOnly: true, mutated: false,
    status: blocked ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    evaluatedAt: now, vendorsEvaluated: input.vendors.length,
    issueCount: issues.length, severityCounts: counts, issues };
}
function selfTest() {
  const clean = { vendors: [{
    vendorId: "V-1", service: "hosting", owner: "service-owner", criticality: "low", status: "active",
    nextReviewDate: "2027-02-01", lastAssessmentDate: "2026-12-01",
    contract: { reference: "C-1", effectiveDate: "2026-01-01", expiryDate: "2027-12-31" },
    securityReview: { evidence: "SEC-1", reviewedAt: "2026-12-01", result: "accepted" }
  }] };
  const bad = { vendors: [{
    vendorId: "V-2", service: "payment", owner: "owner", criticality: "critical", status: "active",
    nextReviewDate: "2026-01-01", lastAssessmentDate: "2026-01-01",
    contract: { reference: "C-2", effectiveDate: "2025-01-01", expiryDate: "2026-01-01" }
  }] };
  const a = evaluate(clean, "2027-01-01"), b = evaluate(bad, "2027-01-01");
  if (a.status !== "PASS" || b.status !== "BLOCKED" ||
      !b.issues.some(x => x.code === "CRITICAL_VENDOR_EXIT_PLAN_MISSING")) throw new Error("Self-test failed.");
  return { status: "PASS", cases: 2 };
}
function confinedFile(arg) {
  const resolved = path.resolve(ROOT, arg);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root.");
  return resolved;
}
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
else {
  const args = process.argv.slice(2), i = args.indexOf("--input"), o = args.indexOf("--output");
  if (i < 0 || !args[i + 1]) {
    process.stderr.write("Usage: node scripts/phase267-governance-third-party-risk-vendor-assurance-audit.mjs --input <vendor-register.json> [--output <report.json>]\n");
    process.exit(2);
  }
  try {
    const report = evaluate(JSON.parse(fs.readFileSync(confinedFile(args[i + 1]), "utf8")));
    const json = JSON.stringify(report, null, 2) + "\n";
    if (o >= 0 && args[o + 1]) fs.writeFileSync(confinedFile(args[o + 1]), json);
    else process.stdout.write(json);
    if (report.status === "BLOCKED") process.exitCode = 1;
  } catch (e) { process.stderr.write(String(e?.message || e) + "\n"); process.exitCode = 2; }
}
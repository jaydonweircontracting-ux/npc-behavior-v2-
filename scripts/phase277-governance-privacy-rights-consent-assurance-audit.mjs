#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const present = v => typeof v === "string" && v.trim().length > 0;
const validDate = v => Number.isFinite(Date.parse(v));
function add(issues, code, severity, message, ref) { issues.push({ code, severity, message, ...(ref ? { ref } : {}) }); }
export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  const requests = Array.isArray(input.requests) ? input.requests : [];
  const processing = Array.isArray(input.processingActivities) ? input.processingActivities : [];
  const consents = Array.isArray(input.consentRecords) ? input.consentRecords : [];
  const assessments = Array.isArray(input.privacyAssessments) ? input.privacyAssessments : [];
  const incidents = Array.isArray(input.privacyIncidents) ? input.privacyIncidents : [];
  const ids = new Set();
  if (!Array.isArray(input.requests)) add(issues, "REQUEST_REGISTER_MISSING", "critical", "Privacy request register is absent.");
  for (const r of requests) {
    if (!present(r?.id)) { add(issues, "REQUEST_ID_MISSING", "high", "Privacy request lacks a stable identifier."); continue; }
    if (ids.has(r.id)) add(issues, "REQUEST_ID_DUPLICATE", "high", "Privacy request identifier is duplicated.", r.id);
    ids.add(r.id);
    if (!present(r.requestType) || !present(r.status)) add(issues, "REQUEST_CLASSIFICATION_MISSING", "high", "Request type or status is missing.", r.id);
    if (!validDate(r.receivedAt)) add(issues, "REQUEST_RECEIVED_DATE_MISSING", "high", "Request receipt timestamp is missing or invalid.", r.id);
    if (!present(r.owner)) add(issues, "REQUEST_OWNER_MISSING", "high", "Privacy request has no assigned owner.", r.id);
    if (r.status === "completed" && (!validDate(r.completedAt) || !present(r.responseEvidenceRef))) add(issues, "REQUEST_COMPLETION_EVIDENCE_MISSING", "high", "Completed request lacks completion timestamp or response evidence.", r.id);
    if (r.status !== "completed" && validDate(r.dueAt) && Date.parse(r.dueAt) < at.getTime()) add(issues, "REQUEST_OVERDUE", "high", "Open privacy request is past its recorded due date.", r.id);
    if (r.identityVerified !== true) add(issues, "REQUEST_IDENTITY_VERIFICATION_MISSING", "high", "Requester identity verification is not recorded.", r.id);
    if (r.extensionApplied === true && (!present(r.extensionReason) || !validDate(r.extensionNotifiedAt))) add(issues, "REQUEST_EXTENSION_EVIDENCE_MISSING", "medium", "Deadline extension lacks reason or notification timestamp.", r.id);
  }
  for (const p of processing) {
    if (!present(p?.id) || !present(p?.purpose) || !present(p?.lawfulBasis)) add(issues, "PROCESSING_RECORD_INCOMPLETE", "high", "Processing activity lacks identifier, purpose, or lawful-basis record.", p?.id);
    if (!present(p?.dataCategories) || !present(p?.retentionRuleRef)) add(issues, "PROCESSING_SCOPE_RETENTION_MISSING", "high", "Processing activity lacks data categories or retention-rule reference.", p?.id);
    if (p?.specialCategory === true && !present(p?.additionalConditionRef)) add(issues, "SPECIAL_CATEGORY_CONDITION_MISSING", "high", "Special-category processing lacks additional condition evidence.", p?.id);
    if (p?.thirdPartySharing === true && !present(p?.sharingAgreementRef)) add(issues, "PROCESSING_SHARING_TERMS_MISSING", "high", "Third-party data sharing lacks agreement evidence.", p?.id);
  }
  for (const c of consents) {
    if (!present(c?.id) || !present(c?.purpose) || !validDate(c?.capturedAt)) add(issues, "CONSENT_RECORD_INCOMPLETE", "high", "Consent record lacks identifier, purpose, or capture timestamp.", c?.id);
    if (c?.consentRequired === true && c?.granted !== true) add(issues, "REQUIRED_CONSENT_ABSENT", "high", "Processing requiring consent lacks a recorded grant.", c?.id);
    if (c?.withdrawn === true && c?.processingContinues === true) add(issues, "WITHDRAWN_CONSENT_PROCESSING_CONTINUES", "critical", "Processing is recorded as continuing after consent withdrawal.", c?.id);
    if (c?.withdrawn === true && !validDate(c?.withdrawnAt)) add(issues, "CONSENT_WITHDRAWAL_DATE_MISSING", "high", "Consent withdrawal lacks timestamp.", c?.id);
  }
  for (const a of assessments) {
    if (!present(a?.id) || !present(a?.owner) || !validDate(a?.completedAt)) add(issues, "PRIVACY_ASSESSMENT_INCOMPLETE", "high", "Privacy assessment lacks identifier, owner, or completion date.", a?.id);
    if (a?.highRisk === true && !present(a?.mitigationPlanRef)) add(issues, "HIGH_RISK_MITIGATION_MISSING", "high", "High-risk privacy assessment lacks mitigation plan evidence.", a?.id);
    if (a?.approvalRequired === true && !present(a?.approver)) add(issues, "PRIVACY_ASSESSMENT_APPROVAL_MISSING", "high", "Required privacy assessment approval is missing.", a?.id);
  }
  for (const i of incidents) {
    if (!present(i?.id) || !validDate(i?.detectedAt)) add(issues, "PRIVACY_INCIDENT_INTAKE_INCOMPLETE", "high", "Privacy incident lacks identifier or detection timestamp.", i?.id);
    if (!present(i?.owner) || !present(i?.severity)) add(issues, "PRIVACY_INCIDENT_OWNERSHIP_MISSING", "high", "Privacy incident lacks owner or severity.", i?.id);
    if (i?.notificationAssessmentRequired === true && !present(i?.notificationDecisionRef)) add(issues, "PRIVACY_NOTIFICATION_DECISION_MISSING", "high", "Required notification assessment lacks decision evidence.", i?.id);
    if (i?.status === "closed" && !present(i?.closureEvidenceRef)) add(issues, "PRIVACY_INCIDENT_CLOSURE_MISSING", "medium", "Closed privacy incident lacks closure evidence.", i?.id);
  }
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { requests: requests.length, processingActivities: processing.length, consentRecords: consents.length, privacyAssessments: assessments.length, privacyIncidents: incidents.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const fixture = { requests: [{ id: "req1", requestType: "access", status: "completed", receivedAt: "2026-12-01T00:00:00Z", owner: "privacy", identityVerified: true, completedAt: "2026-12-10T00:00:00Z", responseEvidenceRef: "response/1" }], processingActivities: [{ id: "proc1", purpose: "service delivery", lawfulBasis: "contract", dataCategories: "account data", retentionRuleRef: "retention/1" }], consentRecords: [{ id: "consent1", purpose: "newsletter", capturedAt: "2026-12-01T00:00:00Z", consentRequired: true, granted: true }], privacyAssessments: [], privacyIncidents: [] };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ requests: [], consentRecords: [{ id: "c2", purpose: "marketing", capturedAt: "2026-12-01T00:00:00Z", withdrawn: true, processingContinues: true }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "WITHDRAWN_CONSENT_PROCESSING_CONTINUES")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase277-governance-privacy-rights-consent-assurance-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

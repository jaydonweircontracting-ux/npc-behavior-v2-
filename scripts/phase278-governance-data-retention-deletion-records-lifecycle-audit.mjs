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
  const records = Array.isArray(input.records) ? input.records : [];
  const deletionJobs = Array.isArray(input.deletionJobs) ? input.deletionJobs : [];
  const backups = Array.isArray(input.backups) ? input.backups : [];
  const holds = Array.isArray(input.legalHolds) ? input.legalHolds : [];
  const vendors = Array.isArray(input.vendorDeletions) ? input.vendorDeletions : [];
  const disposals = Array.isArray(input.disposals) ? input.disposals : [];
  if (!records.length) add(issues, "RECORD_REGISTER_EMPTY", "critical", "No governed record or data-category entries were supplied.");
  const recordIds = new Set();
  for (const r of records) {
    const id = r?.id;
    if (!present(id)) { add(issues, "RECORD_ID_MISSING", "high", "Record entry lacks a stable identifier."); continue; }
    if (recordIds.has(id)) add(issues, "RECORD_ID_DUPLICATE", "high", "Record identifier is duplicated.", id);
    recordIds.add(id);
    if (!present(r.owner) || !present(r.dataClassification)) add(issues, "RECORD_GOVERNANCE_INCOMPLETE", "high", "Record owner or data classification is missing.", id);
    if (!present(r.retentionRuleRef) || !Number.isFinite(Number(r.retentionDays)) || Number(r.retentionDays) <= 0) add(issues, "RETENTION_RULE_INCOMPLETE", "high", "Record lacks a valid retention duration or policy reference.", id);
    if (!validDate(r.createdAt)) add(issues, "RECORD_CREATION_DATE_MISSING", "medium", "Record creation date is missing or invalid.", id);
    if (validDate(r.createdAt) && Number.isFinite(Number(r.retentionDays)) && Date.parse(r.createdAt) + Number(r.retentionDays) * 86400000 <= at.getTime()) {
      if (r.legalHold === true) add(issues, "EXPIRED_RECORD_ON_HOLD", "medium", "Retention period elapsed while record is marked under legal hold; verify hold authority and scope.", id);
      else if (r.status !== "deleted" && r.status !== "disposed") add(issues, "RETENTION_EXPIRED_RECORD_OPEN", "high", "Record has passed its retention period but is not recorded as deleted or disposed.", id);
    }
    if (r.status === "deleted" && !present(r.deletionJobId)) add(issues, "RECORD_DELETION_UNLINKED", "high", "Deleted record is not linked to a deletion job.", id);
  }
  const jobIds = new Set();
  for (const j of deletionJobs) {
    const id = j?.id;
    if (!present(id)) { add(issues, "DELETION_JOB_ID_MISSING", "high", "Deletion job lacks a stable identifier."); continue; }
    if (jobIds.has(id)) add(issues, "DELETION_JOB_ID_DUPLICATE", "high", "Deletion job identifier is duplicated.", id);
    jobIds.add(id);
    if (!present(j.scope) || !present(j.authorizedBy) || !validDate(j.authorizedAt)) add(issues, "DELETION_AUTHORIZATION_MISSING", "high", "Deletion job lacks scope or authorization evidence.", id);
    if (j.status === "completed" && (!validDate(j.completedAt) || !present(j.verificationRef))) add(issues, "DELETION_VERIFICATION_MISSING", "high", "Completed deletion lacks timestamp or independent verification evidence.", id);
    if (j.status !== "completed" && validDate(j.dueAt) && Date.parse(j.dueAt) < at.getTime()) add(issues, "DELETION_JOB_OVERDUE", "high", "Open deletion job is past its due date.", id);
    if (j.irreversible === true && !present(j.method)) add(issues, "DELETION_METHOD_UNRECORDED", "medium", "Irreversible deletion job lacks method documentation.", id);
    if (Array.isArray(j.recordIds)) for (const rid of j.recordIds) if (!recordIds.has(rid)) add(issues, "DELETION_UNKNOWN_RECORD", "high", "Deletion job references an unknown record.", id);
  }
  for (const r of records) if (present(r?.deletionJobId) && !jobIds.has(r.deletionJobId)) add(issues, "RECORD_DELETION_JOB_UNKNOWN", "high", "Record references an unknown deletion job.", r.id);

  for (const b of backups) {
    if (!present(b?.id) || !present(b?.owner)) add(issues, "BACKUP_RETENTION_RECORD_INCOMPLETE", "high", "Backup retention entry lacks identifier or owner.", b?.id);
    if (!present(b?.retentionRuleRef) || !validDate(b?.createdAt) || !Number.isFinite(Number(b?.retentionDays)) || Number(b.retentionDays) <= 0) add(issues, "BACKUP_RETENTION_RULE_INCOMPLETE", "high", "Backup lacks creation date or valid retention policy.", b?.id);
    if (validDate(b?.createdAt) && Number.isFinite(Number(b?.retentionDays)) && Date.parse(b.createdAt) + Number(b.retentionDays) * 86400000 <= at.getTime() && b?.status !== "deleted" && b?.status !== "expired") add(issues, "BACKUP_RETENTION_EXPIRED", "high", "Backup has exceeded retention but remains recorded as retained.", b?.id);
    if (b?.status === "deleted" && !present(b?.deletionEvidenceRef)) add(issues, "BACKUP_DELETION_EVIDENCE_MISSING", "high", "Deleted backup lacks deletion evidence.", b?.id);
  }

  const holdIds = new Set();
  for (const h of holds) {
    if (!present(h?.id)) { add(issues, "LEGAL_HOLD_ID_MISSING", "high", "Legal hold lacks a stable identifier."); continue; }
    if (holdIds.has(h.id)) add(issues, "LEGAL_HOLD_ID_DUPLICATE", "high", "Legal hold identifier is duplicated.", h.id);
    holdIds.add(h.id);
    if (!present(h.scope) || !present(h.authorityRef) || !present(h.owner) || !validDate(h.issuedAt)) add(issues, "LEGAL_HOLD_AUTHORITY_INCOMPLETE", "high", "Legal hold lacks scope, authority, owner, or issue date.", h.id);
    if (h.status === "released" && (!validDate(h.releasedAt) || !present(h.releaseAuthorityRef))) add(issues, "LEGAL_HOLD_RELEASE_INCOMPLETE", "high", "Released legal hold lacks release date or authority evidence.", h.id);
    if (h.status === "active" && validDate(h.reviewDueAt) && Date.parse(h.reviewDueAt) < at.getTime()) add(issues, "LEGAL_HOLD_REVIEW_OVERDUE", "high", "Active legal hold review is overdue.", h.id);
  }

  for (const v of vendors) {
    if (!present(v?.id) || !present(v?.vendorName) || !present(v?.owner)) add(issues, "VENDOR_DELETION_RECORD_INCOMPLETE", "high", "Vendor deletion record lacks identifier, vendor, or internal owner.", v?.id);
    if (v?.status === "completed" && (!validDate(v?.completedAt) || !present(v?.confirmationRef))) add(issues, "VENDOR_DELETION_CONFIRMATION_MISSING", "high", "Completed vendor deletion lacks confirmation evidence.", v?.id);
    if (v?.status !== "completed" && validDate(v?.dueAt) && Date.parse(v.dueAt) < at.getTime()) add(issues, "VENDOR_DELETION_OVERDUE", "high", "Vendor deletion request is overdue.", v?.id);
    if (v?.legalHold === true && v?.deletionRequired === true) add(issues, "VENDOR_DELETION_HOLD_CONFLICT", "high", "Vendor deletion requirement conflicts with a recorded legal hold; reconcile scope and authority.", v?.id);
  }

  for (const d of disposals) {
    if (!present(d?.id) || !present(d?.assetOrRecordRef) || !present(d?.method) || !present(d?.owner)) add(issues, "DISPOSAL_RECORD_INCOMPLETE", "high", "Disposal record lacks identifier, target, method, or owner.", d?.id);
    if (!validDate(d?.disposedAt) || !present(d?.certificateRef)) add(issues, "DISPOSAL_CERTIFICATE_MISSING", "high", "Disposal lacks timestamp or certificate/evidence reference.", d?.id);
    if (d?.sensitive === true && d?.witnessed !== true && !present(d?.independentVerificationRef)) add(issues, "SENSITIVE_DISPOSAL_UNVERIFIED", "high", "Sensitive disposal lacks witness or independent verification evidence.", d?.id);
  }

  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { records: records.length, deletionJobs: deletionJobs.length, backups: backups.length, legalHolds: holds.length, vendorDeletions: vendors.length, disposals: disposals.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const fixture = {
    records: [{ id: "rec-a", owner: "records", dataClassification: "internal", retentionRuleRef: "policy/1", retentionDays: 3650, createdAt: "2026-12-01T00:00:00Z", status: "active" }],
    deletionJobs: [{ id: "del-a", scope: "record rec-old", authorizedBy: "records-owner", authorizedAt: "2026-12-20T00:00:00Z", status: "completed", completedAt: "2026-12-21T00:00:00Z", verificationRef: "verify/1", recordIds: ["rec-a"] }],
    backups: [{ id: "backup-a", owner: "platform", retentionRuleRef: "backup-policy", createdAt: "2026-12-01T00:00:00Z", retentionDays: 365, status: "retained" }],
    legalHolds: [{ id: "hold-a", scope: "matter-1", authorityRef: "authority/1", owner: "legal", issuedAt: "2026-12-01T00:00:00Z", status: "active", reviewDueAt: "2027-06-01T00:00:00Z" }],
    vendorDeletions: [{ id: "vd-a", vendorName: "Vendor A", owner: "procurement", status: "completed", completedAt: "2026-12-20T00:00:00Z", confirmationRef: "vendor-confirmation/1" }],
    disposals: [{ id: "disp-a", assetOrRecordRef: "media/1", method: "certified destruction", owner: "security", disposedAt: "2026-12-20T00:00:00Z", certificateRef: "certificate/1", sensitive: true, witnessed: true }]
  };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ records: [{ id: "expired", owner: "records", dataClassification: "restricted", retentionRuleRef: "p1", retentionDays: 1, createdAt: "2026-01-01T00:00:00Z", status: "active" }], backups: [{ id: "b1", owner: "ops", retentionRuleRef: "bpol", createdAt: "2025-01-01T00:00:00Z", retentionDays: 30, status: "retained" }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "RETENTION_EXPIRED_RECORD_OPEN") || !bad.issues.some(x => x.code === "BACKUP_RETENTION_EXPIRED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase278-governance-data-retention-deletion-records-lifecycle-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

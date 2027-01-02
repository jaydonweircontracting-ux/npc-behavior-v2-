#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DAY = 86400000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const d = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function addDays(date, days) {
  return new Date(Date.parse(date + "T00:00:00.000Z") + days * DAY).toISOString().slice(0, 10);
}
function issue(issues, code, severity, evidenceId, message) {
  issues.push({ code, severity, evidenceId: evidenceId ?? null, message });
}
export function evaluate(input, now = new Date().toISOString().slice(0, 10)) {
  const issues = [];
  if (!validDate(now)) throw new Error("now must be a valid YYYY-MM-DD date");
  if (!input || typeof input !== "object" || !Array.isArray(input.records)) {
    throw new Error("input.records must be an array");
  }
  const seen = new Set();
  for (const [index, r] of input.records.entries()) {
    const id = typeof r?.evidenceId === "string" && r.evidenceId.trim() ? r.evidenceId.trim() : null;
    if (!id) issue(issues, "EVIDENCE_ID_MISSING", "high", null, \`Record \${index} has no evidenceId.\`);
    else if (seen.has(id)) issue(issues, "EVIDENCE_ID_DUPLICATE", "high", id, "Evidence identifier is duplicated.");
    else seen.add(id);
    if (!r || typeof r !== "object") continue;
    if (!r.classification || typeof r.classification !== "string") {
      issue(issues, "CLASSIFICATION_MISSING", "medium", id, "Evidence classification is missing.");
    }
    const retention = r.retention;
    if (!retention || !Number.isInteger(retention.periodDays) || retention.periodDays < 0) {
      issue(issues, "RETENTION_SCHEDULE_INVALID", "high", id, "A non-negative integer retention period is required.");
    }
    if (!validDate(retention?.startDate)) {
      issue(issues, "RETENTION_START_DATE_INVALID", "high", id, "Retention startDate must be a valid calendar date.");
    } else if (retention && Number.isInteger(retention.periodDays) && retention.periodDays >= 0) {
      const expected = addDays(retention.startDate, retention.periodDays);
      if (!validDate(retention.expiryDate)) {
        issue(issues, "RETENTION_EXPIRY_MISSING", "high", id, "A valid calculated expiryDate is required.");
      } else if (retention.expiryDate !== expected) {
        issue(issues, "RETENTION_EXPIRY_MISMATCH", "high", id, \`expiryDate should be \${expected} for the supplied start date and period.\`);
      }
      if (validDate(retention.reviewDueDate) && retention.reviewDueDate < now) {
        issue(issues, "RETENTION_REVIEW_OVERDUE", "medium", id, "Scheduled retention review is overdue.");
      } else if (retention.reviewDueDate != null && !validDate(retention.reviewDueDate)) {
        issue(issues, "RETENTION_REVIEW_DATE_INVALID", "medium", id, "reviewDueDate must be a valid calendar date when supplied.");
      }
    }
    const holds = Array.isArray(r.legalHolds) ? r.legalHolds : [];
    if (r.legalHolds != null && !Array.isArray(r.legalHolds)) {
      issue(issues, "LEGAL_HOLDS_INVALID", "high", id, "legalHolds must be an array.");
    }
    for (const hold of holds) {
      if (!hold?.holdId || !validDate(hold.placedAt)) {
        issue(issues, "LEGAL_HOLD_TRACEABILITY_INCOMPLETE", "high", id, "Each legal hold requires holdId and a valid placedAt date.");
      }
      if (hold?.releasedAt != null && (!validDate(hold.releasedAt) || (validDate(hold.placedAt) && hold.releasedAt < hold.placedAt))) {
        issue(issues, "LEGAL_HOLD_RELEASE_INVALID", "high", id, "Hold release date is invalid or precedes placement.");
      }
    }
    const activeHold = holds.some(h => h && h.releasedAt == null);
    const disposal = r.disposal;
    if (disposal && disposal.status === "disposed") {
      if (activeHold) issue(issues, "DISPOSAL_DURING_ACTIVE_LEGAL_HOLD", "critical", id, "Evidence is marked disposed while a legal hold remains active.");
      if (!disposal.approvedBy || !validDate(disposal.approvalDate) || !disposal.recordId || !disposal.method || !validDate(disposal.disposedAt)) {
        issue(issues, "DISPOSAL_AUTHORIZATION_INCOMPLETE", "high", id, "Completed disposal requires approver, approval date, recordId, method and disposal date.");
      }
      if (validDate(retention?.expiryDate) && validDate(disposal.disposedAt) && disposal.disposedAt < retention.expiryDate) {
        issue(issues, "PREMATURE_DISPOSAL", "high", id, "Evidence was disposed before its recorded retention expiry.");
      }
      if (validDate(disposal.approvalDate) && validDate(disposal.disposedAt) && disposal.approvalDate > disposal.disposedAt) {
        issue(issues, "DISPOSAL_APPROVAL_AFTER_EVENT", "high", id, "Disposal approval is dated after the disposal event.");
      }
    } else if (disposal && disposal.status !== "pending" && disposal.status !== "not_applicable") {
      issue(issues, "DISPOSAL_STATUS_UNKNOWN", "medium", id, "Disposal status must be disposed, pending or not_applicable.");
    }
    if (activeHold && disposal?.status === "pending") {
      issue(issues, "DISPOSAL_PENDING_ON_HELD_EVIDENCE", "medium", id, "Pending disposal should be suspended while a legal hold is active.");
    }
    if (r.owner == null || String(r.owner).trim() === "") {
      issue(issues, "EVIDENCE_OWNER_MISSING", "medium", id, "Evidence lifecycle owner is missing.");
    }
  }
  const counts = issues.reduce((a, x) => (a[x.severity] = (a[x.severity] || 0) + 1, a), {});
  const blocked = issues.some(x => x.severity === "critical" || x.severity === "high");
  return {
    schemaVersion: 1, readOnly: true, mutated: false,
    status: blocked ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    evaluatedAt: now, recordsEvaluated: input.records.length,
    issueCount: issues.length, severityCounts: counts, issues
  };
}
function selfTest() {
  const good = { records: [{
    evidenceId: "EV-001", classification: "audit-evidence", owner: "records-owner",
    retention: { periodDays: 365, startDate: "2026-01-01", expiryDate: "2027-01-01", reviewDueDate: "2027-01-01" },
    legalHolds: [], disposal: { status: "not_applicable" }
  }] };
  const bad = { records: [{
    evidenceId: "EV-002", classification: "restricted", owner: "records-owner",
    retention: { periodDays: 30, startDate: "2026-01-01", expiryDate: "2026-01-30" },
    legalHolds: [{ holdId: "H-1", placedAt: "2026-01-10" }],
    disposal: { status: "disposed", disposedAt: "2026-02-01" }
  }] };
  const a = evaluate(good, "2027-01-01");
  const b = evaluate(bad, "2027-01-01");
  if (a.status !== "PASS" || b.status !== "BLOCKED" ||
      !b.issues.some(x => x.code === "DISPOSAL_DURING_ACTIVE_LEGAL_HOLD")) {
    throw new Error("Self-test failed.");
  }
  return { status: "PASS", cases: 2 };
}
function confinedFile(arg) {
  const resolved = path.resolve(ROOT, arg);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root.");
  return resolved;
}
if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else {
  const args = process.argv.slice(2);
  const inputIndex = args.indexOf("--input");
  const outputIndex = args.indexOf("--output");
  if (inputIndex < 0 || !args[inputIndex + 1]) {
    process.stderr.write("Usage: node scripts/phase264-governance-evidence-retention-legal-hold-audit.mjs --input <register.json> [--output <report.json>]\n");
    process.exit(2);
  }
  try {
    const data = JSON.parse(fs.readFileSync(confinedFile(args[inputIndex + 1]), "utf8"));
    const report = evaluate(data);
    const json = JSON.stringify(report, null, 2) + "\n";
    if (outputIndex >= 0 && args[outputIndex + 1]) fs.writeFileSync(confinedFile(args[outputIndex + 1]), json);
    else process.stdout.write(json);
    if (report.status === "BLOCKED") process.exitCode = 1;
  } catch (error) {
    process.stderr.write(String(error?.message || error) + "\n");
    process.exitCode = 2;
  }
}
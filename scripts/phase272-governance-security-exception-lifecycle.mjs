#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const LEVELS = new Set(["low", "moderate", "medium", "high", "critical"]);

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const exceptions = Array.isArray(data.exceptions) ? data.exceptions : [];
  if (!Array.isArray(data.exceptions)) issues.push({ code: "EXCEPTIONS_ARRAY_MISSING", severity: "BLOCKER", path: "exceptions" });
  const ids = new Set();

  exceptions.forEach((entry, index) => {
    const id = str(entry && entry.id);
    if (!id) issues.push({ code: "EXCEPTION_ID_MISSING", severity: "BLOCKER", path: "exceptions[" + index + "].id" });
    else if (ids.has(id)) issues.push({ code: "EXCEPTION_ID_DUPLICATE", severity: "BLOCKER", exceptionId: id });
    ids.add(id);
    for (const field of ["controlRef", "businessJustification", "scope", "owner", "requestedBy"]) {
      if (!str(entry && entry[field])) issues.push({ code: "EXCEPTION_FIELD_MISSING", severity: "BLOCKER", exceptionId: id, field });
    }
    const status = str(entry && entry.status).toLowerCase();
    if (!["pending", "approved", "rejected", "expired", "revoked"].includes(status)) {
      issues.push({ code: "EXCEPTION_STATUS_INVALID", severity: "BLOCKER", exceptionId: id });
    }
    const risk = str(entry && entry.residualRisk).toLowerCase();
    if (!LEVELS.has(risk)) issues.push({ code: "EXCEPTION_RESIDUAL_RISK_INVALID", severity: "BLOCKER", exceptionId: id });
    const requestedAt = date(entry && entry.requestedAt);
    const approvedAt = date(entry && entry.approvedAt);
    const expiresAt = date(entry && entry.expiresAt);
    if (requestedAt === null) issues.push({ code: "EXCEPTION_REQUEST_DATE_INVALID", severity: "BLOCKER", exceptionId: id });
    if (status === "approved") {
      if (!str(entry && entry.approvedBy)) issues.push({ code: "EXCEPTION_APPROVER_MISSING", severity: "BLOCKER", exceptionId: id });
      if (str(entry && entry.approvedBy) && str(entry.approvedBy) === str(entry && entry.requestedBy)) {
        issues.push({ code: "EXCEPTION_APPROVAL_NOT_INDEPENDENT", severity: "BLOCKER", exceptionId: id });
      }
      if (approvedAt === null || requestedAt === null || approvedAt < requestedAt) {
        issues.push({ code: "EXCEPTION_APPROVAL_CHRONOLOGY_INVALID", severity: "BLOCKER", exceptionId: id });
      }
      if (expiresAt === null || (approvedAt !== null && expiresAt <= approvedAt)) {
        issues.push({ code: "EXCEPTION_EXPIRY_INVALID", severity: "BLOCKER", exceptionId: id });
      }
      if (!str(entry && entry.compensatingControls)) issues.push({ code: "EXCEPTION_COMPENSATING_CONTROLS_MISSING", severity: "BLOCKER", exceptionId: id });
      if (!str(entry && entry.reviewCadence)) issues.push({ code: "EXCEPTION_REVIEW_CADENCE_MISSING", severity: "BLOCKER", exceptionId: id });
      if (status === "approved" && entry && entry.permanent === true) {
        issues.push({ code: "PERMANENT_EXCEPTION_PROHIBITED", severity: "BLOCKER", exceptionId: id });
      }
    }
    if (status === "rejected" && !str(entry && entry.rejectionReason)) {
      issues.push({ code: "EXCEPTION_REJECTION_REASON_MISSING", severity: "WARNING", exceptionId: id });
    }
    if (status === "revoked" && (!str(entry && entry.revokedBy) || date(entry && entry.revokedAt) === null)) {
      issues.push({ code: "EXCEPTION_REVOCATION_RECORD_INCOMPLETE", severity: "BLOCKER", exceptionId: id });
    }
    if (status === "expired" && expiresAt === null) issues.push({ code: "EXPIRED_EXCEPTION_HAS_NO_EXPIRY", severity: "BLOCKER", exceptionId: id });
    if (risk === "critical" && status === "approved") {
      issues.push({ code: "CRITICAL_RESIDUAL_RISK_REQUIRES_EXTERNAL_REVIEW", severity: "BLOCKER", exceptionId: id });
    }
  });

  const blockerCount = issues.filter((x) => x.severity === "BLOCKER").length;
  const warningCount = issues.filter((x) => x.severity === "WARNING").length;
  return { schemaVersion: 1, audit: "GOVERNANCE_SECURITY_EXCEPTION_LIFECYCLE", status: blockerCount ? "BLOCKED" : "PASS", readOnly: true, mutated: false, summary: { exceptionCount: exceptions.length, blockerCount, warningCount }, issues };
}

function selfTest() {
  const valid = evaluate({ exceptions: [{ id: "EX-1", controlRef: "CTRL-1", businessJustification: "temporary migration window", scope: "legacy endpoint", owner: "service-owner", requestedBy: "engineer", status: "approved", residualRisk: "moderate", requestedAt: "2026-12-01T09:00:00Z", approvedAt: "2026-12-01T10:00:00Z", approvedBy: "risk-owner", expiresAt: "2027-01-01T00:00:00Z", compensatingControls: "monitoring and restricted access", reviewCadence: "weekly" }] });
  if (valid.status !== "PASS") throw new Error("valid exception fixture failed: " + JSON.stringify(valid.issues));
  const invalid = evaluate({ exceptions: [{ id: "EX-2", controlRef: "CTRL-2", businessJustification: "urgent", scope: "all systems", owner: "owner", requestedBy: "same", approvedBy: "same", status: "approved", residualRisk: "critical", requestedAt: "2026-12-02", approvedAt: "2026-12-01", expiresAt: "2026-11-30", compensatingControls: "", reviewCadence: "" }] });
  const codes = new Set(invalid.issues.map((x) => x.code));
  for (const code of ["EXCEPTION_APPROVAL_NOT_INDEPENDENT", "EXCEPTION_APPROVAL_CHRONOLOGY_INVALID", "EXCEPTION_EXPIRY_INVALID", "EXCEPTION_COMPENSATING_CONTROLS_MISSING", "CRITICAL_RESIDUAL_RISK_REQUIRES_EXTERNAL_REVIEW"]) {
    if (!codes.has(code)) throw new Error("negative fixture missing " + code);
  }
  return { status: "PASS", validFixture: valid.status, invalidExceptionBlocked: invalid.status, negativeCases: 5 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); return; }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase272-governance-security-exception-lifecycle.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

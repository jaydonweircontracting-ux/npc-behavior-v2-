#!/usr/bin/env node
/**
 * Phase275 — Security exception closure and revocation evidence audit.
 * Read-only validator. Input JSON: { exceptions: [], closureRecords: [], revocationRecords: [] }.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function evaluate(input) {
  const blockers = [], warnings = [], checks = [];
  const check = (ok, code, message, severity = "BLOCK") => {
    checks.push({ code, passed: !!ok, severity });
    if (!ok) (severity === "BLOCK" ? blockers : warnings).push({ code, message });
  };
  const exceptions = Array.isArray(input?.exceptions) ? input.exceptions : [];
  const closures = Array.isArray(input?.closureRecords) ? input.closureRecords : [];
  const revocations = Array.isArray(input?.revocationRecords) ? input.revocationRecords : [];
  check(Array.isArray(input?.exceptions), "EXCEPTIONS_ARRAY", "exceptions must be an array");
  check(Array.isArray(input?.closureRecords), "CLOSURES_ARRAY", "closureRecords must be an array");
  check(Array.isArray(input?.revocationRecords), "REVOCATIONS_ARRAY", "revocationRecords must be an array");

  const exceptionIds = new Set();
  for (const e of exceptions) {
    const id = typeof e?.id === "string" ? e.id.trim() : "";
    check(!!id, "EXCEPTION_ID", "exception id is required");
    if (id) { check(!exceptionIds.has(id), "EXCEPTION_ID_UNIQUE", `duplicate exception id ${id}`); exceptionIds.add(id); }
    check(["pending", "approved", "rejected", "expired", "closed", "revoked"].includes(e?.status), "EXCEPTION_STATUS", `invalid status for ${id || "unknown"}`);
  }

  const closureIds = new Set();
  const closureByException = new Map();
  for (const c of closures) {
    const id = typeof c?.id === "string" ? c.id.trim() : "";
    check(!!id, "CLOSURE_ID", "closure record id is required");
    if (id) { check(!closureIds.has(id), "CLOSURE_ID_UNIQUE", `duplicate closure id ${id}`); closureIds.add(id); }
    const ex = exceptions.find(e => e?.id === c?.exceptionId);
    check(!!ex, "CLOSURE_EXCEPTION_LINK", `closure ${id || "unknown"} references missing exception`);
    check(!!c?.closedAt, "CLOSED_AT", `closure ${id || "unknown"} lacks closedAt`);
    check(!!c?.closedBy, "CLOSED_BY", `closure ${id || "unknown"} lacks closedBy`);
    check(!!c?.closureReason, "CLOSURE_REASON", `closure ${id || "unknown"} lacks closureReason`);
    check(!!c?.evidenceRef, "CLOSURE_EVIDENCE", `closure ${id || "unknown"} lacks evidenceRef`);
    const closedAt = Date.parse(c?.closedAt);
    check(Number.isFinite(closedAt), "CLOSED_AT_VALID", `closure ${id || "unknown"} has invalid closedAt`);
    if (ex && Number.isFinite(closedAt)) {
      if (!closureByException.has(ex.id)) closureByException.set(ex.id, []);
      closureByException.get(ex.id).push(closedAt);
      if (ex.approvedAt) {
        const approvedAt = Date.parse(ex.approvedAt);
        if (Number.isFinite(approvedAt)) check(closedAt >= approvedAt, "CLOSURE_CHRONOLOGY", `closure ${id || "unknown"} predates approval`);
      }
      check(["closed", "revoked"].includes(ex.status), "CLOSURE_FINAL_STATUS", `exception ${ex.id} has closure evidence but status is not closed/revoked`, "WARN");
    }
  }

  const revocationIds = new Set();
  const revokedByException = new Map();
  for (const r of revocations) {
    const id = typeof r?.id === "string" ? r.id.trim() : "";
    check(!!id, "REVOCATION_ID", "revocation record id is required");
    if (id) { check(!revocationIds.has(id), "REVOCATION_ID_UNIQUE", `duplicate revocation id ${id}`); revocationIds.add(id); }
    const ex = exceptions.find(e => e?.id === r?.exceptionId);
    check(!!ex, "REVOCATION_EXCEPTION_LINK", `revocation ${id || "unknown"} references missing exception`);
    check(!!r?.revokedBy, "REVOKED_BY", `revocation ${id || "unknown"} lacks revokedBy`);
    check(!!r?.revocationReason, "REVOCATION_REASON", `revocation ${id || "unknown"} lacks revocationReason`);
    check(!!r?.revokedAt, "REVOKED_AT", `revocation ${id || "unknown"} lacks revokedAt`);
    check(!!r?.accessDisabledAt, "ACCESS_DISABLED_AT", `revocation ${id || "unknown"} lacks accessDisabledAt`);
    check(!!r?.verificationEvidenceRef, "REVOCATION_VERIFICATION", `revocation ${id || "unknown"} lacks verificationEvidenceRef`);
    const revokedAt = Date.parse(r?.revokedAt), disabledAt = Date.parse(r?.accessDisabledAt);
    check(Number.isFinite(revokedAt), "REVOKED_AT_VALID", `revocation ${id || "unknown"} has invalid revokedAt`);
    check(Number.isFinite(disabledAt), "ACCESS_DISABLED_AT_VALID", `revocation ${id || "unknown"} has invalid accessDisabledAt`);
    if (Number.isFinite(revokedAt) && Number.isFinite(disabledAt)) check(disabledAt <= revokedAt, "ACCESS_DISABLE_CHRONOLOGY", `access for revocation ${id || "unknown"} was disabled after recorded revocation`);
    if (ex && Number.isFinite(revokedAt)) {
      if (!revokedByException.has(ex.id)) revokedByException.set(ex.id, []);
      revokedByException.get(ex.id).push(revokedAt);
      if (ex.approvedAt) {
        const approvedAt = Date.parse(ex.approvedAt);
        if (Number.isFinite(approvedAt)) check(revokedAt >= approvedAt, "REVOCATION_CHRONOLOGY", `revocation ${id || "unknown"} predates approval`);
      }
      check(ex.status === "revoked", "REVOCATION_FINAL_STATUS", `exception ${ex.id} is not marked revoked`);
    }
  }

  for (const e of exceptions) {
    if (e?.status === "closed") check((closureByException.get(e.id) || []).length > 0, "CLOSED_EXCEPTION_EVIDENCE", `closed exception ${e.id} has no closure record`);
    if (e?.status === "revoked") check((revokedByException.get(e.id) || []).length > 0, "REVOKED_EXCEPTION_EVIDENCE", `revoked exception ${e.id} has no revocation record`);
    if (e?.status === "approved") check(false, "OPEN_EXCEPTION_REMAINS", `approved exception ${e.id} remains open; closure is not required unless the exception is ending`, "WARN");
  }

  return {
    phase: 275,
    status: blockers.length ? "BLOCKED" : warnings.length ? "WARN" : "PASS",
    checks, blockers, warnings,
    totals: { exceptions: exceptions.length, closureRecords: closures.length, revocationRecords: revocations.length, checks: checks.length }
  };
}

function selfTest() {
  const valid = {
    exceptions: [
      { id: "EX-C", status: "closed", approvedAt: "2026-01-01T00:00:00Z" },
      { id: "EX-R", status: "revoked", approvedAt: "2026-01-01T00:00:00Z" }
    ],
    closureRecords: [{ id: "CL-1", exceptionId: "EX-C", closedAt: "2026-12-01T00:00:00Z", closedBy: "security-owner", closureReason: "control replaced", evidenceRef: "ticket-closure-1" }],
    revocationRecords: [{ id: "RV-1", exceptionId: "EX-R", revokedBy: "security-owner", revocationReason: "risk threshold exceeded", accessDisabledAt: "2026-12-01T00:00:00Z", revokedAt: "2026-12-01T00:01:00Z", verificationEvidenceRef: "access-check-1" }]
  };
  const invalid = {
    exceptions: [{ id: "EX-B", status: "revoked", approvedAt: "2026-12-01T00:00:00Z" }],
    closureRecords: [],
    revocationRecords: [{ id: "RV-B", exceptionId: "EX-B", revokedBy: "", revocationReason: "", accessDisabledAt: "2026-12-03T00:00:00Z", revokedAt: "2026-12-02T00:00:00Z" }]
  };
  const a = evaluate(valid), b = evaluate(invalid);
  const passed = a.status === "PASS" && b.status === "BLOCKED" && b.blockers.length >= 5;
  return { test: "phase275-self-test", passed, validStatus: a.status, invalidStatus: b.status, negativeChecks: b.blockers.map(x => x.code) };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes("--self-test")) {
    const result = selfTest(); console.log(JSON.stringify(result, null, 2)); if (!result.passed) process.exitCode = 1;
  } else {
    const i = process.argv.indexOf("--input");
    if (i < 0 || !process.argv[i + 1]) { console.error("Usage: node phase275-governance-security-closure-revocation.mjs --input <register.json> | --self-test"); process.exit(2); }
    const root = process.cwd(), file = path.resolve(root, process.argv[i + 1]);
    if (file !== root && !file.startsWith(root + path.sep)) { console.error("Input must remain inside repository root"); process.exit(2); }
    try { const result = evaluate(JSON.parse(fs.readFileSync(file, "utf8"))); console.log(JSON.stringify(result, null, 2)); if (result.status === "BLOCKED") process.exitCode = 2; }
    catch (err) { console.error(err.message); process.exit(2); }
  }
}

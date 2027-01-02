#!/usr/bin/env node
/** Phase 409 — Evidence Retention, Legal Hold and Disposition Readiness Audit. */
import fs from "node:fs";

const str = value => typeof value === "string" ? value.trim() : "";
const arr = value => Array.isArray(value) ? value : [];
const time = value => {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const add = (issues, severity, code, entityId, message) =>
  issues.push({ severity, code, entityId: str(entityId) || null, message });

export function evaluate(input = {}) {
  const issues = [];
  const now = time(input.now);
  if (now === null) throw new Error("now must be a valid ISO-compatible date string");
  const evidence = arr(input.evidence);
  const holds = arr(input.legalHolds);
  const dispositions = arr(input.dispositions);
  const evidenceIds = new Set();
  const holdIds = new Set();
  const dispositionIds = new Set();
  const byEvidence = new Map();

  for (const item of evidence) {
    const id = str(item?.id);
    if (!id) { add(issues, "BLOCKED", "EVIDENCE_ID_MISSING", null, "Evidence record has no id."); continue; }
    if (evidenceIds.has(id)) add(issues, "BLOCKED", "EVIDENCE_ID_DUPLICATE", id, "Evidence id is duplicated.");
    evidenceIds.add(id);
    if (!str(item.owner)) add(issues, "REVIEW", "EVIDENCE_OWNER_MISSING", id, "Evidence owner is not recorded.");
    const created = time(item.createdAt);
    if (created === null) add(issues, "REVIEW", "EVIDENCE_CREATED_AT_INVALID", id, "Evidence creation date is missing or invalid.");
    else if (created > now) add(issues, "BLOCKED", "EVIDENCE_CREATED_IN_FUTURE", id, "Evidence creation date is in the future.");
    const expiry = time(item.retentionUntil);
    if (expiry === null) add(issues, "REVIEW", "RETENTION_DATE_MISSING", id, "Retention deadline is missing or invalid.");
    else if (expiry <= now) add(issues, "REVIEW", "RETENTION_EXPIRED", id, "Retention deadline has passed; disposition review is required.");
    if (item.dispositionId) {
      const key = str(item.dispositionId);
      if (!byEvidence.has(id)) byEvidence.set(id, []);
      byEvidence.get(id).push(key);
    }
  }

  for (const hold of holds) {
    const id = str(hold?.id);
    if (!id) { add(issues, "BLOCKED", "HOLD_ID_MISSING", null, "Legal hold has no id."); continue; }
    if (holdIds.has(id)) add(issues, "BLOCKED", "HOLD_ID_DUPLICATE", id, "Legal hold id is duplicated.");
    holdIds.add(id);
    if (!str(hold.owner)) add(issues, "REVIEW", "HOLD_OWNER_MISSING", id, "Legal hold owner is not recorded.");
    if (!str(hold.reason)) add(issues, "REVIEW", "HOLD_REASON_MISSING", id, "Legal hold reason is not recorded.");
    const start = time(hold.startedAt);
    if (start === null) add(issues, "REVIEW", "HOLD_START_INVALID", id, "Legal hold start date is missing or invalid.");
    else if (start > now) add(issues, "BLOCKED", "HOLD_START_IN_FUTURE", id, "Legal hold starts in the future.");
    if (hold.endedAt) {
      const end = time(hold.endedAt);
      if (end === null) add(issues, "BLOCKED", "HOLD_END_INVALID", id, "Legal hold end date is invalid.");
      else if (start !== null && end < start) add(issues, "BLOCKED", "HOLD_END_BEFORE_START", id, "Legal hold ends before it starts.");
      else if (end > now) add(issues, "BLOCKED", "HOLD_END_IN_FUTURE", id, "Legal hold end date is in the future.");
    }
    for (const evidenceId of arr(hold.evidenceIds).map(str).filter(Boolean)) {
      if (!evidenceIds.has(evidenceId)) add(issues, "BLOCKED", "HOLD_EVIDENCE_UNKNOWN", id, `Legal hold references unknown evidence ${evidenceId}.`);
    }
  }

  const activeHoldEvidence = new Set();
  for (const hold of holds) {
    const start = time(hold?.startedAt);
    const end = hold?.endedAt ? time(hold.endedAt) : null;
    if (start !== null && start <= now && (!hold.endedAt || (end !== null && end >= now))) {
      for (const evidenceId of arr(hold.evidenceIds).map(str)) activeHoldEvidence.add(evidenceId);
    }
  }

  for (const disposition of dispositions) {
    const id = str(disposition?.id);
    if (!id) { add(issues, "BLOCKED", "DISPOSITION_ID_MISSING", null, "Disposition record has no id."); continue; }
    if (dispositionIds.has(id)) add(issues, "BLOCKED", "DISPOSITION_ID_DUPLICATE", id, "Disposition id is duplicated.");
    dispositionIds.add(id);
    const evidenceId = str(disposition.evidenceId);
    if (!evidenceIds.has(evidenceId)) add(issues, "BLOCKED", "DISPOSITION_EVIDENCE_UNKNOWN", id, "Disposition references unknown evidence.");
    if (!str(disposition.approvedBy)) add(issues, "REVIEW", "DISPOSITION_APPROVER_MISSING", id, "Disposition approver is not recorded.");
    if (!str(disposition.method)) add(issues, "REVIEW", "DISPOSITION_METHOD_MISSING", id, "Disposition method is not recorded.");
    const completed = time(disposition.completedAt);
    if (completed === null) add(issues, "REVIEW", "DISPOSITION_DATE_INVALID", id, "Disposition completion date is missing or invalid.");
    else if (completed > now) add(issues, "BLOCKED", "DISPOSITION_IN_FUTURE", id, "Disposition completion date is in the future.");
    if (activeHoldEvidence.has(evidenceId)) add(issues, "BLOCKED", "DISPOSITION_DURING_ACTIVE_HOLD", id, "Evidence is subject to an active legal hold and must not be disposed.");
  }

  for (const item of evidence) {
    const id = str(item?.id);
    if (!id) continue;
    const refs = byEvidence.get(id) || [];
    if (new Set(refs).size > 1) add(issues, "BLOCKED", "MULTIPLE_DISPOSITIONS_DECLARED", id, "Evidence references multiple disposition records.");
    for (const dispositionId of refs) {
      if (!dispositionIds.has(dispositionId)) add(issues, "BLOCKED", "DISPOSITION_REFERENCE_UNKNOWN", id, `Evidence references unknown disposition ${dispositionId}.`);
    }
    if (item.disposed === true && refs.length === 0) add(issues, "BLOCKED", "DISPOSED_WITHOUT_RECORD", id, "Evidence is marked disposed without a disposition record.");
    if (activeHoldEvidence.has(id) && item.disposed === true) add(issues, "BLOCKED", "HELD_EVIDENCE_MARKED_DISPOSED", id, "Evidence under active legal hold is marked disposed.");
  }

  const counts = issues.reduce((result, issue) => {
    result[issue.severity] += 1;
    return result;
  }, { BLOCKED: 0, REVIEW: 0 });
  return {
    phase: 409,
    audit: "evidence-retention-legal-hold-disposition-readiness",
    status: counts.BLOCKED ? "BLOCKED" : counts.REVIEW ? "REVIEW" : "PASS",
    counts,
    evidenceCount: evidence.length,
    legalHoldCount: holds.length,
    dispositionCount: dispositions.length,
    activeHoldEvidenceCount: activeHoldEvidence.size,
    issues
  };
}

export function selfTest() {
  const clean = evaluate({
    now: "2027-01-02T12:00:00Z",
    evidence: [{ id: "E1", owner: "records", createdAt: "2026-12-01T00:00:00Z", retentionUntil: "2027-12-01T00:00:00Z" }],
    legalHolds: [{ id: "H1", owner: "legal", reason: "Matter 42", startedAt: "2026-12-15T00:00:00Z", evidenceIds: ["E1"] }],
    dispositions: []
  });
  if (clean.status !== "PASS") throw new Error("clean fixture should PASS");
  const held = evaluate({
    now: "2027-01-02T12:00:00Z",
    evidence: [{ id: "E1", owner: "records", createdAt: "2026-12-01T00:00:00Z", retentionUntil: "2026-12-31T00:00:00Z", disposed: true }],
    legalHolds: [{ id: "H1", owner: "legal", reason: "Matter 42", startedAt: "2026-12-15T00:00:00Z", evidenceIds: ["E1"] }],
    dispositions: [{ id: "D1", evidenceId: "E1", approvedBy: "manager", method: "secure-delete", completedAt: "2027-01-01T00:00:00Z" }]
  });
  if (held.status !== "BLOCKED" || !held.issues.some(issue => issue.code === "DISPOSITION_DURING_ACTIVE_HOLD")) {
    throw new Error("active legal hold must block disposition");
  }
  const expired = evaluate({
    now: "2027-01-02T12:00:00Z",
    evidence: [{ id: "E2", owner: "records", createdAt: "2026-01-01T00:00:00Z", retentionUntil: "2026-12-31T00:00:00Z" }]
  });
  if (!expired.issues.some(issue => issue.code === "RETENTION_EXPIRED")) throw new Error("expired retention must be flagged");
  return { ok: true, checks: 3 };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    if (process.argv.includes("--self-test")) console.log(JSON.stringify(selfTest(), null, 2));
    else {
      const inputPath = process.argv[2];
      if (!inputPath) throw new Error("Usage: node phase409-...mjs <input.json> [output.json] | --self-test");
      const result = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
      const output = JSON.stringify(result, null, 2);
      if (process.argv[3]) fs.writeFileSync(process.argv[3], output + "\n");
      else console.log(output);
      if (result.status === "BLOCKED") process.exitCode = 2;
      else if (result.status === "REVIEW") process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}

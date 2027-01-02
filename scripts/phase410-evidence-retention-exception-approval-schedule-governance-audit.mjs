#!/usr/bin/env node
/** Phase 410 — Evidence Retention Exception Approval and Schedule Governance Audit. */
import fs from "node:fs";

const str = value => typeof value === "string" ? value.trim() : "";
const arr = value => Array.isArray(value) ? value : [];
const date = value => {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const add = (issues, severity, code, entityId, message) =>
  issues.push({ severity, code, entityId: str(entityId) || null, message });

export function evaluate(input = {}) {
  const now = date(input.now);
  if (now === null) throw new Error("now must be a valid ISO-compatible date string");
  const issues = [];
  const schedules = arr(input.schedules);
  const exceptions = arr(input.exceptions);
  const scheduleIds = new Set();
  const exceptionIds = new Set();
  const schedulesById = new Map();
  const approvedExceptions = [];
  const scheduleFor = id => schedulesById.get(str(id));

  for (const schedule of schedules) {
    const id = str(schedule?.id);
    if (!id) { add(issues, "BLOCKED", "SCHEDULE_ID_MISSING", null, "Retention schedule has no id."); continue; }
    if (scheduleIds.has(id)) add(issues, "BLOCKED", "SCHEDULE_ID_DUPLICATE", id, "Retention schedule id is duplicated.");
    else { scheduleIds.add(id); schedulesById.set(id, schedule); }
    if (!str(schedule.owner)) add(issues, "REVIEW", "SCHEDULE_OWNER_MISSING", id, "Schedule owner is not recorded.");
    if (!str(schedule.name)) add(issues, "REVIEW", "SCHEDULE_NAME_MISSING", id, "Schedule name is not recorded.");
    if (!str(schedule.authority)) add(issues, "REVIEW", "SCHEDULE_AUTHORITY_MISSING", id, "Schedule authority or policy reference is not recorded.");
    if (!Number.isInteger(schedule.retentionDays) || schedule.retentionDays < 0)
      add(issues, "REVIEW", "RETENTION_PERIOD_INVALID", id, "Retention period must be a non-negative integer number of days.");
    const start = date(schedule.effectiveFrom);
    const end = schedule.effectiveTo ? date(schedule.effectiveTo) : null;
    if (start === null) add(issues, "REVIEW", "SCHEDULE_EFFECTIVE_FROM_INVALID", id, "Schedule effective-from date is missing or invalid.");
    else if (start > now) add(issues, "REVIEW", "SCHEDULE_NOT_YET_EFFECTIVE", id, "Schedule becomes effective in the future.");
    if (schedule.effectiveTo && end === null) add(issues, "BLOCKED", "SCHEDULE_EFFECTIVE_TO_INVALID", id, "Schedule effective-to date is invalid.");
    if (start !== null && end !== null && end < start)
      add(issues, "BLOCKED", "SCHEDULE_DATE_RANGE_INVALID", id, "Schedule ends before it becomes effective.");
    if (schedule.reviewDueAt) {
      const review = date(schedule.reviewDueAt);
      if (review === null) add(issues, "REVIEW", "SCHEDULE_REVIEW_DATE_INVALID", id, "Schedule review date is invalid.");
      else if (review <= now) add(issues, "REVIEW", "SCHEDULE_REVIEW_OVERDUE", id, "Schedule governance review is due or overdue.");
    } else add(issues, "REVIEW", "SCHEDULE_REVIEW_DATE_MISSING", id, "Schedule governance review date is not recorded.");
  }

  const byPolicy = new Map();
  for (const schedule of schedules) {
    const policy = str(schedule.policyKey);
    if (!policy) continue;
    const bucket = byPolicy.get(policy) || [];
    bucket.push(schedule);
    byPolicy.set(policy, bucket);
  }
  for (const [policy, entries] of byPolicy) {
    const ordered = entries.map(item => ({ item, start: date(item.effectiveFrom), end: item.effectiveTo ? date(item.effectiveTo) : Infinity }))
      .filter(x => x.start !== null).sort((a, b) => a.start - b.start || str(a.item.id).localeCompare(str(b.item.id)));
    for (let i = 1; i < ordered.length; i++) {
      if (ordered[i].start <= ordered[i - 1].end)
        add(issues, "BLOCKED", "SCHEDULE_EFFECTIVE_PERIOD_OVERLAP", policy, "Schedules for the same policyKey have overlapping effective periods.");
    }
  }

  for (const exception of exceptions) {
    const id = str(exception?.id);
    if (!id) { add(issues, "BLOCKED", "EXCEPTION_ID_MISSING", null, "Retention exception has no id."); continue; }
    if (exceptionIds.has(id)) add(issues, "BLOCKED", "EXCEPTION_ID_DUPLICATE", id, "Retention exception id is duplicated.");
    exceptionIds.add(id);
    const scheduleId = str(exception.scheduleId);
    if (!scheduleFor(scheduleId)) add(issues, "BLOCKED", "EXCEPTION_SCHEDULE_UNKNOWN", id, "Exception references an unknown retention schedule.");
    if (!str(exception.scope)) add(issues, "REVIEW", "EXCEPTION_SCOPE_MISSING", id, "Exception scope is not recorded.");
    if (!str(exception.reason)) add(issues, "REVIEW", "EXCEPTION_REASON_MISSING", id, "Exception rationale is not recorded.");
    if (!str(exception.requestedBy)) add(issues, "REVIEW", "EXCEPTION_REQUESTER_MISSING", id, "Exception requester is not recorded.");
    const requested = date(exception.requestedAt);
    if (requested === null) add(issues, "REVIEW", "EXCEPTION_REQUEST_DATE_INVALID", id, "Exception request date is missing or invalid.");
    else if (requested > now) add(issues, "BLOCKED", "EXCEPTION_REQUEST_IN_FUTURE", id, "Exception request date is in the future.");
    const start = date(exception.effectiveFrom);
    const end = date(exception.expiresAt);
    if (start === null) add(issues, "REVIEW", "EXCEPTION_START_INVALID", id, "Exception effective-from date is missing or invalid.");
    if (end === null) add(issues, "BLOCKED", "EXCEPTION_EXPIRY_INVALID", id, "Exception expiry date is missing or invalid.");
    if (start !== null && end !== null && end <= start)
      add(issues, "BLOCKED", "EXCEPTION_DATE_RANGE_INVALID", id, "Exception expiry must be later than its effective-from date.");
    if (end !== null && end <= now) add(issues, "REVIEW", "EXCEPTION_EXPIRED", id, "Exception has expired and requires review; it must not be treated as current authorization.");
    if (start !== null && start > now) add(issues, "REVIEW", "EXCEPTION_NOT_YET_EFFECTIVE", id, "Exception approval is not effective yet.");

    const status = str(exception.status).toUpperCase();
    const approvals = arr(exception.approvals);
    const approvalIds = new Set();
    const approvers = new Set();
    let validApprovalCount = 0;
    for (const approval of approvals) {
      const approvalId = str(approval?.id);
      const approver = str(approval?.approvedBy);
      if (!approvalId) add(issues, "BLOCKED", "APPROVAL_ID_MISSING", id, "Approval record has no id.");
      else if (approvalIds.has(approvalId)) add(issues, "BLOCKED", "APPROVAL_ID_DUPLICATE", id, "Approval record id is duplicated.");
      else approvalIds.add(approvalId);
      if (!approver) add(issues, "REVIEW", "APPROVER_MISSING", id, "Approval actor is not recorded.");
      if (approver && approvers.has(approver)) add(issues, "BLOCKED", "APPROVAL_DUPLICATE_ACTOR", id, "The same actor appears more than once in the approval chain.");
      if (approver) approvers.add(approver);
      if (approver && approver === str(exception.requestedBy))
        add(issues, "BLOCKED", "REQUESTER_APPROVED_OWN_EXCEPTION", id, "Exception requester also appears as an approver.");
      if (!str(approval.role)) add(issues, "REVIEW", "APPROVER_ROLE_MISSING", id, "Approver role is not recorded.");
      if (!str(approval.decision)) add(issues, "REVIEW", "APPROVAL_DECISION_MISSING", id, "Approval decision is not recorded.");
      const at = date(approval.at);
      if (at === null) add(issues, "REVIEW", "APPROVAL_DATE_INVALID", id, "Approval timestamp is missing or invalid.");
      else if (at > now) add(issues, "BLOCKED", "APPROVAL_IN_FUTURE", id, "Approval timestamp is in the future.");
      if (str(approval.decision).toUpperCase() === "APPROVE" && approver && at !== null && at <= now) validApprovalCount++;
    }
    if (status === "APPROVED" && validApprovalCount === 0)
      add(issues, "BLOCKED", "APPROVED_WITHOUT_APPROVAL", id, "Exception is marked approved without a valid recorded approval.");
    if (status === "APPROVED" && approvers.has(str(exception.requestedBy)))
      add(issues, "BLOCKED", "SELF_APPROVAL", id, "Requester cannot approve their own exception.");
    if (!["DRAFT", "PENDING", "APPROVED", "REJECTED", "REVOKED"].includes(status))
      add(issues, "REVIEW", "EXCEPTION_STATUS_UNKNOWN", id, "Exception status is missing or unrecognized.");
    if (status === "APPROVED" && start !== null && end !== null && start <= now && end > now)
      approvedExceptions.push({ id, scheduleId, start, end });
    if (exception.legalHoldOverride === true)
      add(issues, "BLOCKED", "LEGAL_HOLD_OVERRIDE_PROHIBITED", id, "A retention exception must never override an active legal hold.");
  }

  for (let i = 0; i < approvedExceptions.length; i++) {
    for (let j = i + 1; j < approvedExceptions.length; j++) {
      const a = approvedExceptions[i], b = approvedExceptions[j];
      if (a.scheduleId === b.scheduleId && a.start < b.end && b.start < a.end)
        add(issues, "REVIEW", "APPROVED_EXCEPTION_OVERLAP", a.scheduleId, "Multiple currently effective approved exceptions overlap for the same schedule; confirm scope and precedence.");
    }
  }

  const counts = issues.reduce((result, issue) => {
    result[issue.severity] += 1;
    return result;
  }, { BLOCKED: 0, REVIEW: 0 });
  return {
    phase: 410,
    audit: "evidence-retention-exception-approval-schedule-governance",
    readOnly: true,
    mutated: false,
    evaluatedAt: new Date(now).toISOString(),
    status: counts.BLOCKED ? "BLOCKED" : counts.REVIEW ? "REVIEW" : "PASS",
    counts,
    scheduleCount: schedules.length,
    exceptionCount: exceptions.length,
    currentlyEffectiveApprovedExceptionCount: approvedExceptions.length,
    issues
  };
}

export function selfTest() {
  const now = "2027-01-02T12:00:00Z";
  const schedule = { id: "S1", owner: "records", name: "Standard", authority: "POL-1", policyKey: "records", retentionDays: 365, effectiveFrom: "2026-01-01T00:00:00Z", reviewDueAt: "2027-12-01T00:00:00Z" };
  const base = { now, schedules: [schedule], exceptions: [] };
  const clean = evaluate(base);
  if (clean.status !== "PASS" || clean.mutated !== false) throw new Error("clean schedule fixture should PASS read-only");
  const approved = evaluate({ ...base, exceptions: [{ id: "X1", scheduleId: "S1", scope: "case-1", reason: "Regulatory review", requestedBy: "analyst", requestedAt: "2026-12-01T00:00:00Z", effectiveFrom: "2026-12-10T00:00:00Z", expiresAt: "2027-02-01T00:00:00Z", status: "APPROVED", approvals: [{ id: "A1", approvedBy: "manager", role: "records-manager", decision: "APPROVE", at: "2026-12-02T00:00:00Z" }] }] });
  if (approved.status !== "PASS" || approved.currentlyEffectiveApprovedExceptionCount !== 1) throw new Error("valid independent approval fixture failed");
  const selfApproved = evaluate({ ...base, exceptions: [{ id: "X2", scheduleId: "S1", scope: "case-1", reason: "test", requestedBy: "same", requestedAt: "2026-12-01T00:00:00Z", effectiveFrom: "2026-12-10T00:00:00Z", expiresAt: "2027-02-01T00:00:00Z", status: "APPROVED", approvals: [{ id: "A2", approvedBy: "same", role: "manager", decision: "APPROVE", at: "2026-12-02T00:00:00Z" }] }] });
  if (!selfApproved.issues.some(issue => issue.code === "REQUESTER_APPROVED_OWN_EXCEPTION")) throw new Error("self-approval must be blocked");
  const overlap = evaluate({ ...base, schedules: [schedule, { ...schedule, id: "S2", effectiveFrom: "2026-06-01T00:00:00Z" }] });
  if (!overlap.issues.some(issue => issue.code === "SCHEDULE_EFFECTIVE_PERIOD_OVERLAP")) throw new Error("overlapping schedules must be blocked");
  const holdOverride = evaluate({ ...base, exceptions: [{ id: "X3", scheduleId: "S1", scope: "case-1", reason: "test", requestedBy: "analyst", requestedAt: "2026-12-01T00:00:00Z", effectiveFrom: "2026-12-10T00:00:00Z", expiresAt: "2027-02-01T00:00:00Z", status: "APPROVED", legalHoldOverride: true, approvals: [{ id: "A3", approvedBy: "manager", role: "manager", decision: "APPROVE", at: "2026-12-02T00:00:00Z" }] }] });
  if (!holdOverride.issues.some(issue => issue.code === "LEGAL_HOLD_OVERRIDE_PROHIBITED")) throw new Error("legal hold override must be blocked");
  const expired = evaluate({ ...base, exceptions: [{ id: "X4", scheduleId: "S1", scope: "case-1", reason: "test", requestedBy: "analyst", requestedAt: "2026-01-01T00:00:00Z", effectiveFrom: "2026-01-02T00:00:00Z", expiresAt: "2026-02-01T00:00:00Z", status: "APPROVED", approvals: [{ id: "A4", approvedBy: "manager", role: "manager", decision: "APPROVE", at: "2026-01-01T12:00:00Z" }] }] });
  if (!expired.issues.some(issue => issue.code === "EXCEPTION_EXPIRED")) throw new Error("expired exception must be flagged");
  let badClock = false;
  try { evaluate({ now: "bad-clock" }); } catch { badClock = true; }
  if (!badClock) throw new Error("invalid clock must be rejected");
  return { phase: 410, checks: 7, clean: clean.status, validApproval: approved.status, selfApprovalBlocked: true, scheduleOverlapBlocked: true, holdOverrideBlocked: true, expiredExceptionFlagged: true, readOnly: true };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    if (process.argv.includes("--self-test")) console.log(JSON.stringify(selfTest(), null, 2));
    else {
      const inputPath = process.argv[2];
      if (!inputPath) throw new Error("Usage: node scripts/phase410-evidence-retention-exception-approval-schedule-governance-audit.mjs <input.json> [output.json] | --self-test");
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

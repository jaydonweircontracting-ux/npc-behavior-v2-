#!/usr/bin/env node
/** Phase 412 — Evidence Disposition Authorization and Execution Boundary Audit. */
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

const METHODS = new Set(["DESTROY", "TRANSFER", "RETURN", "ANONYMIZE"]);
const AUTH_STATUSES = new Set(["DRAFT", "PENDING", "APPROVED", "REJECTED", "REVOKED", "EXPIRED"]);

export function evaluate(input = {}) {
  const snapshot = JSON.stringify(input);
  const now = date(input.now);
  if (now === null) throw new Error("now must be a valid ISO-compatible date string");
  const issues = [];
  const holds = arr(input.legalHolds);
  const authorizations = arr(input.authorizations);
  const executions = arr(input.executions);
  const holdIds = new Set();
  const authIds = new Set();
  const executionIds = new Set();
  const authsById = new Map();
  const approversByAuth = new Map();
  const executionsByAuth = new Map();

  const holdActiveAt = (evidenceId, at) => holds.some(hold => {
    if (str(hold?.evidenceId) !== evidenceId) return false;
    if (str(hold.status).toUpperCase() !== "ACTIVE") return false;
    const placed = date(hold.placedAt);
    if (placed === null || placed > at) return false;
    const released = hold.releasedAt ? date(hold.releasedAt) : null;
    return released === null || released > at;
  });

  for (const hold of holds) {
    const id = str(hold?.id);
    if (!id) { add(issues, "BLOCKED", "HOLD_ID_MISSING", null, "Legal hold has no id."); continue; }
    if (holdIds.has(id)) add(issues, "BLOCKED", "HOLD_ID_DUPLICATE", id, "Legal hold id is duplicated.");
    holdIds.add(id);
    if (!str(hold.evidenceId)) add(issues, "BLOCKED", "HOLD_EVIDENCE_MISSING", id, "Legal hold does not identify the evidence it covers.");
    const status = str(hold.status).toUpperCase();
    if (!["ACTIVE", "RELEASED"].includes(status)) add(issues, "REVIEW", "HOLD_STATUS_UNKNOWN", id, "Legal hold status is missing or unrecognized.");
    const placed = date(hold.placedAt);
    if (placed === null) add(issues, "REVIEW", "HOLD_PLACED_DATE_INVALID", id, "Legal hold placed-at date is missing or invalid.");
    else if (placed > now) add(issues, "BLOCKED", "HOLD_PLACED_IN_FUTURE", id, "Legal hold placed-at date is in the future.");
    if (status === "RELEASED" && !date(hold.releasedAt)) add(issues, "REVIEW", "HOLD_RELEASE_DATE_MISSING", id, "Released legal hold has no release date.");
    if (date(hold.releasedAt) && placed !== null && date(hold.releasedAt) < placed)
      add(issues, "BLOCKED", "HOLD_RELEASE_BEFORE_PLACEMENT", id, "Legal hold release predates placement.");
    if (status === "ACTIVE" && date(hold.releasedAt) && date(hold.releasedAt) <= now)
      add(issues, "BLOCKED", "HOLD_STATUS_INCONSISTENT", id, "Legal hold is marked active after its release date.");
  }

  for (const auth of authorizations) {
    const id = str(auth?.id);
    if (!id) { add(issues, "BLOCKED", "AUTHORIZATION_ID_MISSING", null, "Disposition authorization has no id."); continue; }
    if (authIds.has(id)) add(issues, "BLOCKED", "AUTHORIZATION_ID_DUPLICATE", id, "Disposition authorization id is duplicated.");
    else { authIds.add(id); authsById.set(id, auth); }
    if (!str(auth.evidenceId)) add(issues, "BLOCKED", "AUTHORIZATION_EVIDENCE_MISSING", id, "Authorization does not identify the evidence.");
    const method = str(auth.method).toUpperCase();
    if (!METHODS.has(method)) add(issues, "REVIEW", "DISPOSITION_METHOD_UNKNOWN", id, "Disposition method is missing or unrecognized.");
    if (!str(auth.justification)) add(issues, "REVIEW", "AUTHORIZATION_JUSTIFICATION_MISSING", id, "Disposition justification is not recorded.");
    const requester = str(auth.requestedBy);
    if (!requester) add(issues, "REVIEW", "AUTHORIZATION_REQUESTER_MISSING", id, "Disposition requester is not recorded.");
    const requested = date(auth.requestedAt);
    if (requested === null) add(issues, "REVIEW", "AUTHORIZATION_REQUEST_DATE_INVALID", id, "Authorization request date is missing or invalid.");
    else if (requested > now) add(issues, "BLOCKED", "AUTHORIZATION_REQUEST_IN_FUTURE", id, "Authorization request date is in the future.");
    const status = str(auth.status).toUpperCase();
    if (!AUTH_STATUSES.has(status)) add(issues, "REVIEW", "AUTHORIZATION_STATUS_UNKNOWN", id, "Authorization status is missing or unrecognized.");
    const start = date(auth.effectiveFrom);
    const end = date(auth.expiresAt);
    if (status === "APPROVED" || status === "EXPIRED" || status === "REVOKED") {
      if (start === null) add(issues, "BLOCKED", "AUTHORIZATION_EFFECTIVE_FROM_INVALID", id, "Authorization effective-from date is missing or invalid.");
      if (end === null) add(issues, "BLOCKED", "AUTHORIZATION_EXPIRY_INVALID", id, "Authorization expiry is missing or invalid.");
      if (start !== null && end !== null && end <= start)
        add(issues, "BLOCKED", "AUTHORIZATION_DATE_RANGE_INVALID", id, "Authorization expiry must be later than its effective-from date.");
    }
    if (status === "APPROVED" && end !== null && end <= now)
      add(issues, "BLOCKED", "APPROVED_AUTHORIZATION_EXPIRED", id, "Authorization is marked approved after its expiry.");
    if (status === "EXPIRED" && end !== null && end > now)
      add(issues, "REVIEW", "PREMATURE_EXPIRED_AUTHORIZATION", id, "Authorization is marked expired before its expiry.");
    const revokedAt = auth.revokedAt ? date(auth.revokedAt) : null;
    if (auth.revokedAt && revokedAt === null) add(issues, "BLOCKED", "REVOCATION_DATE_INVALID", id, "Revocation timestamp is invalid.");
    if (revokedAt !== null && revokedAt > now) add(issues, "BLOCKED", "REVOCATION_IN_FUTURE", id, "Revocation timestamp is in the future.");
    if (status === "REVOKED" && revokedAt === null) add(issues, "BLOCKED", "REVOCATION_DATE_MISSING", id, "Revoked authorization has no revocation timestamp.");
    if (status === "REVOKED" && !str(auth.revokedBy)) add(issues, "REVIEW", "REVOCATION_ACTOR_MISSING", id, "Revoked authorization does not name the revoking actor.");
    if (status === "APPROVED" && revokedAt !== null)
      add(issues, "BLOCKED", "APPROVED_AFTER_REVOCATION", id, "Authorization is marked approved and also carries a revocation timestamp.");

    const approvals = arr(auth.approvals);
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
      if (approver && requester && approver === requester)
        add(issues, "BLOCKED", "REQUESTER_APPROVED_DISPOSITION", id, "Disposition requester also appears as an approver.");
      if (!str(approval.role)) add(issues, "REVIEW", "APPROVER_ROLE_MISSING", id, "Approver role is not recorded.");
      if (!str(approval.decision)) add(issues, "REVIEW", "APPROVAL_DECISION_MISSING", id, "Approval decision is not recorded.");
      const at = date(approval.at);
      if (at === null) add(issues, "REVIEW", "APPROVAL_DATE_INVALID", id, "Approval timestamp is missing or invalid.");
      else if (at > now) add(issues, "BLOCKED", "APPROVAL_IN_FUTURE", id, "Approval timestamp is in the future.");
      else if (requested !== null && at < requested) add(issues, "BLOCKED", "APPROVAL_BEFORE_REQUEST", id, "Approval predates the disposition request.");
      if (str(approval.decision).toUpperCase() === "APPROVE" && approver && approver !== requester && at !== null && at <= now) validApprovalCount++;
    }
    if (status === "APPROVED" && validApprovalCount === 0)
      add(issues, "BLOCKED", "DISPOSITION_WITHOUT_AUTHORIZATION", id, "Disposition is marked approved without a valid independent approval.");
    if (str(auth.evidenceId) && holdActiveAt(str(auth.evidenceId), now) && ["APPROVED", "PENDING"].includes(status))
      add(issues, "BLOCKED", "LEGAL_HOLD_PRECEDENCE", id, "An active legal hold takes precedence; disposition cannot be authorized while the hold is active.");
    approversByAuth.set(id, approvers);
  }

  for (const execution of executions) {
    const id = str(execution?.id);
    if (!id) { add(issues, "BLOCKED", "EXECUTION_ID_MISSING", null, "Disposition execution has no id."); continue; }
    if (executionIds.has(id)) add(issues, "BLOCKED", "EXECUTION_ID_DUPLICATE", id, "Disposition execution id is duplicated.");
    executionIds.add(id);
    const authId = str(execution.authorizationId);
    const auth = authsById.get(authId);
    const bucket = executionsByAuth.get(authId) || [];
    bucket.push(id);
    if (authId) executionsByAuth.set(authId, bucket);
    if (!auth) {
      add(issues, "BLOCKED", "UNAUTHORIZED_EXECUTION", id, "Execution has no matching disposition authorization.");
      continue;
    }
    const status = str(auth.status).toUpperCase();
    const executedAt = date(execution.executedAt);
    const executor = str(execution.executedBy);
    if (!executor) add(issues, "REVIEW", "EXECUTOR_MISSING", id, "Execution actor is not recorded.");
    if (executedAt === null) add(issues, "BLOCKED", "EXECUTION_DATE_INVALID", id, "Execution timestamp is missing or invalid.");
    else if (executedAt > now) add(issues, "BLOCKED", "EXECUTION_IN_FUTURE", id, "Execution timestamp is in the future.");
    if (str(execution.evidenceId) && str(execution.evidenceId) !== str(auth.evidenceId))
      add(issues, "BLOCKED", "EXECUTION_EVIDENCE_MISMATCH", id, "Execution evidence id does not match the authorization.");
    if (!METHODS.has(str(execution.method || auth.method).toUpperCase()))
      add(issues, "REVIEW", "EXECUTION_METHOD_UNKNOWN", id, "Execution method is missing or unrecognized.");
    if (status !== "APPROVED")
      add(issues, "BLOCKED", "UNAUTHORIZED_EXECUTION", id, "Execution occurred without a currently approved authorization.");
    const start = date(auth.effectiveFrom);
    const end = date(auth.expiresAt);
    if (executedAt !== null && start !== null && executedAt < start)
      add(issues, "BLOCKED", "PREMATURE_EXECUTION", id, "Execution occurred before the authorization became effective.");
    const approvals = arr(auth.approvals).map(item => date(item?.at)).filter(item => item !== null);
    const earliestApproval = approvals.length ? Math.min(...approvals) : null;
    if (executedAt !== null && earliestApproval !== null && executedAt < earliestApproval)
      add(issues, "BLOCKED", "PREMATURE_EXECUTION", id, "Execution occurred before a recorded approval.");
    if (executedAt !== null && end !== null && executedAt >= end)
      add(issues, "BLOCKED", "EXECUTION_AFTER_EXPIRY", id, "Execution occurred at or after authorization expiry.");
    const revokedAt = auth.revokedAt ? date(auth.revokedAt) : null;
    if (executedAt !== null && revokedAt !== null && executedAt >= revokedAt)
      add(issues, "BLOCKED", "EXECUTION_AFTER_REVOCATION", id, "Execution occurred at or after authorization revocation.");
    const requester = str(auth.requestedBy);
    if (executor && requester && executor === requester)
      add(issues, "BLOCKED", "REQUESTER_EXECUTED_DISPOSITION", id, "Requester cannot execute the disposition they requested.");
    const approvers = approversByAuth.get(authId) || new Set();
    if (executor && approvers.has(executor))
      add(issues, "BLOCKED", "APPROVER_EXECUTED_DISPOSITION", id, "An approver cannot execute the disposition they approved.");
    const evidenceId = str(execution.evidenceId) || str(auth.evidenceId);
    if (executedAt !== null && holdActiveAt(evidenceId, executedAt))
      add(issues, "BLOCKED", "LEGAL_HOLD_BLOCKS_EXECUTION", id, "Execution occurred while a legal hold was active on the evidence.");
    if (!str(execution.evidenceRef))
      add(issues, "BLOCKED", "EXECUTION_EVIDENCE_MISSING", id, "Execution has no evidence reference for the act of disposition.");
    const trail = arr(execution.auditTrail);
    if (!trail.length) add(issues, "BLOCKED", "AUDIT_TRAIL_MISSING", id, "Execution has no audit-trail events.");
    const trailIds = new Set();
    for (const event of trail) {
      const eventId = str(event?.id);
      if (!eventId) add(issues, "REVIEW", "AUDIT_EVENT_ID_MISSING", id, "Audit-trail event has no id.");
      else if (trailIds.has(eventId)) add(issues, "BLOCKED", "AUDIT_EVENT_ID_DUPLICATE", id, "Audit-trail event id is duplicated.");
      else trailIds.add(eventId);
      if (!str(event?.actor)) add(issues, "REVIEW", "AUDIT_EVENT_ACTOR_MISSING", id, "Audit-trail event has no actor.");
      if (!str(event?.action)) add(issues, "REVIEW", "AUDIT_EVENT_ACTION_MISSING", id, "Audit-trail event has no action.");
      if (!str(event?.evidenceRef)) add(issues, "REVIEW", "AUDIT_EVENT_EVIDENCE_MISSING", id, "Audit-trail event has no evidence reference.");
      const at = date(event?.at);
      if (at === null) add(issues, "REVIEW", "AUDIT_EVENT_DATE_INVALID", id, "Audit-trail event timestamp is missing or invalid.");
      else if (at > now) add(issues, "BLOCKED", "AUDIT_EVENT_IN_FUTURE", id, "Audit-trail event timestamp is in the future.");
      else if (executedAt !== null && at < executedAt) add(issues, "REVIEW", "AUDIT_EVENT_BEFORE_EXECUTION", id, "Audit-trail event predates the execution timestamp.");
    }
  }

  for (const [authId, ids] of executionsByAuth) {
    if (authId && ids.length > 1)
      add(issues, "REVIEW", "REPEATED_EXECUTION", authId, "More than one execution is recorded for the same authorization.");
  }

  if (JSON.stringify(input) !== snapshot) throw new Error("audit mutated its input");

  const counts = issues.reduce((result, issue) => {
    result[issue.severity] += 1;
    return result;
  }, { BLOCKED: 0, REVIEW: 0 });
  return {
    phase: 412,
    audit: "evidence-disposition-authorization-execution-boundary",
    readOnly: true,
    mutated: false,
    evaluatedAt: new Date(now).toISOString(),
    status: counts.BLOCKED ? "BLOCKED" : counts.REVIEW ? "REVIEW" : "PASS",
    counts,
    legalHoldCount: holds.length,
    authorizationCount: authorizations.length,
    executionCount: executions.length,
    issues
  };
}

export function selfTest() {
  const now = "2027-01-02T12:00:00Z";
  const hold = { id: "H1", evidenceId: "E1", status: "RELEASED", placedAt: "2026-01-01T00:00:00Z", releasedAt: "2026-06-01T00:00:00Z" };
  const auth = {
    id: "A1", evidenceId: "E1", method: "DESTROY", justification: "Retention period elapsed",
    requestedBy: "requester", requestedAt: "2026-12-01T00:00:00Z", status: "APPROVED",
    effectiveFrom: "2026-12-05T00:00:00Z", expiresAt: "2027-03-01T00:00:00Z",
    approvals: [{ id: "P1", approvedBy: "approver", role: "records-manager", decision: "APPROVE", at: "2026-12-02T00:00:00Z" }]
  };
  const execution = {
    id: "X1", authorizationId: "A1", evidenceId: "E1", method: "DESTROY",
    executedBy: "executor", executedAt: "2026-12-10T00:00:00Z", evidenceRef: "blob:exec-1",
    auditTrail: [{ id: "T1", at: "2026-12-10T00:00:01Z", actor: "executor", action: "DESTROY", evidenceRef: "blob:trail-1" }]
  };
  const cleanInput = { now, legalHolds: [hold], authorizations: [auth], executions: [execution] };
  const clean = evaluate(cleanInput);
  if (clean.status !== "PASS" || clean.mutated !== false || clean.readOnly !== true) throw new Error("clean fixture should PASS read-only");
  const selfExec = evaluate({ ...cleanInput, executions: [{ ...execution, executedBy: "requester" }] });
  if (!selfExec.issues.some(issue => issue.code === "REQUESTER_EXECUTED_DISPOSITION")) throw new Error("requester execution must be blocked");
  const approverExec = evaluate({ ...cleanInput, executions: [{ ...execution, executedBy: "approver" }] });
  if (!approverExec.issues.some(issue => issue.code === "APPROVER_EXECUTED_DISPOSITION")) throw new Error("approver execution must be blocked");
  const unauthorized = evaluate({ ...cleanInput, executions: [{ ...execution, authorizationId: "missing" }] });
  if (!unauthorized.issues.some(issue => issue.code === "UNAUTHORIZED_EXECUTION")) throw new Error("missing authorization must be blocked");
  const premature = evaluate({ ...cleanInput, executions: [{ ...execution, executedAt: "2026-12-04T00:00:00Z" }] });
  if (!premature.issues.some(issue => issue.code === "PREMATURE_EXECUTION")) throw new Error("premature execution must be blocked");
  const afterExpiry = evaluate({
    ...cleanInput,
    authorizations: [{ ...auth, expiresAt: "2026-12-09T00:00:00Z", status: "EXPIRED" }],
    executions: [execution]
  });
  if (!afterExpiry.issues.some(issue => issue.code === "EXECUTION_AFTER_EXPIRY")) throw new Error("post-expiry execution must be blocked");
  const revoked = evaluate({
    ...cleanInput,
    authorizations: [{ ...auth, status: "REVOKED", revokedAt: "2026-12-09T00:00:00Z", revokedBy: "officer" }],
    executions: [execution]
  });
  if (!revoked.issues.some(issue => issue.code === "EXECUTION_AFTER_REVOCATION" || issue.code === "UNAUTHORIZED_EXECUTION")) throw new Error("post-revocation execution must be blocked");
  const held = evaluate({
    ...cleanInput,
    legalHolds: [{ id: "H2", evidenceId: "E1", status: "ACTIVE", placedAt: "2026-12-01T00:00:00Z" }]
  });
  if (!held.issues.some(issue => issue.code === "LEGAL_HOLD_BLOCKS_EXECUTION" || issue.code === "LEGAL_HOLD_PRECEDENCE")) throw new Error("active legal hold must take precedence");
  const noTrail = evaluate({ ...cleanInput, executions: [{ ...execution, evidenceRef: "", auditTrail: [] }] });
  if (!noTrail.issues.some(issue => issue.code === "EXECUTION_EVIDENCE_MISSING")) throw new Error("missing execution evidence must be blocked");
  if (!noTrail.issues.some(issue => issue.code === "AUDIT_TRAIL_MISSING")) throw new Error("missing audit trail must be blocked");
  let badClock = false;
  try { evaluate({ now: "bad-clock" }); } catch { badClock = true; }
  if (!badClock) throw new Error("invalid clock must be rejected");
  return {
    phase: 412,
    checks: 10,
    clean: clean.status,
    requesterSeparated: true,
    approverSeparated: true,
    unauthorizedBlocked: true,
    prematureBlocked: true,
    expiryBlocked: true,
    revocationBlocked: true,
    legalHoldPrecedence: true,
    evidenceAndTrailRequired: true,
    readOnly: true
  };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    if (process.argv.includes("--self-test")) console.log(JSON.stringify(selfTest(), null, 2));
    else {
      const inputPath = process.argv[2];
      if (!inputPath) throw new Error("Usage: node scripts/phase412-evidence-disposition-authorization-execution-boundary-audit.mjs <input.json> [output.json] | --self-test");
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

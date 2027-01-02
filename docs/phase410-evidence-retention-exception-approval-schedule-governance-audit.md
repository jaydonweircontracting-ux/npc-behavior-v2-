# Phase 410 — Evidence Retention Exception Approval and Schedule Governance Audit

## Purpose
A deterministic, read-only review of retention schedule governance and exception approval records. It checks schedule ownership, authority references, retention periods, effective windows and review dates; exception scope, rationale, request and approval accountability; expiry; overlapping schedules and overlapping approved exceptions. It does not change schedules, approve or revoke exceptions, dispose of evidence, or override legal holds.

## Input
UTF-8 JSON object:
- `now`: required fixed ISO-compatible audit clock.
- `schedules`: records with `id`, `owner`, `name`, `authority`, `policyKey`, non-negative integer `retentionDays`, `effectiveFrom`, optional `effectiveTo`, and `reviewDueAt`.
- `exceptions`: records with `id`, `scheduleId`, `scope`, `reason`, `requestedBy`, `requestedAt`, `effectiveFrom`, `expiresAt`, `status`, and `approvals`. Each approval may include `id`, `approvedBy`, `role`, `decision`, and `at`. Optional `legalHoldOverride` is always prohibited when true.

## Checks
- Missing and duplicate schedule, exception, and approval identifiers.
- Missing schedule owner/name/authority, invalid retention periods, effective dates and overdue or missing governance reviews.
- Overlapping effective periods for schedules sharing a `policyKey`.
- Broken exception-to-schedule references and missing scope, rationale, requester or request date.
- Invalid exception start/expiry windows, expired or not-yet-effective exceptions, and unknown statuses.
- Missing/duplicate approval records, missing approver/role/decision/timestamp, future approvals, duplicate approver actors and requester self-approval.
- Approved exceptions without a valid recorded approval, overlapping currently effective approved exceptions, and any attempted legal-hold override.

## Output and exit codes
Returns `PASS`, `REVIEW`, or `BLOCKED`, severity counts, schedule/exception totals, currently effective approved exception count, read-only/mutation flags, evaluation timestamp and deterministic issue records.
- `PASS`: no metadata findings.
- `REVIEW`: governance or record completeness requires human assessment.
- `BLOCKED`: contradictory identity, approval, date or policy state, including self-approval and prohibited hold override.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Safety and limitations
This is an advisory metadata audit, not legal interpretation or an approval workflow. It does not infer applicable retention law, verify policy authority, determine whether a schedule is substantively lawful, authenticate approvers, or establish that approval roles satisfy an organization's delegation matrix. A recorded approval is not proof of authorization. Legal holds take precedence and cannot be overridden by a retention exception. No schedule, exception, evidence record or underlying artifact is modified or deleted. Human records/legal governance owners must resolve findings before operational action.

## Execution
- `node scripts/phase410-evidence-retention-exception-approval-schedule-governance-audit.mjs --self-test`
- `node scripts/phase410-evidence-retention-exception-approval-schedule-governance-audit.mjs input.json [output.json]`

The self-test covers a clean schedule, a valid independent approval, requester self-approval, overlapping schedules, prohibited legal-hold override, expired exception, and invalid audit clock.

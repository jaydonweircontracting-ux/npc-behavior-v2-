# Phase 412 — Evidence Disposition Authorization and Execution Boundary Audit

## Purpose
A deterministic, read-only review of disposition authorization and execution records. It checks that destruction, transfer, return, or anonymization is authorized before execution; that requester, approver, and executor are separate people; that execution is not premature, post-expiry, or post-revocation; that an active legal hold takes precedence; and that execution evidence and an audit trail exist. It does not approve dispositions, revoke authorizations, release holds, or delete evidence.

## Input
UTF-8 JSON object:
- `now`: required fixed ISO-compatible audit clock.
- `legalHolds`: records with `id`, `evidenceId`, `status` (`ACTIVE` or `RELEASED`), `placedAt`, and `releasedAt` when released.
- `authorizations`: records with `id`, `evidenceId`, `method` (`DESTROY`, `TRANSFER`, `RETURN`, or `ANONYMIZE`), `justification`, `requestedBy`, `requestedAt`, `status` (`DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `REVOKED`, or `EXPIRED`), `effectiveFrom`, `expiresAt`, optional `revokedAt` and `revokedBy`, and `approvals`. Each approval may include `id`, `approvedBy`, `role`, `decision`, and `at`.
- `executions`: records with `id`, `authorizationId`, `evidenceId`, `method`, `executedBy`, `executedAt`, `evidenceRef`, and `auditTrail`. Each trail event may include `id`, `at`, `actor`, `action`, and `evidenceRef`.

## Checks
- Missing and duplicate hold, authorization, approval, execution, and audit-event identifiers.
- Unknown disposition methods and statuses, missing justification, requester, request date, and future-dated requests or approvals.
- Approved dispositions without a valid independent approval, requester self-approval, and duplicate approvers.
- Approval expiry and revocation integrity, including approved records that are already expired or revoked.
- Separation of duties: the requester cannot approve or execute, and an approver cannot execute.
- Unauthorized execution (no matching authorization, or status other than approved) and premature execution (before the effective time or before approval).
- Execution at or after expiry or revocation, and execution evidence that does not match the authorization.
- Active legal-hold precedence over both authorization and execution.
- Missing execution evidence references and missing or incomplete audit-trail events.
- More than one execution recorded against the same authorization.

## Output and exit codes
Returns `PASS`, `REVIEW`, or `BLOCKED`, severity counts, hold/authorization/execution totals, read-only/mutation flags, evaluation timestamp, and deterministic issue records.
- `PASS`: no metadata findings.
- `REVIEW`: record completeness requires human assessment.
- `BLOCKED`: missing authorization, broken separation of duties, premature or late execution, or an active legal hold.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Safety and limitations
This is an advisory metadata audit, not a legal determination or an execution workflow. It does not authenticate people, interpret retention law, decide whether a disposition is substantively justified, or prove that an evidence reference is the disposed artifact. A recorded approval is not proof of authority. An active legal hold takes precedence over disposition. No hold, authorization, execution record, or underlying evidence is modified or deleted. Human records and legal owners must resolve findings before any operational action.

## Execution
- `node scripts/phase412-evidence-disposition-authorization-execution-boundary-audit.mjs --self-test`
- `node scripts/phase412-evidence-disposition-authorization-execution-boundary-audit.mjs input.json [output.json]`

The self-test covers a clean three-party disposition, requester execution, approver execution, missing authorization, premature execution, post-expiry execution, post-revocation execution, active legal hold, missing execution evidence and audit trail, and an invalid audit clock.

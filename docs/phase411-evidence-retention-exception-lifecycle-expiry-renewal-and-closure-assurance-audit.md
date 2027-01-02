# Phase 411 — Evidence Retention Exception Lifecycle, Expiry, Renewal and Closure Assurance

## Purpose
A deterministic, read-only audit of evidence-retention exceptions from request through approval, active monitoring, renewal, expiry, rejection and closure. It evaluates supplied register metadata; it does not change retention records or execute legal-hold or disposition workflows.

## Input
A UTF-8 JSON object may contain:
- `records`: retention records with unique `id`.
- `exceptions`: `id`, `recordId`, `reason`, `owner`, `status`, `requestedAt`; approval fields `approver`, `approvedAt`, `approvalRef`; `expiresAt`; optional `compensatingControls`, `renewalReason`, `closedAt`, `closureEvidenceRef`, `rejectionReason`.
- `renewals`: `id`, `exceptionId`, `requestedAt`, `reason`, `approver`, `approvedAt`, `approvalRef`, `newExpiresAt`.
- `events`: `id`, `exceptionId`, `occurredAt`, `type`, `evidenceRef`.

Dates should be ISO-8601. Statuses are REQUESTED, APPROVED, ACTIVE, RENEWAL_PENDING, EXPIRED, CLOSED or REJECTED.

## Checks
1. Unique identifiers and valid links to retention records and exceptions.
2. Request, approval and closure chronology; approval authority metadata and evidence references.
3. Required expiry dates and expiry/status consistency at the injected evaluation time.
4. Compensating-control documentation for open exceptions.
5. Renewal rationale, approval evidence and expiry extension.
6. Closure date and closure evidence; rejection rationale.
7. Lifecycle event date, type, exception linkage and evidence reference.
8. Multiple concurrent open/expired exceptions against one retention record.

## Output and exit codes
The report includes schema version, phase, audit name, read-only/mutation flags, evaluation timestamp, status, issue list and summary counts.
- PASS: no metadata issues.
- REVIEW: review-level issues exist.
- BLOCKED: blocker-level issues exist.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase411-evidence-retention-exception-lifecycle-expiry-renewal-and-closure-assurance-audit.mjs --input register.json
node scripts/phase411-evidence-retention-exception-lifecycle-expiry-renewal-and-closure-assurance-audit.mjs --input register.json --output report.json
node scripts/phase411-evidence-retention-exception-lifecycle-expiry-renewal-and-closure-assurance-audit.mjs --self-test
```

## Limitations
Evidence references and approver names are metadata assertions, not proof of authenticity, authority or legal sufficiency. The audit does not inspect evidence content, determine statutory retention periods, issue legal holds, authorize deletion, perform renewal, or close exceptions. Expiry is evaluated against the supplied clock; the CLI uses the deterministic default timestamp unless the exported function is called with another value.

# Phase276 — Security Exception Register Reconciliation Audit

## Purpose
Reconcile the exception register against approval, monitoring, notification, closure and revocation evidence. This is a read-only audit; it does not alter records or enforce access changes.

## Input
One JSON object containing arrays named:
- `exceptions`
- `approvalRecords`
- `monitoringEvents`
- `notificationRecords`
- `closureRecords`
- `revocationRecords`

Every evidence record uses `id` and `exceptionId`. Required fields are validated by evidence type in the script. Exception statuses supported: pending, approved, rejected, expired, closed and revoked.

## Reconciliation checks
- Required arrays, unique exception IDs and unique evidence-record IDs.
- Evidence links must resolve to an exception in the supplied register.
- Approval decisions must support approved/rejected register states.
- Closed and revoked exceptions must have matching final evidence.
- Terminal exceptions without monitoring or notification history are flagged.
- Conflicting closed/revoked dispositions and pending records with final evidence are warnings.
- Closure/revocation timestamps must not predate the register's approval timestamp when supplied.

## Run
```sh
node scripts/phase276-governance-security-register-reconciliation.mjs --self-test
node scripts/phase276-governance-security-register-reconciliation.mjs --input path/to/register.json
```

## Assurance boundary
The audit validates structure, links, selected statuses and timestamp ordering in the supplied snapshot only. It cannot establish evidence authenticity, completeness of upstream systems, actual delivery, or actual access state. A PASS is not proof of operational enforcement.

# Phase250 — Governance Monitoring Exception, Alert Suppression and Maintenance-Window Audit

## Purpose
Provide a read-only audit of maintenance windows and alert suppressions. The evaluator checks authorization, rationale, lifecycle boundaries, expiry, alert severity, orphan references, overlapping suppressions, and evidence that normal alerting resumed.

## Register schema (version 1)
The input JSON object contains:
- `schemaVersion`: integer `1`.
- `alerts[]`: `id`, `severity`.
- `maintenanceWindows[]`: `id`, UTC `startsAt` and `endsAt`, `owner`, independent `approver`, optional `changeReference`.
- `suppressions[]`: `id`, `alertId`, `maintenanceWindowId`, UTC `startsAt`, `endsAt`, `expiresAt`, `owner`, independent `approver`, `reason`, `approvalReference`, `status`, optional `criticalOverride`, `overrideReason`, `overrideApprover`, `recoveredAt`, and `recoveryEvidence`.

Allowed suppression statuses: `planned`, `active`, `ended`, `expired`, `revoked`. Times must use UTC ISO-8601 timestamps ending in `Z`.

## Checks
- Unique alert, window and suppression identifiers.
- Valid maintenance and suppression intervals; suppression fully contained by its referenced window.
- Owner/approver presence and separation of duties.
- Rationale and approval references.
- Expiry no earlier than the suppression end.
- Orphan alert/window references.
- Critical/emergency alert suppression blocked unless an explicit override with separate rationale and approver is documented.
- Same-alert overlapping suppression intervals flagged for review.
- Recovery timestamp and evidence reference for ended suppressions.

Warnings require review but do not independently block. Any blocker yields `BLOCKED`.

## CLI
```sh
node scripts/phase250-governance-suppression-window-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase250-governance-suppression-window-audit.mjs --self-test
```

Exit codes: `0` PASS, `1` BLOCKED, `2` invalid invocation or unreadable/invalid JSON/path.

## Assurance boundary
This utility evaluates only the supplied register. It does not query alerting platforms, prove that suppression was actually applied or removed, send notifications, modify production configuration, or establish that evidence is authentic. A PASS is a structural register result, not operational certification.

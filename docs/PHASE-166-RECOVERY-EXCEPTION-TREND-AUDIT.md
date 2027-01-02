# Phase166 — Recovery Governance Exception Trend, Recurrence and Systemic-Cause Audit

## Purpose
Audit historical recovery-governance exception evidence for recurrence, repeat-after-closure, rising severity/frequency, and shared systemic causes. This is a read-only evidence audit; it does not remediate, notify, mutate exception/action records, or change production.

## Inputs
- Phase165 exception remediation/closure report with a clean status and exact SHA-256.
- Historical exception snapshots covering at least three contiguous, non-overlapping periods. Each period has a unique ID, start/end timestamps, evidence reference and SHA-256.
- Event records with stable event ID, exception ID, cause fingerprint, system category, severity, occurrence time, status, evidence reference and SHA-256.
- Reported recurring-cause fingerprints, explicit detection of changed exception IDs, post-closure recurrence and severity escalation flags.
- Systemic-cause review owner, evidence digest, and follow-up action for each recurring cause.
- Two independent reviewer attestations and explicit read-only declarations.

## Required controls
1. Bind the Phase165 report by byte-level SHA-256 and require its clean closure status.
2. Require at least three unique contiguous periods, no gaps/overlap, valid timestamps, and hash-bound period evidence.
3. Reject duplicate event IDs within a period, malformed or stale/future events, missing cause fingerprints, and missing event evidence.
4. Detect recurrence by cause fingerprint, not only exception ID, so changed IDs cannot hide a repeated systemic issue.
5. Require every recurring cause to be reported and have an accountable owner, independent review evidence, and a follow-up action ID.
6. Detect and flag recurrence after a prior closure and severity escalation across repeated events.
7. Require two distinct independent reviewers and a review no older than 90 days.
8. Require explicit no-mutation/no-notification/no-remediation declarations. Any failed control blocks the report.

## CLI
```bash
node scripts/phase166-recovery-exception-trend-audit.mjs \
  --priorReport artifacts/phase165/recovery-exception-closure-report.json \
  --history artifacts/phase166/recovery-exception-history.json \
  --out artifacts/phase166/recovery-exception-trend-report.json

node scripts/phase166-recovery-exception-trend-audit.mjs --self-test
```

## Self-test negative coverage
Valid fixture plus negative cases for wrong Phase165 hash, missing period, duplicate event, recurrence hidden by changed exception ID, unflagged post-closure recurrence, missing systemic-cause evidence, and mutation.

## Output and authority boundary
A clean result is `GOVERNANCE_RECOVERY_EXCEPTION_TREND_VERIFIED_READ_ONLY`; otherwise `GOVERNANCE_RECOVERY_EXCEPTION_TREND_BLOCKED`. This report grants no authority to mutate records, execute remediation, send notifications, or alter production.

## Scope
Scripts and documentation only. No gameplay/runtime files or live governance records are changed.

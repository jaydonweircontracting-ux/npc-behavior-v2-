# Phase136 — Retention Review Scheduling and Independent Handoff Audit

## Purpose
Bind the next scheduled retention-evidence review to a clean Phase135 continuity-monitor report. Verify that the due date is preserved, the next review owner and independent reviewer have acknowledged a separate handoff, and the existing governance hold remains in force.

## Inputs
- Clean Phase135 report with exact SHA-256.
- Matching monitor, attestation, transfer, manifest, chain, seal, authorization, policy, successor, policy-version, and `RETENTION_RENEWAL_ONLY` scope.
- Scheduled review timestamp exactly matching Phase135's due date, in the future and within 31 days.
- Distinct acknowledged `RETENTION_REVIEW_SCHEDULE_OWNER` and `INDEPENDENT_RETENTION_REVIEWER`, neither overlapping prior policy roles or successor custodian.
- Explicit no-escalation, no-policy-change, no-renewal, no-write, no-delete, hold-maintained, and no-execution flags.

## Run
```bash
node --check scripts/phase136-retention-review-handoff-audit.mjs
node scripts/phase136-retention-review-handoff-audit.mjs --self-test
node scripts/phase136-retention-review-handoff-audit.mjs --continuityReport artifacts/phase135/retention-evidence-continuity-report.json --schedule artifacts/phase136/retention-review-schedule.json --out artifacts/phase136/retention-review-handoff-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_REVIEW_SCHEDULE_AND_HANDOFF_VERIFIED_READ_ONLY` or `GOVERNANCE_RETENTION_REVIEW_SCHEDULE_AND_HANDOFF_BLOCKED`. This phase verifies a future review handoff only. It does not authorize escalation, policy change, renewal, archive mutation, deletion, hold release, or execution.

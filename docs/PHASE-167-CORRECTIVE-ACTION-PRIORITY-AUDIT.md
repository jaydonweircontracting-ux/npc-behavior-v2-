# Phase167 — Corrective-Action Priority and Capacity Alignment Audit

## Purpose
Independently assess whether corrective actions are prioritized in line with recurrence/severity, have accountable owners and evidence, fit declared capacity, and carry appropriate deadlines/escalation routes. Read-only; no action execution or register mutation.

## Inputs
- Clean Phase166 trend report with exact SHA-256.
- Action register with unique IDs, linked exception IDs, owners, priority rationale, recurrence/severity context, evidence digest, due date, effort estimate, capacity owner/capacity, and escalation route for critical/high work.
- Two independent reviewer attestations and explicit no-mutation declarations.

## Required controls
1. Require a clean, hash-bound Phase166 trend report.
2. Reject duplicate/missing action IDs, missing ownership, malformed dates, unhashable evidence, invalid priority, or non-positive effort.
3. Repeated or post-closure recurring causes must not be under-prioritized relative to their minimum required priority.
4. Estimated effort must fit the named capacity owner's available capacity.
5. Critical/high actions require a named escalation owner and route as well as a due date.
6. Require two distinct independent reviewers and a review no older than 90 days.
7. Require explicit no-mutation/no-notification/no-execution declarations.

## CLI
```bash
node scripts/phase167-corrective-action-priority-audit.mjs \
  --priorReport artifacts/phase166/recovery-exception-trend-report.json \
  --register artifacts/phase167/corrective-action-priority-register.json \
  --out artifacts/phase167/corrective-action-priority-report.json
node scripts/phase167-corrective-action-priority-audit.mjs --self-test
```

## Self-test negative coverage
Wrong Phase166 hash, under-prioritized recurrence, capacity overrun, and mutation.

## Output and authority boundary
Clean status: `GOVERNANCE_CORRECTIVE_ACTION_PRIORITY_VERIFIED_READ_ONLY`. Otherwise `GOVERNANCE_CORRECTIVE_ACTION_PRIORITY_BLOCKED`. This audit authorizes no remediation or production action.

## Scope
Scripts and documentation only. No gameplay/runtime files or live governance records are changed.

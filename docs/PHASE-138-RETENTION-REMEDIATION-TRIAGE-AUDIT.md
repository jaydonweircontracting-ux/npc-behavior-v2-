# Phase138 — Retention Review Exception Triage and Remediation Audit

## Purpose
Map every failed Phase137 retention-review finding to exactly one explicit, independently reviewed remediation plan. Preserve the original finding and its evidence; triage does not close findings, execute remediation, renew retention, or release the governance hold.

## Inputs
- Phase137 blocked review report with exact SHA-256 and one or more findings.
- Matching review, schedule, monitor, attestation, transfer, manifest, chain, seal, authorization, policy, successor, and bounded `RETENTION_RENEWAL_ONLY` scope.
- Exactly one remediation item per source finding, with unique item IDs, finding references, severity, actionable remediation, accepted owner, independent reviewer, and deadline within 30 days.
- Every item remains OPEN or IN_PROGRESS; evidence preservation is required, source evidence is preserved, and auto-close/finding-cleared flags are false.
- Independent risk review accepts the plan; all findings remain open and all mutation, renewal, execution, and hold-release flags remain false.

## Run
```bash
node --check scripts/phase138-retention-remediation-triage-audit.mjs
node scripts/phase138-retention-remediation-triage-audit.mjs --self-test
node scripts/phase138-retention-remediation-triage-audit.mjs --reviewReport artifacts/phase137/retention-evidence-review-report.json --triage artifacts/phase138/retention-remediation-triage.json --out artifacts/phase138/retention-remediation-triage-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_REMEDIATION_TRIAGE_VERIFIED_NOT_EXECUTED` only when every finding is mapped and every governance gate passes; otherwise outputs `GOVERNANCE_RETENTION_REMEDIATION_TRIAGE_BLOCKED`. No failed finding is silently cleared. This phase audits the remediation plan only; it does not perform remediation, mutate archives, delete evidence, change policy, renew retention, release a hold, or authorize execution.

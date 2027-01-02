# Phase137 — Retention Review Completion Evidence Audit

## Purpose
Verify that the scheduled Phase136 retention-evidence review was completed against the exact approved schedule and governance chain. Require independent audit, complete hash-bound evidence, zero unresolved exceptions, and an unchanged execution hold.

## Inputs
- Clean Phase136 handoff report with exact SHA-256.
- Matching schedule, monitor, attestation, transfer, manifest, chain, seal, authorization, policy, successor, policy-version, and `RETENTION_RENEWAL_ONLY` scope.
- Completion timestamp on/after the scheduled review and within a seven-day completion window.
- Acknowledged schedule owner and distinct independent evidence auditor.
- At least three unique, hash-bound evidence checks, all PASS; zero unresolved exceptions and no policy/scope drift.
- Explicit read-only/no-write/no-delete/hold-maintained/no-renewal/no-execution flags.

## Run
```bash
node --check scripts/phase137-retention-review-completion-audit.mjs
node scripts/phase137-retention-review-completion-audit.mjs --self-test
node scripts/phase137-retention-review-completion-audit.mjs --handoffReport artifacts/phase136/retention-review-handoff-report.json --review artifacts/phase137/retention-evidence-review.json --out artifacts/phase137/retention-evidence-review-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_EVIDENCE_REVIEW_COMPLETED_VERIFIED_READ_ONLY` or `GOVERNANCE_RETENTION_EVIDENCE_REVIEW_COMPLETION_BLOCKED`. This phase audits supplied completion evidence only; it does not change policy, renew retention, mutate/delete archives, release a hold, or authorize execution.

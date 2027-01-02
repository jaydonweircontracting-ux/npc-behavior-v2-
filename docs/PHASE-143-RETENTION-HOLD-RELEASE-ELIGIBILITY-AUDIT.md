# Phase143 — Retention Hold Release Eligibility Audit

## Purpose
Assess whether the retention governance chain is eligible for a separate hold-release decision. This phase does not authorize or perform release.

## Inputs
- Clean Phase142 post-closure chain-integrity report and exact SHA-256.
- Matching chain, manifest, seal, authorization, policy, closure inventory, and preserved source findings.
- Zero unresolved findings/exceptions and explicit policy, manifest, and authorization continuity.
- Satisfied retention period and no outstanding legal, preservation, or external obligation.
- Fresh independent final eligibility reviewer, separate release-decision authority, and independent witness.
- Explicit pending-separate-action state and false release/execution/mutation flags.

## Run
```bash
node --check scripts/phase143-retention-hold-release-eligibility-audit.mjs
node scripts/phase143-retention-hold-release-eligibility-audit.mjs --self-test
node scripts/phase143-retention-hold-release-eligibility-audit.mjs --integrityReport artifacts/phase142/post-closure-chain-integrity-report.json --assessment artifacts/phase143/hold-release-eligibility-assessment.json --out artifacts/phase143/hold-release-eligibility-report.json
```

## Outcomes and boundary
A clean result is `GOVERNANCE_RETENTION_HOLD_RELEASE_ELIGIBILITY_VERIFIED_NOT_RELEASED`. Any unresolved item blocks. The audit never releases a hold, authorizes execution, renews policy, deletes evidence, or mutates production/runtime state.

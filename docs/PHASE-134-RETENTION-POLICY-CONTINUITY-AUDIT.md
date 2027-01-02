# Phase134 — Retention Policy Continuity and Scope Drift Audit

## Purpose
Verify that the retention policy and bounded RETENTION_RENEWAL_ONLY scope remain unchanged after custody succession. Bind the attestation to Phase133 and require a separate policy owner and independent reviewer.

## Inputs
- Clean Phase133 custody-succession report with exact SHA-256 binding.
- Matching transfer, manifest, chain, seal, authorization, policy, and successor-custodian identities.
- Policy version, matching expected/observed policy hashes, current effective/retention dates, and no-change/no-scope-drift attestations.
- Separate RETENTION_POLICY_OWNER and INDEPENDENT_POLICY_REVIEWER attestations.
- Explicit read-only, no-policy-write, no-archive-mutation, no-deletion, hold-maintained, and false execution flags.

## Run
```bash
node --check scripts/phase134-retention-policy-continuity-audit.mjs
node scripts/phase134-retention-policy-continuity-audit.mjs --self-test
node scripts/phase134-retention-policy-continuity-audit.mjs --successionReport artifacts/phase133/custody-succession-report.json --attestation artifacts/phase134/retention-policy-attestation.json --out artifacts/phase134/retention-policy-continuity-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_POLICY_CONTINUITY_VERIFIED_READ_ONLY` or `GOVERNANCE_RETENTION_POLICY_CONTINUITY_BLOCKED`. This audits supplied policy evidence only. It does not change policy, archive data, release the hold, or authorize execution.

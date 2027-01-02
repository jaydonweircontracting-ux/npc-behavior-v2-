# Phase135 — Retention Governance Evidence Continuity Monitor

## Purpose
Continuously verify that Phase134's approved retention-policy attestation remains connected to the same custody, authorization, manifest, evidence-chain, and successor identities. Detect stale reviews, policy-hash drift, scope drift, missing evidence, and reviewer conflicts without changing any source record.

## Inputs
- Clean Phase134 policy-continuity report and exact SHA-256.
- Matching attestation, transfer, manifest, chain, seal, authorization, policy, successor, policy-version, and bounded `RETENTION_RENEWAL_ONLY` scope.
- Matching observed, expected, and attested policy hashes; explicit no-drift flags.
- Fresh review timestamp (no more than 30 days old) and a future next-review date within 31 days.
- At least two distinct independent evidence-monitor reviewers, separate from Phase134 policy owner/reviewer and successor custodian.
- At least three unique, hash-bound evidence checks, all PASS.
- Explicit read-only/no-write/no-delete/hold-maintained/no-execution flags.

## Run
```bash
node --check scripts/phase135-retention-evidence-continuity-monitor.mjs
node scripts/phase135-retention-evidence-continuity-monitor.mjs --self-test
node scripts/phase135-retention-evidence-continuity-monitor.mjs --policyReport artifacts/phase134/retention-policy-continuity-report.json --monitor artifacts/phase135/retention-evidence-monitor.json --out artifacts/phase135/retention-evidence-continuity-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_EVIDENCE_CONTINUITY_VERIFIED_CURRENT` only when every continuity, freshness, independence, evidence, and non-execution gate passes; otherwise outputs `GOVERNANCE_RETENTION_EVIDENCE_CONTINUITY_BLOCKED`. A blocked result is not a waiver. The monitor never changes policy or archive data, deletes evidence, releases a hold, or authorizes renewal/execution.

# Phase145 — Controlled Hold Release Application and Independent Post-Release Verification Audit

## Purpose
Audit a separately recorded retention-hold release application after Phase144 dual-control authorization. This script verifies evidence; it never performs the release.

## Inputs
- Clean Phase144 decision report and exact SHA-256.
- Application record matching the decision, chain, manifest, seal, release authority, and independent witness.
- Exactly one ACTIVE-to-RELEASED transition within 24 hours of authorization.
- Distinct before/after state evidence references and SHA-256 hashes.
- Independent post-release verifier, separate from the release authority and witness.
- Explicit false flags for execution, renewal, deletion, policy/archive/production/runtime changes, and unrelated mutation.

## Run
```bash
node --check scripts/phase145-controlled-hold-release-application-audit.mjs
node scripts/phase145-controlled-hold-release-application-audit.mjs --self-test
node scripts/phase145-controlled-hold-release-application-audit.mjs --decisionReport artifacts/phase144/hold-release-decision-report.json --application artifacts/phase145/hold-release-application.json --out artifacts/phase145/hold-release-application-report.json
```

## Boundary
A clean result confirms only that the separately performed hold-release application is evidenced and independently verified. The audit does not release a hold, execute workloads, renew retention, delete evidence, or mutate policy, archives, production, or runtime state.

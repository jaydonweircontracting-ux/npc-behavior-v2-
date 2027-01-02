# Phase89 — Recovery Stability Closure and Release Re-entry Gate

## Purpose

Close the recovery evidence chain only after Phase87 execution verification and Phase88 three-window stability confirmation both pass. Require a separate, current human authorization for a release re-entry review, bound to the exact source report hashes and recovered target identity.

## Required inputs

- Phase87 report: `RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED`, complete recovery target identity and read-only authority boundary.
- Phase88 report: `POST_RECOVERY_STABILITY_CONFIRMED`, exactly three observations, no findings, and `phase87ReportSha256` equal to the exact Phase87 input bytes' SHA-256.
- Separate authorization artifact: `AUTHORIZE_RELEASE_REENTRY_REVIEW`, scope `RELEASE_REENTRY`, independent reviewer distinct from the recovery operator, exact Phase87/88 hashes, recovery ID and target identity, attestation hash and validity window no longer than 24 hours.

## Run

```bash
node --check scripts/phase89-release-reentry-gate.mjs
node scripts/phase89-release-reentry-gate.mjs --self-test
node scripts/phase89-release-reentry-gate.mjs \
  --phase87 artifacts/phase87/recovery-verification.json \
  --phase88 artifacts/phase88/stability-report.json \
  --authorization artifacts/phase89/reentry-authorization.json \
  --out artifacts/phase89/reentry-gate.json
```

Accepted status: `RELEASE_REENTRY_REVIEW_READY`. Otherwise: `RELEASE_REENTRY_BLOCKED`.

## Authority boundary

A passing report is only a readiness finding for a separately controlled release review. It does not authorize release execution, deploy, roll back, send notifications, contact production or mutate runtime. A further explicit release execution authorization and execution receipt are required before any deployment action.

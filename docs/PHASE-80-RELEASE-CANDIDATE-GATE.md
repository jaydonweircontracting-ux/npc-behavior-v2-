# Phase80 — Release Candidate Readiness Gate

## Purpose

Decide whether a repair with accepted Phase79 long-horizon evidence has sufficient release artifact, served-build, smoke-test, rollback and explicit owner authorization evidence to be presented for a separate deployment review.

## Required evidence

- Exact Phase79 audit SHA-256.
- Candidate commit, runtime hash and build ID matching the repair verified by Phase79.
- Bundle, source map and build-manifest SHA-256 values plus artifact location and Pages workflow run ID.
- Verified served commit/build/runtime identity exactly matching the candidate.
- At least three passing smoke tests with evidence hashes.
- Zero page errors and unhandled rejections.
- Rollback commit, bundle hash, procedure and named monitoring owner.
- Current owner authorization binding the exact Phase79 audit, release manifest and candidate commit. Authorization expires within 24 hours.

## Run

```bash
node --check scripts/phase80-release-candidate-gate.mjs
node scripts/phase80-release-candidate-gate.mjs --self-test
node scripts/phase80-release-candidate-gate.mjs \
  --phase79-audit artifacts/phase79/stability-audit.json \
  --release artifacts/phase80/release-candidate.json \
  --authorization artifacts/phase80/release-authorization.json \
  --out artifacts/phase80/release-readiness.json
```

Accepted status: `RELEASE_CANDIDATE_READY_FOR_SEPARATE_DEPLOYMENT_REVIEW`.

## Authority boundary

Phase80 only evaluates evidence for a release candidate. It does not trigger GitHub Actions, publish Pages, merge, deploy, mutate runtime or grant deployment permission. A separate deployment process must obtain its own approval and revalidate all inputs immediately before action.

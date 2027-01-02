# Phase178 — Post-sign-off Governance Drift Watch and Revocation Readiness Audit

## Purpose and boundary
Audit whether an already authorized governance approval remains supported by current evidence. Detect post-approval control drift, validate the watch cadence and evidence chain, and ensure high/critical drift has documented suspension/revocation readiness. This tool does not suspend, revoke, reinstate, notify, or alter governance state.

## Required inputs
- A Phase177 integrity report with exact status `GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_VERIFIED_READ_ONLY` and zero findings.
- An independently authorized active approval record, including approval ID, authority basis, approval timestamp and a recorded grant.
- A unique, hash-bound approved control baseline.
- At least two chronological, unique, recent watch cycles with observed-control snapshot hashes and evidence hashes.
- A drift register with unique IDs, control, severity, state, detection timestamp, owner, description, response due date and evidence hash. High/critical open drift requires a documented suspension recommendation, hash-bound evidence and two independent attested reviewers. Resolved drift requires independent closure evidence.
- Two independent current reviewers and explicit read-only/no-mutation attestations.

The Phase177 report, approval record and baseline are SHA-256 checked against their actual repository-contained input files. The current observed-control snapshot is supplied separately and hashed from its actual file; its digest must agree with both the latest watch cycle and the watch manifest. Evidence paths outside the repository are rejected.

## Execution
```bash
node --check scripts/phase178-post-signoff-governance-drift-revocation-readiness-audit.mjs
node scripts/phase178-post-signoff-governance-drift-revocation-readiness-audit.mjs --self-test
node scripts/phase178-post-signoff-governance-drift-revocation-readiness-audit.mjs --phase177Report <phase177-report.json> --approvalRecord <approval.json> --baseline <baseline.json> --watch <watch.json> --currentObservedControls <snapshot.json> --out <report.json>
```

Self-tests cover valid watch evidence, wrong baseline hash, insufficient watch cycles, unowned drift, critical drift without suspension readiness, and attempted revocation.

## Interpretation
`GOVERNANCE_POST_SIGNOFF_DRIFT_WATCH_VERIFIED_READ_ONLY` means only that the supplied watch evidence passed this audit. Any missing, stale, inconsistent or unsafe evidence returns `GOVERNANCE_POST_SIGNOFF_DRIFT_WATCH_BLOCKED`. A blocked result is a signal for authorized human review, not an automated revocation.

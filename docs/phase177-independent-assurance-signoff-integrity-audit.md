# Phase177 — Independent Assurance Governance Sign-off and Evidence Chain Integrity Audit

## Purpose
Provide a read-only gate over the complete Phase170–176 assurance chain before a separate authorized governance body considers sign-off. This audit never grants, writes, or implies approval.

## Required evidence
The manifest must contain exactly one record for each phase and the exact successful status:
- 170: `GOVERNANCE_CORRECTIVE_ACTION_CLOSURE_READINESS_VERIFIED_READ_ONLY`
- 171: `GOVERNANCE_SUSTAINED_CONTROL_MONITORING_VERIFIED_READ_ONLY`
- 172: `GOVERNANCE_MONITORING_INCIDENT_DRIFT_VERIFIED_READ_ONLY`
- 173: `GOVERNANCE_POST_INCIDENT_LEARNING_VERIFIED_READ_ONLY`
- 174: `GOVERNANCE_CORRECTIVE_ACTION_EFFECTIVENESS_VERIFIED_READ_ONLY`
- 175: `GOVERNANCE_POST_RESILIENCE_CONTROLS_REVALIDATED_READ_ONLY`
- 176: `GOVERNANCE_CONTINUOUS_ASSURANCE_TREND_VERIFIED_READ_ONLY`

Each phase record supplies `scriptPath`, `reportPath`, their SHA-256 digests, `generatedAt`, exact `status`, and a `museVerification` record with PASS, reviewer identity, recent verification timestamp, evidence reference and SHA-256. Phases 171–176 must bind `upstreamReportSha256` to the immediately preceding phase's report digest. Both report and verification evidence must be no older than 30 days.

The manifest also requires two or more distinct, authorized, independent, attested approvers with authority basis and hash-bound evidence. Approvers must not be any phase's Muse verifier. The manifest itself must carry a recent review timestamp and read-only attestation.

## Execution
```bash
node --check scripts/phase177-independent-assurance-signoff-integrity-audit.mjs
node scripts/phase177-independent-assurance-signoff-integrity-audit.mjs --self-test
node scripts/phase177-independent-assurance-signoff-integrity-audit.mjs --manifest <manifest.json> --out <report.json>
```

The runtime computes actual SHA-256 values from repository-contained script and report paths; it rejects paths outside the repository. The self-test covers a valid chain and blocks wrong hashes, missing phase evidence, non-success status, stale evidence, reviewer overlap, and attempted mutation.

## Authority boundary
Output is either `GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_VERIFIED_READ_ONLY` or `GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_BLOCKED`. A verified result means only that supplied evidence passed this audit. It is not governance approval. No sign-off, notification, execution, production write, runtime mutation, or governance-state change is performed.

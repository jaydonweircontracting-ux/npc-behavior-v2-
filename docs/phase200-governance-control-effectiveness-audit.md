# Phase200 — Governance Control Effectiveness and Evidence-to-Outcome Audit

## Purpose
Determine whether each declared governance control has measurable success criteria and whether current, intact, independently attested evidence supports its effectiveness claim.

## Input contract
Schema version 1 requires a unique assessment ID, a review no older than 30 days, read-only attestation, and explicit false mutation/write flags. Every control has a unique control ID and evidence ID, metric, numeric threshold, supported comparison operator, effectiveness claim, evidence reference and digest, observation timestamp, positive maximum evidence age, source owner, and source system.

Observed evidence must match the declared digest and provenance, be immutable, complete, untruncated, and not superseded. Its metric value must satisfy the declared comparison and both the control and evidence must claim EFFECTIVE. Omitted and unreferenced evidence is rejected.

## Run
```bash
node --check scripts/phase200-governance-control-effectiveness-audit.mjs
node scripts/phase200-governance-control-effectiveness-audit.mjs --self-test
node scripts/phase200-governance-control-effectiveness-audit.mjs --assessment <assessment.json> --evidence <evidence.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover a valid measurable outcome and negative cases for stale evidence, digest mismatch, failed metric threshold, unsupported provenance, missing criteria, and mutation.

## Authority boundary
Success is `GOVERNANCE_CONTROL_EFFECTIVENESS_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_CONTROL_EFFECTIVENESS_BLOCKED`. This audit does not change controls, evidence, production, or runtime state.

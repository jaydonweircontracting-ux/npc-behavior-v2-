# Phase115 — Archive Rehearsal Evidence Audit

## Purpose
Verify the recorded evidence from the Phase114 documentation-only archive rehearsal. This phase checks the exact Phase114 readiness report binding, the five ordered rehearsal observations, evidence-reference uniqueness, operator/reviewer separation, and explicit confirmation that no restore, execution, write, runtime touch, or credential collection occurred.

## Inputs
- Phase114 report with `GOVERNANCE_ARCHIVE_REHEARSAL_PLAN_READY`, five steps, no findings, and zero failed checks.
- Rehearsal evidence record bound to the exact SHA-256 of the Phase114 report.
- Distinct operator and reviewer identities and a bounded, ordered start/completion window.
- Five unique evidence references, each with a SHA-256 digest and documented-only outcome.
- Independent reviewer attestation confirming evidence review and no execution.
- Explicit false flags for restore, execution, archive mutation, production write, runtime mutation, and credential collection.

## Run
```bash
node --check scripts/phase115-rehearsal-evidence-audit.mjs
node scripts/phase115-rehearsal-evidence-audit.mjs --self-test
node scripts/phase115-rehearsal-evidence-audit.mjs --readinessReport artifacts/phase114/rehearsal-readiness-report.json --record artifacts/phase115/rehearsal-evidence.json --out artifacts/phase115/rehearsal-evidence-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_ARCHIVE_REHEARSAL_EVIDENCE_VERIFIED` or `GOVERNANCE_ARCHIVE_REHEARSAL_EVIDENCE_BLOCKED`. A verified report validates supplied documentation and evidence references; it does not prove that a real recovery was attempted, that archive copies are recoverable, or that the evidence references are independently hosted. The verifier performs no restore, archive mutation, production write, credential collection, or runtime execution.

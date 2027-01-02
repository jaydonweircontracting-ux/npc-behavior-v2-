# Phase109 — Governance Evidence Ledger and Audit Trail Continuity

## Purpose
Reconcile the governance evidence reports for Phases 103–108 into one ordered, hash-bound audit ledger. This is a read-only evidence audit, not a recovery release or execution authorization.

## Manifest format
Create `artifacts/phase109/evidence-ledger-manifest.json` with six ordered entries. Each entry supplies:
- `phase`: integer 103 through 108, with no gaps.
- `reportPath`: path to the corresponding JSON report, relative to the repository root or absolute.
- `expectedStatus`: exact status expected for that phase.
- `parents`: mapping from a sourceHashes field in this report to its parent phase number.

Required internal continuity links:
- Phase104: `phase103Sha256` → 103
- Phase105: `phase104ReportSha256` → 104
- Phase106: `phase104ReportSha256` → 104 and `phase105ReportSha256` → 105
- Phase107: `phase106ReadinessReportSha256` → 106
- Phase108: `phase107ReportSha256` → 107

Phase103 is the ledger's first entry; its Phase102 predecessor is outside this ledger range. Each SHA-256 is calculated from the exact report file bytes by the verifier, not trusted from the manifest.

## Validation
- Exactly six entries in strict 103–108 order.
- Unique phases, report paths and report hashes.
- Exact expected status, clean findings and zero failed checks.
- All authority blocks present, with execution, archive mutation, production write and runtime mutation controls explicitly false.
- Every declared parent is an earlier ledger phase and its sourceHashes field equals the computed SHA-256 of that exact parent report.
- Immediate predecessor continuity for every phase after 103.
- Package IDs consistent across reports where supplied.

## Run
```bash
node --check scripts/phase109-governance-evidence-ledger.mjs
node scripts/phase109-governance-evidence-ledger.mjs --self-test
node scripts/phase109-governance-evidence-ledger.mjs --manifest artifacts/phase109/evidence-ledger-manifest.json --out artifacts/phase109/evidence-ledger-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_LEDGER_RECONCILED` or `GOVERNANCE_EVIDENCE_LEDGER_BLOCKED`. A reconciled ledger confirms only the supplied report files and declared links. It does not independently authenticate the originating systems, establish the completeness of external evidence, revoke or issue approvals, or authorize recovery execution. No production, archive or runtime changes occur.

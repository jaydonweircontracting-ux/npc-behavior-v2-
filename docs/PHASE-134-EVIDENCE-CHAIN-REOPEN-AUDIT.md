# Phase134 — Evidence Chain Reopen and Exception Recovery Audit

## Purpose
Audit a formally recorded exception that reopens a previously reviewed evidence chain. A reopen invalidates the prior closeout recommendation, preserves the original record and source references, and requires a new closeout after the exception is resolved. This is a metadata-only status audit: it does not modify evidence or execute operational actions.

## Inputs
- Phase133 closeout report and original closeout record.
- Reopen record bound to exact SHA-256 values for both.
- Original closeout, checkpoint, and manifest identities.
- One specific trigger: HASH_MISMATCH, CUSTODY_EXPIRY, SOURCE_CHANGE, NEW_FINDING, REVIEWER_CONFLICT, or EVIDENCE_GAP.
- Trigger evidence reference, description, locator, affected source SHA-256, and detection timestamp.
- Distinct EXCEPTION_OWNER and INDEPENDENT_GOVERNANCE_REVIEWER with explicit acknowledgements.
- Explicit prior recommendation invalidation, new closeout requirement, evidence preservation, and false mutation/execution flags.

## Run
```bash
node --check scripts/phase134-evidence-chain-reopen-audit.mjs
node scripts/phase134-evidence-chain-reopen-audit.mjs --self-test
node scripts/phase134-evidence-chain-reopen-audit.mjs --closeoutReport artifacts/phase133/evidence-chain-closeout-report.json --closeoutRecord artifacts/phase133/evidence-chain-closeout.json --reopen artifacts/phase134/evidence-chain-reopen.json --out artifacts/phase134/evidence-chain-reopen-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_CHAIN_REOPENED_EXCEPTION_RECORDED_NOT_EXECUTED` or `GOVERNANCE_EVIDENCE_CHAIN_REOPEN_BLOCKED`. VERIFIED/REOPENED means the supplied exception record is internally consistent and the old recommendation is no longer valid. It does not prove the trigger evidence is externally authentic. No source mutation, archive write, deletion, release, renewal, deployment, or runtime action is performed or enabled.

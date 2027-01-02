# Phase135 — Exception Resolution Evidence Audit

## Purpose
Verify that an exception recorded by Phase134 has a specific resolution evidence record, that the trigger and original chain identities remain intact, and that new independent reviewers have assessed the resolution. A successful result requires a new closeout; it never restores the superseded Phase133 recommendation.

## Inputs
- Phase134 reopen report and original reopen record.
- Resolution record bound to exact SHA-256 values for both.
- Matching reopen ID, trigger type/reference, superseded closeout, checkpoint, and manifest.
- Resolution evidence description, locator, SHA-256, availability assertion, and timestamp.
- Two new independent reviewers, distinct from both Phase134 reviewers, with EXCEPTION_REMEDIATION_OWNER and INDEPENDENT_REMEDIATION_VERIFIER roles.
- Explicit preserved reopen record, invalid prior recommendation, required new closeout, and false mutation/execution flags.

## Run
```bash
node --check scripts/phase135-exception-resolution-audit.mjs
node scripts/phase135-exception-resolution-audit.mjs --self-test
node scripts/phase135-exception-resolution-audit.mjs --reopenReport artifacts/phase134/evidence-chain-reopen-report.json --reopenRecord artifacts/phase134/evidence-chain-reopen.json --resolution artifacts/phase135/exception-resolution.json --out artifacts/phase135/exception-resolution-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EXCEPTION_RESOLUTION_VERIFIED_PENDING_NEW_CLOSEOUT` or `GOVERNANCE_EXCEPTION_RESOLUTION_BLOCKED`. VERIFIED means the submitted resolution record is internally consistent; it does not establish external authenticity of the evidence locator or content. The Phase133 closeout remains superseded. No evidence mutation, archive write, deletion, release, renewal, deployment, or runtime action is performed or enabled.

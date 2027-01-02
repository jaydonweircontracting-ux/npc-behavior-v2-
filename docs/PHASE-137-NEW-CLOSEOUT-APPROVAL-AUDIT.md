# Phase137 — New Closeout Human Approval Audit

## Purpose
Verify independent human approval of the new post-exception closeout proposal produced by Phase136. Approval is bound to the exact proposal and revalidated chain, but remains pending a separate administrative execution gate. It cannot revive the superseded Phase133 recommendation.

## Inputs
- Phase136 post-exception closeout report and exact proposal.
- Approval record bound to their SHA-256 values.
- Matching new closeout, reopen, resolution, checkpoint, and manifest identities.
- Two distinct approvers with GOVERNANCE_CLOSEOUT_AUTHORITY and INDEPENDENT_CONTROL_WITNESS roles; neither may be a Phase136 proposal reviewer.
- Exact EVIDENCE_AUDIT_CHAIN_CLOSEOUT_ONLY scope, authorization reference, and an approval window no longer than seven days.
- Explicit pending-gate status and false administrative execution, archive-write, source-mutation, deletion, production-write, runtime, and execution flags.

## Run
```bash
node --check scripts/phase137-new-closeout-approval-audit.mjs
node scripts/phase137-new-closeout-approval-audit.mjs --self-test
node scripts/phase137-new-closeout-approval-audit.mjs --closeoutReport artifacts/phase136/new-closeout-report.json --proposal artifacts/phase136/new-closeout-proposal.json --approval artifacts/phase137/new-closeout-approval.json --out artifacts/phase137/new-closeout-approval-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_NEW_CLOSEOUT_APPROVAL_VERIFIED_PENDING_SEPARATE_GATE` or `GOVERNANCE_NEW_CLOSEOUT_APPROVAL_BLOCKED`. VERIFIED means the submitted approval record is internally consistent. It does not close the evidence chain or pass an execution gate. No archive write, deletion, source mutation, release, renewal, deployment, or runtime action is performed or enabled.

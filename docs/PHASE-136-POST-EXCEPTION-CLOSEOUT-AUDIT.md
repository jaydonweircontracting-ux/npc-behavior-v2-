# Phase136 — Post-Exception Revalidation and New Closeout Audit

## Purpose
Verify that the reopened evidence chain has been revalidated after the Phase135 exception resolution and that a new administrative closeout recommendation is independently reviewed. The prior Phase133 closeout remains permanently superseded in this chain. This phase does not execute a closeout or operational action.

## Inputs
- Phase135 resolution report and resolution record.
- Fresh Phase132 integrity-checkpoint report and checkpoint record, generated after the exception resolution.
- New closeout proposal bound to exact SHA-256 values for all four inputs.
- Matching reopen, resolution, checkpoint, and manifest identities plus a complete reviewed-entry count.
- Two distinct closeout reviewers who did not review the Phase134 reopen; both review the new checkpoint and resolution evidence.
- Advisory disposition, pending separate authority, and explicit false mutation/execution flags.

## Run
```bash
node --check scripts/phase136-post-exception-closeout-audit.mjs
node scripts/phase136-post-exception-closeout-audit.mjs --self-test
node scripts/phase136-post-exception-closeout-audit.mjs --resolutionReport artifacts/phase135/exception-resolution-report.json --resolutionRecord artifacts/phase135/exception-resolution.json --integrityReport artifacts/phase136/fresh-integrity-checkpoint-report.json --checkpoint artifacts/phase136/fresh-integrity-checkpoint.json --newCloseout artifacts/phase136/new-closeout-proposal.json --out artifacts/phase136/new-closeout-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_POST_EXCEPTION_REVALIDATION_AND_NEW_CLOSEOUT_VERIFIED_NOT_EXECUTED` or `GOVERNANCE_POST_EXCEPTION_CLOSEOUT_BLOCKED`. VERIFIED means the supplied new proposal and post-resolution checkpoint are internally consistent. It does not execute administrative closure or authorize operational work. No archive write, deletion, source mutation, release, renewal, deployment, or runtime action is performed or enabled.

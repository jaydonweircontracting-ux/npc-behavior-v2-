# Phase271 — Governance Decision Appeal-Review Evidence Audit

## Purpose
Read-only validation that appeals against governance decisions have a traceable submission, independent reviewer, documented grounds and outcome, conflict declaration, and coherent chronology.

## Input
UTF-8 JSON containing:
- `decisions`: records with unique `id`, `decisionMaker`, and `decidedAt`.
- `appeals`: records with unique `id`, `decisionId`, `appellant`, `reviewer`, `grounds`, `requestRef`, `evidenceRefs`, `submittedAt`, `reviewedAt`, `outcome` (upheld, reversed, remanded, dismissed), `reviewRationale`, and `conflictDeclared: true`. A remand also requires `remandTarget`.

The appeal reviewer must differ from the original decision-maker. Submission must not precede the original decision, and review must not precede submission.

## Run
```sh
node scripts/phase271-governance-decision-appeal-review.mjs --self-test
node scripts/phase271-governance-decision-appeal-review.mjs --input docs/fixtures/decision-appeal-register.json
```

The report is written to stdout. The input path is restricted to the repository root.

## Checks
- required arrays and unique decision/appeal identifiers;
- appeal-to-original-decision referential integrity;
- independent reviewer separation;
- submission and review chronology;
- appeal grounds and request reference;
- evidence-reference presence;
- valid appeal outcome and reasoned disposition;
- remand target when applicable;
- explicit conflict declaration.

## Status and exit codes
`PASS` means no blocker-level issue; warnings may remain. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
This audit validates declared appeal records and metadata. It does not authenticate participants, decide whether grounds are meritorious, prove that evidence was considered, or guarantee that an appeal mechanism is legally or procedurally adequate. Phase270 checks the original decision and escalation traceability. No network, deployment, or source-register mutation occurs.

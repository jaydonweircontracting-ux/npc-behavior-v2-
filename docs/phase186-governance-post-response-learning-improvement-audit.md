# Phase186 — Governance Post-Response Learning and Improvement Audit

## Purpose
Verify that control degradation and recurrence responses produce documented lessons, evidence-backed root-cause assessments, independent after-action review, and owned corrective-improvement plans. This audit does not implement the plans or change controls.

## Inputs
Requires a Phase185 report with exact status `GOVERNANCE_CONTROL_DEGRADATION_RESPONSE_READINESS_VERIFIED_READ_ONLY` and no findings. The learning register must bind the SHA-256 of the actual Phase185 report, have a recent review timestamp, and attest to read-only operation.

Each after-action review links an incident and response, identifies a facilitator and a distinct independent reviewer, and includes hash-bound evidence. Each lesson records the incident, lesson statement, root cause, recurrence assessment, owner, and evidence. Every lesson links to a review and at least one improvement action. Improvement actions require an owner, priority, due date, approval reference and digest, and defined scope; they must remain unimplemented by this audit.

## Run
```bash
node --check scripts/phase186-governance-post-response-learning-improvement-audit.mjs
node scripts/phase186-governance-post-response-learning-improvement-audit.mjs --self-test
node scripts/phase186-governance-post-response-learning-improvement-audit.mjs --phase185Report <phase185-report.json> --learningRegister <learning.json> --out <report.json>
```

All paths must be repository-contained. The audit recomputes the Phase185 source SHA-256 and checks the exact register binding. Self-tests cover a valid learning record, wrong source hash, missing review, missing improvement action, reviewer/facilitator overlap, and attempted improvement execution.

## Authority boundary
Successful output is `GOVERNANCE_POST_RESPONSE_LEARNING_IMPROVEMENT_VERIFIED_READ_ONLY`; otherwise output is `GOVERNANCE_POST_RESPONSE_LEARNING_IMPROVEMENT_BLOCKED`. Verification is not authorization to implement an action. No improvement execution, control mutation, decision change, notification, production write, or runtime mutation occurs.

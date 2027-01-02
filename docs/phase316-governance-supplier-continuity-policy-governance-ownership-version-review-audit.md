# Phase 316 — Supplier Continuity Evidence Assurance Policy Governance, Ownership, Version Control and Periodic Review Audit

## Purpose
Provide a deterministic, local, read-only audit of supplier-continuity policy governance records. The audit highlights missing accountability, invalid version lifecycles, incomplete authorization evidence, overdue reviews, broken policy mappings, uncontrolled exceptions, and weak distribution/acknowledgement traceability.

## Files
- Script: `scripts/phase316-governance-supplier-continuity-policy-governance-ownership-version-review-audit.mjs`
- Input: UTF-8 JSON register.
- Output: JSON report; no source register is changed.

## Input schema
All collections are optional arrays; absent collections are treated as empty:
- `policies`: `id`, `title`, `scope`, `owner`, `status` (`draft|active|retired|superseded`), `currentVersionId`, `supersededByPolicyId`.
- `versions`: `id`, `policyId`, `effectiveAt`, optional `expiresAt`, `status`, optional `supersedesVersionId`.
- `approvals`: `id`, `versionId`, `approver`, `approvedAt`, `evidenceId`, `decision`.
- `reviews`: `id`, `policyId`, `dueAt`, optional `completedAt`, `reviewer`, optional `outcome`.
- `mappings`: `id`, `policyId`, `targetType` (`control|evidence`), `targetId`.
- `exceptions`: `id`, `policyId`, `riskAcceptanceOwner`, `approvedAt`, `expiresAt`, `status`, `compensatingControl`.
- `distributions`: `id`, `versionId`, `recipient`, `distributedAt`.
- `acknowledgements`: `id`, `distributionId`, `recipient`, `status`, optional `acknowledgedAt`.
- Optional lookup arrays: `controlIds`, `evidenceIds`. When supplied, mapping and approval evidence references are checked against them.

Dates must be parseable by JavaScript `Date.parse`. The current time defaults to the machine clock; callers of the exported `evaluate(input, nowValue)` may inject a fixed timestamp for deterministic review.

## Checks
1. Policy identifiers, title, scope, owner, status, current-version and supersession integrity.
2. Version uniqueness, parent-policy linkage, effective/expiry ordering, supersession links and expired-current state.
3. Approval identity, version linkage, approver, date, evidence reference and approval decision.
4. Review ownership, due dates, overdue state, completion timing and outcome.
5. Policy-to-control/evidence mapping integrity, including optional lookup validation.
6. Exception ownership, approval, expiry, active-expired state and compensating-control reference.
7. Distribution version/recipient/date traceability and acknowledgement linkage.

## Usage
```sh
node scripts/phase316-governance-supplier-continuity-policy-governance-ownership-version-review-audit.mjs --input policy-register.json
node scripts/phase316-governance-supplier-continuity-policy-governance-ownership-version-review-audit.mjs --input policy-register.json --output policy-audit.json
node scripts/phase316-governance-supplier-continuity-policy-governance-ownership-version-review-audit.mjs --self-test
```

## Result and exit codes
- `PASS`: no findings.
- `REVIEW`: non-blocking review findings exist.
- `BLOCKED`: one or more error findings exist.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED; invalid invocation or malformed JSON throws an execution error.

The report includes `schemaVersion`, `readOnly`, `mutated`, `status`, `issues` and collection/error counts in `summary`.

## Assurance boundary
This is a register-consistency and evidence-reference audit, not a legal opinion, certification, policy-effectiveness determination, or proof that source records are authentic. A PASS only means the supplied data passed these programmed checks. Empty collections can pass; completeness of the supplied population must be established separately. The script performs no network calls and does not alter application runtime files.

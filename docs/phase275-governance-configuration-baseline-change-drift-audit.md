# Phase275 — Governance Configuration Baseline, Change Control and Drift Assurance Audit

## Purpose

Read-only review of a supplied configuration-management register. It assesses managed-system ownership, approved configuration baselines, change authorization and validation, emergency-change retrospective review, rollback evidence, and configuration-drift remediation.

It does not inspect live infrastructure, compare deployed configuration to source control, apply changes, or modify game/runtime files.

## Run

```sh
node scripts/phase275-governance-configuration-baseline-change-drift-audit.mjs --self-test
node scripts/phase275-governance-configuration-baseline-change-drift-audit.mjs --input <register.json>
node scripts/phase275-governance-configuration-baseline-change-drift-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `systems[]`: `id`, `owner`, `environment`
- `baselines[]`: `id`, `systemId`, `version`, `approver`, `approvedAt`, `evidenceRef`, optional `reviewDueAt`
- `changes[]`: `id`, `systemId`, `requester`, `approver`, `approvedAt`, `status`, optional `emergency`, `postReviewOwner`, `postReviewDueAt`, `validationEvidenceRef`, `rollbackEvidenceRef`
- `driftFindings[]`: `id`, `systemId`, `detectedAt`, `status`, `owner`, `dueAt`, `risk`, `riskAccepted`, `resolutionEvidenceRef`

Evidence references are identifiers only; the script does not fetch or authenticate their contents.

## Checks

The audit flags missing/duplicate system, baseline, and change identifiers; missing system ownership; baselines referencing unknown systems or lacking version, approval, or evidence; overdue baseline reviews; changes referencing unknown systems or lacking requester/approval details; emergency changes without retrospective review ownership and due date; implemented changes without validation evidence; failed changes without rollback evidence; and drift findings with unknown systems, missing timestamps, unowned/overdue remediation, unverified closure, or unresolved critical risk without explicit acceptance.

Any critical or high issue produces BLOCKED. Medium findings are reported but do not independently block.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation time, counts, severity counts, and stable issue codes. PASS establishes only that the supplied register passed these programmed checks. It does not demonstrate actual infrastructure compliance, completeness of configuration inventory, or live absence of drift.

The self-test includes clean and negative fixtures and must be run separately before reporting test success. No production changes, runtime modifications, or deployment are implied.

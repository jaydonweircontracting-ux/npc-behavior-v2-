# Phase 383 — Sustainment Monitoring Exception and Reopening Governance

## Purpose

Audit the governance metadata for interruptions or failures in preventive-action sustainment monitoring, including exception ownership, containment, escalation, resolution, formal reopening, replacement controls, and approval to return to sustainment.

## Input contract

The script accepts a UTF-8 JSON object with optional arrays:

- `actions[]`: preventive-action records; each should have a stable `id`.
- `exceptions[]`: `id`, `actionId`, `type`, `severity`, `detectedAt`, `detectedBy`, `impactAssessmentRef`, `containmentActionRef`, `owner`, `escalationDueAt`, `escalatedAt`, `status`, `resolutionPlanRef`, `closedAt`, `closureEvidenceRef`, and `closureApprovedBy`.
- `reopenings[]`: `id`, `actionId`, `triggerEvidenceRef`, `authorizedBy`, `authorizedAt`, `replacementControlRef`, `owner`, `status`, `verificationEvidenceRef`, `returnApprovedBy`, and `returnApprovedAt`.

Severity values are `low`, `moderate`, `high`, or `critical`. Dates must be parseable date strings. The exported `evaluate(input, nowValue)` accepts an injectable clock for deterministic audits.

## Checks

1. Exception and reopening identifiers are present and unique.
2. Exceptions and reopenings link to known preventive actions.
3. Exception classification, detection metadata, impact assessment, containment, and ownership are present.
4. Escalation deadlines are valid; overdue and high-severity escalation gaps are flagged.
5. Open exceptions have resolution plans; closed exceptions have closure evidence and approval.
6. Reopening has trigger evidence, authorization, an accountable owner, and replacement/interim control.
7. Return to sustainment requires verification evidence and explicit approval.

## Status and exit codes

- `PASS`: no metadata findings (exit 0).
- `REVIEW`: non-blocking gaps exist (exit 1).
- `BLOCKED`: at least one blocker exists (exit 2).

## Usage

```sh
node scripts/phase383-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-monitoring-exception-and-reopening-governance-audit.mjs --input register.json
node scripts/phase383-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-monitoring-exception-and-reopening-governance-audit.mjs --input register.json --output report.json
node scripts/phase383-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-monitoring-exception-and-reopening-governance-audit.mjs --self-test
```

## Limitations

This audit evaluates register fields and declared references only. It does not inspect referenced documents, authenticate signatures, independently confirm escalation, validate the adequacy of containment or replacement controls, or establish that the action is safe to return to sustainment. A `PASS` is not an assurance opinion; evidence sampling and operational verification remain necessary.

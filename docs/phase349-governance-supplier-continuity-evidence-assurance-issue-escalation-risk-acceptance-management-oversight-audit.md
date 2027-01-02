# Phase 349 — Supplier Continuity Evidence Assurance: Issue Escalation, Risk Acceptance, and Management Oversight

## Purpose

Provide a deterministic, read-only audit of the governance metadata used to escalate supplier-continuity issues, accept residual risks, and record management oversight. The audit identifies missing accountability, authority, dates, review conditions, and traceability.

This script evaluates register metadata only. It does not inspect source evidence, decide whether a risk is tolerable, validate delegated authority against policy, or establish that management actually considered the matter.

## Inputs

JSON object with optional arrays:

- `escalations[]`: `id`, `issueId`, `riskId`, `owner`, `level`, `severity`, `raisedAt`, `dueAt`, `status`, `managementNotified`, `riskAcceptanceRequired`, `resolutionEvidenceRef`.
- `riskAcceptances[]`: `id`, `riskId`, `acceptedBy`, `authorityBasis`, `acceptedAt`, `expiresAt`, `reviewDate`, `rationale`, `conditions`.
- `oversightReviews[]`: `id`, `reviewer`, `reviewedAt`, `scope`, `decision`, `minutesRef`, `decisionEvidenceRef`, `actionsRequired`, `actionRegisterRef`.

Dates should be ISO-8601 values. Evidence references should be stable identifiers resolvable in the organization's evidence repository.

## Checks

- Escalation identity, source-issue linkage, owner, level, status, and due-date validity.
- Overdue open escalations and closure evidence.
- Management notification for high, critical, or urgent escalations explicitly marked as not notified.
- Risk acceptance identity, risk linkage, named acceptor, authority basis, rationale, conditions, acceptance date, expiry and review dates.
- Expired or overdue risk acceptances.
- Presence of a risk acceptance when an escalation explicitly marks acceptance as required.
- Management review identity, reviewer, date, scope, decision, decision evidence, and action-register linkage.

## Run

```sh
node scripts/phase349-governance-supplier-continuity-evidence-assurance-issue-escalation-risk-acceptance-management-oversight-audit.mjs --input register.json
node scripts/phase349-governance-supplier-continuity-evidence-assurance-issue-escalation-risk-acceptance-management-oversight-audit.mjs --input register.json --output report.json
node scripts/phase349-governance-supplier-continuity-evidence-assurance-issue-escalation-risk-acceptance-management-oversight-audit.mjs --self-test
```

## Results and exit codes

- `PASS`: no findings from the implemented metadata checks.
- `REVIEW`: one or more completeness or traceability findings.
- `BLOCKED`: one or more blocker findings, including expired acceptance or overdue open escalation.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations

An absent finding is not proof that the supplier is resilient or that an accepted risk is appropriate. Human review must confirm risk appetite, approval authority, conflicts of interest, escalation timeliness, source-document authenticity, and whether decisions were implemented. Empty arrays are treated as empty registers; supply the authoritative register export before relying on a result.

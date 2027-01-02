# Phase 413 — Evidence Retention Exception Escalation and Governance Decision Assurance Audit

## Purpose

Provide a deterministic, read-only audit of the escalation and governance-decision layer for evidence-retention exceptions. This phase complements the exception lifecycle and portfolio exposure audits: it checks whether escalations have accountable owners, acknowledgement evidence, decision authority, traceable decisions, and timely governance handling.

The script does not change exception records, issue escalations, approve decisions, or establish legal sufficiency.

## Files

- `scripts/phase413-evidence-retention-exception-escalation-and-governance-decision-assurance-audit.mjs`
- This document.

## Input

JSON object with these optional arrays:

- `exceptions`: records with `id` and optional `status`. An exception with `status: "requires_escalation"` must have a linked escalation.
- `escalations`: records with `id`, `exceptionId`, `trigger`, `owner`, `decisionAuthority`, `raisedAt`, optional `acknowledgedAt`, `status`, optional `decisionId`, and optional `closureEvidenceRef`.
- `decisions`: records with `id`, `escalationId`, `authority`, `outcome`, `rationale`, `evidenceRef`, and `decidedAt`.
- `policy`: optional non-negative numeric `escalationSlaHours`, `acknowledgementSlaHours`, and `decisionSlaHours`.
- `auditClock`: optional ISO date-time used by the CLI as its deterministic evaluation clock.

All timestamps must be parseable date-time values. Identifiers are treated as opaque strings. Evidence references are metadata pointers only; the audit does not retrieve or authenticate evidence.

## Checks

1. Unique exception, escalation, and decision identifiers.
2. Escalation-to-exception and decision-to-escalation referential integrity.
3. Required escalation trigger, accountable owner, and decision authority metadata.
4. Valid raise, acknowledgement, and decision chronology.
5. Acknowledged status requires an acknowledgement timestamp; decided status requires a decision link.
6. Required-escalation exceptions must have at least one linked escalation.
7. Decision authority, outcome, rationale, and supporting evidence reference completeness.
8. Escalation acknowledgement overdue conditions and configured escalation/decision SLA breaches.
9. Closed escalation closure-evidence reference and decision backlink consistency.

## Output and status

The JSON report includes `schemaVersion`, `phase`, `audit`, `readOnly`, `mutated`, `evaluatedAt`, `status`, `issues`, and `summary`.

- `PASS`: no metadata issues found.
- `REVIEW`: one or more review-level gaps or SLA observations, with no blockers.
- `BLOCKED`: one or more blocker-level integrity or accountability failures.

Issue records include severity, stable code, input path, and explanation. Missing policy thresholds are not inferred and do not generate SLA conclusions.

## Usage

Run the self-test:

```sh
node scripts/phase413-evidence-retention-exception-escalation-and-governance-decision-assurance-audit.mjs --self-test
```

Audit an input file:

```sh
node scripts/phase413-evidence-retention-exception-escalation-and-governance-decision-assurance-audit.mjs --input audit-input.json
```

Write the report to a file:

```sh
node scripts/phase413-evidence-retention-exception-escalation-and-governance-decision-assurance-audit.mjs --input audit-input.json --output audit-report.json
```

The script exits non-zero on thrown input/IO errors. A report's status is data; consumers should explicitly enforce their own release or governance policy.

## Limitations

- Read-only metadata analysis; no network access, evidence retrieval, or record mutation.
- Does not decide whether an escalation was substantively necessary or whether a decision was correct.
- Does not authenticate approver identity, role assignments, timestamps, evidence content, or legal-hold requirements.
- SLA results depend entirely on caller-supplied policy values and the supplied audit clock.
- An evidence reference being present does not prove that evidence exists, is complete, or supports the recorded decision.
- Does not replace the lifecycle/expiry/renewal checks or the concentration/exposure calculations in adjacent phases.

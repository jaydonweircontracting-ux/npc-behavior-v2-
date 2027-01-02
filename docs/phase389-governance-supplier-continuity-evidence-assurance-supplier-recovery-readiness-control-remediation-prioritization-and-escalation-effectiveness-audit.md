# Phase 389 — Control Remediation Prioritization and Escalation Effectiveness

## Purpose

Evaluate whether control remediation is prioritized consistently against risk, assigned to accountable owners and decision-makers, completed within due dates, and escalated with timely acknowledgement. This deterministic audit is read-only and checks supplied register metadata; it does not independently validate risk ratings, evidence, or management decisions.

## Input

The JSON input contains a `remediations` array and optional `policy`.

### Remediation fields

| Field | Description |
|---|---|
| `id` | Stable unique remediation ID |
| `owner` | Person/role accountable for delivery |
| `decisionMaker` | Accountable prioritization or risk decision-maker |
| `status` | `open`, `in-progress`, `pending-escalation`, `pending-validation`, `closed`, or `risk-accepted` |
| `impact`, `urgency`, `exposure` | Numeric scores from 0 to 100 |
| `priority` | `critical`, `high`, `medium`, or `low` |
| `detectedAt` | Detection timestamp used to calculate escalation deadline |
| `dueAt` | Remediation due date |
| `escalation` | Optional escalation record with `sentAt`, `acknowledgedAt`, and `recipient` |
| `riskAcceptance` | For risk-accepted items: `approver`, `approvedAt`, `rationale`, and `expiresAt` |
| `closureEvidence` | Evidence reference required for closed remediation |

### Policy fields

- `weights`: impact, urgency, and exposure weights; defaults to 0.40, 0.35, and 0.25 and must sum to 1.
- `priorityThresholds`: score boundaries for critical, high, and medium; defaults to 80, 60, and 35.
- `escalationHours`: allowed elapsed hours by derived priority; defaults to critical 4, high 24, medium 72, low 168.

The weighted score is calculated from the three supplied scores. The derived priority is compared with the recorded priority. Escalation deadlines are measured from `detectedAt` using the derived priority.

## Checks

1. Stable ID uniqueness, accountable owner, and decision-maker.
2. Valid status and 0–100 risk dimensions.
3. Weight configuration and score-derived priority consistency.
4. Due-date validity and overdue unresolved remediation.
5. Escalation deadline, dispatch time, recipient, and acknowledgement.
6. Risk acceptance approver, rationale, approval date, and unexpired validity.
7. Closure evidence for closed remediation.

## Status and exit codes

- `PASS`: no metadata issues detected.
- `REVIEW`: prioritization or governance gaps require review.
- `BLOCKED`: overdue remediation, missed escalation, invalid policy, incomplete risk acceptance, or unsupported closure is detected.
- Exit code 0 = PASS, 1 = REVIEW, 2 = BLOCKED.

A PASS is not proof that risk was scored correctly or that an escalation was acted upon. The score is only as reliable as the supplied inputs and configured thresholds. Acknowledgement proves only that a timestamp and recipient were recorded, not that the recipient took effective action. Risk acceptance is a metadata completeness check, not an approval of the underlying risk.

## Usage

```sh
node scripts/phase389-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-control-remediation-prioritization-and-escalation-effectiveness-audit.mjs --input remediation-register.json
node scripts/phase389-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-control-remediation-prioritization-and-escalation-effectiveness-audit.mjs --input remediation-register.json --output phase389-report.json
node scripts/phase389-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-control-remediation-prioritization-and-escalation-effectiveness-audit.mjs --self-test
```

The script reads the input register and optionally writes a separate report. It does not modify source registers, application runtime, or game state.

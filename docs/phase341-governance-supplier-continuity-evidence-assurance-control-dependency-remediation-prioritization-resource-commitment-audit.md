# Phase 341 — Control Dependency, Remediation Prioritization, Resource Commitment, and Delivery Accountability Audit

## Purpose
Review whether supplier-continuity remediation actions have traceable prerequisites, defensible priorities, committed resources, accountable owners, and measurable delivery milestones.

## Input schema
JSON object:
- `actions`: array of action records.
- `resources`: array of resource records, each with a unique `resourceId`.

Action fields include `actionId`, `findingId`, `owner`, `priority` (critical/high/medium/low), `priorityRationale`, `targetDate`, `dependsOn` (action IDs), `resourceCommitments` (resourceId, positive hours, confirmationRef), `milestones` (milestoneId, owner, dueDate, status, evidenceRef), and `status`.

## Audit checks
1. Unique action/resource/milestone identifiers and valid register references.
2. Dependency existence, self-dependency, dependency cycles, and completion-state consistency.
3. Priority values and recorded rationale.
4. Accountable action owners and target dates, including overdue actions.
5. Resource commitments against the declared resource register, with positive hours and confirmation references.
6. Milestone ownership, due dates, overdue state, and evidence references for completed milestones.
7. Attempts to mark an action complete while prerequisites remain open.

## Results
- `PASS`: no issues detected in the supplied register.
- `REVIEW`: incomplete planning, prioritization, commitment, or delivery metadata needs review.
- `BLOCKED`: structural dependency failures, unknown resources, cycles, or contradictory completion states exist.

## Limitations
This is a deterministic, read-only register audit. It does not calculate enterprise-wide resource capacity, validate the truth of resource confirmations, determine the objectively correct priority, execute remediation, or prove delivery. A resource is treated as declared when its ID exists in the supplied resource register; capacity and allocation conflicts require a separate authoritative schedule.

## Usage

```bash
node scripts/phase341-governance-supplier-continuity-evidence-assurance-control-dependency-remediation-prioritization-resource-commitment-audit.mjs --input register.json
node scripts/phase341-governance-supplier-continuity-evidence-assurance-control-dependency-remediation-prioritization-resource-commitment-audit.mjs --input register.json --output phase341-report.json
node scripts/phase341-governance-supplier-continuity-evidence-assurance-control-dependency-remediation-prioritization-resource-commitment-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic date-based evaluation.

# Phase 370 — Supplier Continuity Plan Maintenance and Recovery Readiness

## Purpose
Audit supplier continuity-plan metadata, maintenance cadence, recovery objectives, dependencies, contact currency, recovery resources, alternate modes, and exercise evidence. The script is deterministic and read-only.

## Input
- \`suppliers[]\`: \`id\`.
- \`continuityPlans[]\`: \`id\`, \`supplierId\`, \`owner\`, \`approvedAt\`, \`approvedBy\`, \`lastReviewedAt\`, \`nextReviewDueAt\`, \`version\`, \`scope\`, \`activationCriteria\`, \`escalationContacts\`, \`communicationsPlanReference\`, \`recoveryResources\`, \`alternateSiteOrMode\`, numeric \`rtoMinutes\`, numeric \`rpoMinutes\`, optional \`rtoTargetMinutes\`, \`rpoTargetMinutes\`, \`status\`, \`planEvidenceReference\`, \`contactValidationRequired\`, \`contactsLastValidatedAt\`, \`contactValidationMaxAgeDays\`.
- \`recoveryDependencies[]\`: \`planId\`, \`dependencyName\`, \`dependencyOwner\`, \`recoverySequence\`, \`critical\`, \`fallbackReference\`.
- \`recoveryExercises[]\`: \`planId\`, \`performedAt\`, \`scenario\`, \`participants\`, \`outcome\`, \`status\`, \`evidenceReference\`, \`measuredRtoMinutes\`, \`requiredRtoMinutes\`, \`measuredRpoMinutes\`, \`requiredRpoMinutes\`, \`remediationReference\`.

Dates should be ISO-8601 strings; RTO/RPO values are minutes.

## Checks
1. Plan identity, supplier linkage, owner, approval, version, scope, and evidence reference.
2. Review cadence and overdue plan review.
3. Activation criteria, escalation contacts, communications, recovery resources, and alternate recovery mode.
4. Positive RTO, non-negative RPO, and comparison with supplied target objectives.
5. Contact validation freshness against an optional configured maximum age.
6. Recovery dependency ownership, sequencing, and fallback for critical dependencies.
7. Exercise scenario, participants, outcome, evidence, and measured recovery results.
8. Failed RTO/RPO objectives and remediation references.

## Usage
\`\`\`sh
node scripts/phase370-governance-supplier-continuity-evidence-assurance-supplier-continuity-plan-maintenance-and-recovery-readiness-audit.mjs --self-test
node scripts/phase370-governance-supplier-continuity-evidence-assurance-supplier-continuity-plan-maintenance-and-recovery-readiness-audit.mjs --input supplier-continuity-register.json --output supplier-continuity-audit.json
\`\`\`

## Status and exit codes
- \`PASS\`: no metadata issues.
- \`REVIEW\`: incomplete records require human assessment.
- \`BLOCKED\`: blockers include unresolved supplier/plan links, overdue reviews, invalid or exceeded recovery objectives, stale required contacts, missing critical dependency fallback, and failed exercise objectives.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not test supplier recovery environments, verify contact reachability, inspect plans or exercise evidence, establish contractual RTO/RPO obligations, or prove recovery capability. Objective comparisons use supplied numeric fields; units, scope, measurement methods, and approved targets must be independently validated. PASS is not proof of operational readiness.

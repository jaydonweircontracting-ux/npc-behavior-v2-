# Phase173 — Monitoring Incident Resolution and Recurrence-Prevention Audit

## Purpose
Independently audit the quality of monitoring-incident resolution, corrective-action linkage, independent retesting, and post-resolution recurrence evidence. This phase follows Phase172's monitoring incident/drift audit. It is read-only and does not close incidents, execute remediation, send notifications, or alter production/runtime state.

## Inputs
- A clean, hash-bound Phase172 monitoring incident/drift report.
- A unique incident register including severity, cause fingerprint, owner, status and escalation recipient.
- A corrective-action register linking actions to incidents, with owners, success criteria, status and evidence.
- Resolution evidence with exactly one independent review for each closed incident.
- Independent retest evidence for every corrective action attached to a closed incident.
- A bounded, hash-bound post-resolution recurrence observation window and any detected recurrence follow-up.
- Two distinct independent reviewer attestations and explicit read-only declarations.

## Required controls
1. Require the Phase172 report to have the exact expected clean status, zero findings, and matching SHA-256.
2. Require non-empty, unique incident and action identifiers, valid incident links, and exact register hash bindings.
3. Require exactly one independent, attested, evidence-backed resolution review per closed incident; reject orphan resolution records.
4. Require every HIGH or CRITICAL incident to have at least one linked corrective action.
5. Do not treat an incident as properly closed unless all linked actions are closed and independently retested against stated success criteria.
6. Keep open incidents and actions owned, escalated where needed, and time-bounded.
7. Validate the recurrence observation window and all post-resolution events. Recurrence must have an explicit, evidence-bound follow-up.
8. Require two distinct independent reviewers, a review no older than 30 days, and explicit no-mutation/no-remediation declarations.

## CLI
```bash
node scripts/phase173-monitoring-incident-resolution-audit.mjs \
  --incidentDriftReport artifacts/phase172/monitoring-incident-drift-report.json \
  --incidentRegister artifacts/phase173/monitoring-incident-register.json \
  --correctiveActionRegister artifacts/phase173/monitoring-corrective-action-register.json \
  --resolutionEvidence artifacts/phase173/monitoring-incident-resolution-evidence.json \
  --out artifacts/phase173/monitoring-incident-resolution-report.json

node scripts/phase173-monitoring-incident-resolution-audit.mjs --self-test
```

## Self-test negative coverage
Valid fixture plus negative cases for wrong Phase172 hash, missing resolution evidence, missing corrective action, incident owner acting as reviewer, action lacking independent retest, and mutation.

## Output and authority boundary
Clean output: `GOVERNANCE_MONITORING_INCIDENT_RESOLUTION_VERIFIED_READ_ONLY`. Any failed control returns `GOVERNANCE_MONITORING_INCIDENT_RESOLUTION_BLOCKED`. The report grants no authority to mutate registers, close incidents, execute remediation, notify parties, or write to production/runtime.

## Scope
Scripts and documentation only. No gameplay/runtime files or live governance records are changed.

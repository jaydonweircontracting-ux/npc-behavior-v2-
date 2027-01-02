# Phase210 — Governance Incident Postmortem and Lessons-Learned Audit

## Purpose
Verify that governance incidents have a complete chronological record, evidenced impact and root-cause analysis, verified response and recovery, accountable corrective lessons, and independent closure approval.

## Inputs
- Incident ledger: schema version 1, ledger ID, recent review timestamp, read-only attestation, unique incident IDs, severity, owner, status, opening time, ordered timeline, impact summary, root cause, contributing factors, detection-gap assessment, response plan reference/digest, recovery evidence digest, lessons, and closure reference/digest for closed incidents.
- Observed evidence: independently verified analysis, executed response, recovery verification, closure digest/approver/time, and overdue-action escalation evidence.

Every incident must document analysis and at least one actionable lesson with a named owner, due date, and measurable success criterion. Closed incidents require digest-matched recovery and closure evidence, with a closure approver distinct from the incident owner. Overdue lesson actions must be escalated with an owner and evidence. Duplicate events, incomplete timelines, missing evidence, omitted incidents/actions, and mutation are blocked.

## Run
```bash
node --check scripts/phase210-governance-incident-learning-audit.mjs
node scripts/phase210-governance-incident-learning-audit.mjs --self-test
node scripts/phase210-governance-incident-learning-audit.mjs --incidents <incidents.json> --observed <observed.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid closure, missing cause analysis, self-approval, unverified recovery, missing lessons, overdue actions, omissions, and mutation.

## Authority boundary
Success is `GOVERNANCE_INCIDENT_LEARNING_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_INCIDENT_LEARNING_BLOCKED`. The audit is read-only and does not alter incident records, corrective actions, production, or runtime state.

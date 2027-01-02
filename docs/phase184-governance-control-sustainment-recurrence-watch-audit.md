# Phase184 — Governance Control Sustainment and Recurrence Watch Audit

## Purpose
Assess whether preventive controls introduced after exception remediation remain active, owned, monitored at their required cadence, and supported by current evidence. Detect control drift and recurrence, requiring an explicit exception and escalation trail. This is a read-only assurance check, not a control operator.

## Inputs and checks
The audit requires a Phase183 report with status `GOVERNANCE_EXCEPTION_CLOSURE_RECURRENCE_VERIFIED_READ_ONLY` and no findings. The control register must bind the exact SHA-256 of that report, have a recent review timestamp, and attest to read-only operation.

The register identifies all required controls. Each control has a unique ID, accountable owner, scope, originating exception, hash-bound baseline, monitoring window, cadence, last-check timestamp, and explicit health state. ACTIVE controls require a recent observation within twice their cadence. DEGRADED and FAILED controls require an open, owner-assigned escalation. RETIRED controls require approval evidence and either a replacement control or documented risk acceptance.

Observations must be ordered, unique, current, and hash-bound. DRIFT and RECURRENCE observations require a linked exception and escalation owner/level/timestamp. The audit blocks missing coverage, stale samples, un-escalated drift, and any attestation that control state, decisions, or production/runtime state was changed.

## Run
```bash
node --check scripts/phase184-governance-control-sustainment-recurrence-watch-audit.mjs
node scripts/phase184-governance-control-sustainment-recurrence-watch-audit.mjs --self-test
node scripts/phase184-governance-control-sustainment-recurrence-watch-audit.mjs --phase183Report <phase183-report.json> --controlRegister <controls.json> --out <report.json>
```

All paths must be repository-contained. The audit recomputes the SHA-256 of the Phase183 report and compares it with the register binding. Self-tests cover a valid register, wrong source hash, missing observations, un-escalated drift, stale observations, and attempted control mutation.

## Authority boundary
Successful output is `GOVERNANCE_CONTROL_SUSTAINMENT_RECURRENCE_WATCH_VERIFIED_READ_ONLY`; otherwise output is `GOVERNANCE_CONTROL_SUSTAINMENT_RECURRENCE_WATCH_BLOCKED`. Verification does not operate, alter, or approve controls. No remediation, decision change, notification, production write, or runtime mutation is performed.

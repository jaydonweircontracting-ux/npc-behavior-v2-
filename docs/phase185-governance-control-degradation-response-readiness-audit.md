# Phase185 — Governance Control Degradation Response Readiness Audit

## Purpose
Audit the evidence and readiness of responses to control drift, recurrence, degradation, or failure identified by Phase184. Confirm incidents are linked to controls, response ownership is authorized, containment timelines are coherent, restoration is independently verified, and overdue work is escalated. This phase inspects records only; it does not perform response actions.

## Inputs
Requires a Phase184 report with exact status `GOVERNANCE_CONTROL_SUSTAINMENT_RECURRENCE_WATCH_VERIFIED_READ_ONLY` and no findings. The response register must bind the SHA-256 of the actual Phase184 report file and include a current review timestamp and read-only attestation.

Each incident identifies its control, severity, detection time, expected action scope, and hash-bound evidence. Each response links to an incident and records an authorized responder, authority evidence, exact action scope, acknowledgement and containment timestamps, and containment proof. Restored responses require restoration evidence and an independent verifier distinct from the response owner. Accepted-risk responses require time-limited, evidence-backed risk authority. Overdue responses must carry escalation owner, level, and timestamp.

## Run
```bash
node --check scripts/phase185-governance-control-degradation-response-readiness-audit.mjs
node scripts/phase185-governance-control-degradation-response-readiness-audit.mjs --self-test
node scripts/phase185-governance-control-degradation-response-readiness-audit.mjs --phase184Report <phase184-report.json> --responseRegister <responses.json> --out <report.json>
```

All paths must remain inside the repository. The program recomputes the Phase184 report SHA-256 and requires an exact register binding. Incident classification checks `severity` and `type` independently; a populated non-drift severity cannot mask a `DRIFT`, `RECURRENCE`, `DEGRADED`, or `FAILED` type. Self-tests cover valid responses, wrong source hash, missing response, unauthorized responder, invalid containment timeline, overdue un-escalated work, attempted response execution, and drift detection with severity-only, type-only, and both fields populated.

## Authority boundary
Successful output is `GOVERNANCE_CONTROL_DEGRADATION_RESPONSE_READINESS_VERIFIED_READ_ONLY`; otherwise output is `GOVERNANCE_CONTROL_DEGRADATION_RESPONSE_READINESS_BLOCKED`. No response, control change, remediation, decision mutation, notification, production write, or runtime mutation is performed.

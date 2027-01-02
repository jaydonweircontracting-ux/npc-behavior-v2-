# Phase182 — Governance Decision Outcome Monitoring and Exception Escalation Audit

## Purpose
Independently inspect the observed outcomes of an already implemented governance decision and verify that partial, failed, delayed, or inconsistent results are recorded and escalated. This is a read-only audit; it does not execute, retry, reverse, alter, or approve a decision.

## Inputs and evidence
The audit consumes:
- The execution record carries the SHA-256 of the actual Phase181 report file; the audit recomputes that digest and requires an exact match. A Phase181 report with status `GOVERNANCE_DECISION_IMPLEMENTATION_VERIFIED_READ_ONLY`, no findings, and a report SHA-256.
- The approved decision record (`decisionId`, `status: APPROVED`, and outcome).
- The implementation execution record, bound to the exact decision ID and Phase181 report digest, with its own record digest and result status.
- An outcome register with a unique register ID, recent review timestamp, read-only attestation, ordered observations, and exception records.

Every observation is bound to the same decision and execution, has a unique ID, one of `SUCCESS`, `PARTIAL`, `FAILED`, or `DELAYED`, a non-future timestamp, and hash-bound evidence. The latest observation must agree with the execution record's result status.

Every PARTIAL, FAILED, or DELAYED observation must identify an exception. Exceptions require severity, accountable owner, due date, escalation level and owner, and evidence digest/reference. Open overdue exceptions are blocked unless the escalation evidence is present; CRITICAL and HIGH open exceptions must be escalated. A REMEDIATED or CLOSED exception requires hash-bound remediation proof and an independent verifier distinct from owner, executor, and preparer.

## Run
```bash
node --check scripts/phase182-governance-decision-outcome-monitoring-escalation-audit.mjs
node scripts/phase182-governance-decision-outcome-monitoring-escalation-audit.mjs --self-test
node scripts/phase182-governance-decision-outcome-monitoring-escalation-audit.mjs --phase181Report <phase181-report.json> --decisionRecord <decision.json> --executionRecord <execution.json> --outcomeRegister <outcomes.json> --out <report.json>
```

All four input paths and the output path must remain inside the repository. The program computes source SHA-256 digests for the Phase181 report and execution record. The self-test covers a valid outcome and negative cases for a wrong source hash, missing outcome, failed outcome without escalation evidence, overdue exception, owner/verifier overlap, and attempted decision mutation.

## Authority boundary
A successful report is `GOVERNANCE_DECISION_OUTCOME_MONITORING_VERIFIED_READ_ONLY`; otherwise the report is `GOVERNANCE_DECISION_OUTCOME_MONITORING_BLOCKED`. Verification means only that the supplied records satisfy this audit's checks. No decision mutation, execution, notification, production write, or runtime mutation is performed or permitted.

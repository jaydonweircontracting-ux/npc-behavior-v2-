# Phase183 — Governance Exception Closure and Recurrence Prevention Audit

## Purpose
Independently verify that exception closure is supported by root-cause evidence, completed remediation proof, preventive controls, a defined monitoring window, and independent closure review. Detect recurrence and ensure it reopens or escalates rather than being silently treated as resolved. Read-only; this phase does not close exceptions or execute remediation.

## Inputs
Requires a verified Phase182 report with no findings and its source digest, plus a current read-only exception register carrying the exact Phase182 report SHA-256 in `phase182ReportSha256`. Each exception is linked to its originating observation, decision, and execution; identifies an accountable owner; and includes hash-bound root-cause and remediation evidence. It must identify a preventive control and monitoring interval.

Closed or remediated exceptions require closure evidence and a verifier distinct from owner, executor, and preparer. Recurrence status must be explicit and evidence-bound. Detected recurrence must be marked reopened and assigned a recurrence owner and escalation level. Incomplete monitoring cannot be represented as closed.

## Run
```bash
node --check scripts/phase183-governance-exception-closure-recurrence-audit.mjs
node scripts/phase183-governance-exception-closure-recurrence-audit.mjs --self-test
node scripts/phase183-governance-exception-closure-recurrence-audit.mjs --phase182Report <phase182-report.json> --exceptionRegister <exceptions.json> --out <report.json>
```

All paths must be repository-contained. The source Phase182 report is SHA-256 hashed by the audit. Self-tests cover source-hash mismatch, owner/verifier overlap, an unreopened recurrence, and attempted remediation execution.

## Authority boundary
Successful output is `GOVERNANCE_EXCEPTION_CLOSURE_RECURRENCE_VERIFIED_READ_ONLY`; otherwise it is `GOVERNANCE_EXCEPTION_CLOSURE_RECURRENCE_BLOCKED`. A successful audit is not closure approval. No decision change, closure grant, remediation execution, notification, production write, or runtime mutation occurs.

# Phase149 — Retention Remediation Plan Authorization Audit

## Purpose
Verify that every escalated Phase148 retention exception has a complete, evidence-backed, time-bounded remediation plan and a separate authorized approver. This phase authorizes plans only; it does not execute remediation, resolve exceptions, or clear the monitoring hold.

## Inputs
- Clean Phase148 audit report and exact SHA-256.
- Matching exception-register, monitoring, closure, and chain identifiers.
- Exact one-to-one plan coverage for all escalated exceptions.
- Each plan has explicit scope, ordered steps, accountable owner, source and plan evidence hashes, and a target completion time within 30 days.
- No plan may require production writes, runtime mutation, or archive deletion.
- Each plan has independent RETENTION_REMEDIATION_AUTHORITY approval, separate from the plan owner and escalation authority, with a verifiable approval evidence hash.
- A fresh independent reviewer who is not a plan owner, escalation authority, or authorizer.
- Explicit false remediation-executed, exception-resolved, hold-cleared, release, renewal, mutation, and execution flags.

## Run
```bash
node --check scripts/phase149-retention-remediation-plan-authorization-audit.mjs
node scripts/phase149-retention-remediation-plan-authorization-audit.mjs --self-test
node scripts/phase149-retention-remediation-plan-authorization-audit.mjs --phase148Report artifacts/phase148/retention-exception-audit-report.json --authorizationPlan artifacts/phase149/remediation-authorization-plan.json --out artifacts/phase149/remediation-plan-authorization-report.json
```

## Boundary
A passing result confirms only the submitted plan authorization. It does not perform remediation, resolve exceptions, clear the retention monitoring hold, release or renew retention, mutate evidence or archives, execute workloads, write production state, or modify game/runtime files.

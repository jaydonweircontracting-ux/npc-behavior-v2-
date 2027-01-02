# Phase158 — Emergency Evidence-Access Exception and Break-Glass Audit

## Purpose
Verify emergency evidence-access exceptions are individually authorized, narrowly scoped, time-bounded, closed, logged, and independently reviewed after the event. This audit does not activate or revoke access.

## Inputs
- Clean Phase157 recertification report, bound by exact SHA-256.
- Complete exception inventory with unique IDs.
- Requester and distinct authorizer, resource, narrow scopes, reason, incident reference/hash, start/expiry/closure timestamps, and closed/expired status.
- Approval and access-log references/hashes.
- Independent post-event review with scope, duration, and data-handling checks.
- Independent register reviewers and a recent review timestamp.
- Explicit no-access-change/no-revocation/no-notification/no-execution flags.

## Run
```bash
node --check scripts/phase158-emergency-access-exception-audit.mjs
node scripts/phase158-emergency-access-exception-audit.mjs --self-test
node scripts/phase158-emergency-access-exception-audit.mjs --recertificationReport artifacts/phase157/evidence-access-recertification-report.json --exceptionRegister artifacts/phase158/emergency-access-exceptions.json --out artifacts/phase158/emergency-access-exception-report.json
```

## Boundary
A clean result verifies historical exception and closure evidence only. It does not initiate emergency access, revoke permissions, change scopes, modify access-control systems, mutate records or archives, send notifications, execute workloads, or change production/runtime state.

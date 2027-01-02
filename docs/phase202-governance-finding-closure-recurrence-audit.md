# Phase202 — Governance Finding Closure and Recurrence Prevention Audit

## Purpose
Track governance findings across audit cycles and prevent closure from concealing reopened or recurring failures. Closed findings must have independently verified closure evidence, a completed recurrence-monitoring period with zero recurrence, and independently validated prevention controls.

## Input contract
Schema version 1 requires a unique ledger ID, fresh review, read-only attestation, unique finding IDs, and no omitted findings. Each finding carries a chronological, uniquely identified history and a supported status.

A previously closed finding reopened as OPEN is blocked unless the history explicitly records reopening. Recurrence events require an explicit recurrence declaration. Closure requires a matching SHA-256 evidence digest and a verifier distinct from the finding owner. Monitoring must cover at least the declared positive number of days, end no later than the audit time, and provide evidence of completion with zero recurrence. Prevention requires a control ID, method, matching evidence digest, and independent verifier.

## Run
```bash
node --check scripts/phase202-governance-finding-closure-recurrence-audit.mjs
node scripts/phase202-governance-finding-closure-recurrence-audit.mjs --self-test
node scripts/phase202-governance-finding-closure-recurrence-audit.mjs --ledger <findings.json> --observed <evidence.json> --out <report.json>
```

All input/output paths must remain inside the repository. Self-tests cover valid closure, recurrence/reopening, owner self-verification, recurrence during monitoring, failed prevention validation, digest mismatch, and mutation.

## Authority boundary
Success is `GOVERNANCE_FINDING_RECURRENCE_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_FINDING_RECURRENCE_BLOCKED`. The audit records no changes and does not close findings, execute prevention controls, or mutate production/runtime state.

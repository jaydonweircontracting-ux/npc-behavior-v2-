# Phase97 — Retention Policy Compliance and Exception Resolution

## Purpose

Verify that Phase96 review readiness is backed by a complete, current exception-resolution ledger and independent authorization. The audit detects overdue exceptions, missing or duplicate outcomes, broken evidence bindings and unauthorized resolutions.

## Required inputs

- Phase96 report with `RETENTION_EXCEPTION_REVIEW_READY`, zero findings and no approval or mutation authority.
- Original exception register and resolution ledger, each bound by exact SHA-256 and the same archive ID.
- Every exception must remain within its review deadline and explicitly prohibit deletion and replacement.
- Exactly one resolution per exception: `RETAIN_UNCHANGED`, `EXTEND_RETENTION` or `CLOSE_NO_DELETION`.
- Each resolution requires rationale, evidence reference and SHA-256, resolver and timestamp; deletion/replacement authorization must remain false.
- Complete ledger with zero unexplained or duplicate records.
- Current `AUTHORIZE_RETENTION_RESOLUTION` authorization, independently approved by someone other than the register owner and bound to all input hashes.

## Run

```bash
node --check scripts/phase97-retention-compliance-audit.mjs
node scripts/phase97-retention-compliance-audit.mjs --self-test
node scripts/phase97-retention-compliance-audit.mjs \
  --phase96 artifacts/phase96/exception-review.json \
  --exceptions archive/retention-exceptions.json \
  --resolutions archive/retention-resolutions.json \
  --authorization artifacts/phase97/resolution-authorization.json \
  --out artifacts/phase97/compliance-report.json
```

Accepted status: `RETENTION_COMPLIANCE_CONFIRMED`. Otherwise: `RETENTION_COMPLIANCE_REJECTED`.

## Authority boundary

The tool evaluates supplied evidence only. It does not approve exceptions, delete or replace artifacts, alter archive contents, enforce retention, send alerts, sign off, deploy or mutate runtime.

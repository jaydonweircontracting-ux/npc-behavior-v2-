# Phase263 — Governance Audit Quality and Independence Assurance

## Purpose
Read-only validation of audit scope, auditor identity, control-owner separation, chronology, methodology versioning, and independent review records.

## Input register
UTF-8 JSON containing:
- `audits`: records with `id`, `startedAt`, `completedAt`, `leadAuditor`, `controlOwner`, `scope`, `methodologyVersion`, `findingIds`, and optional `status`.
- `independenceReviews`: records with `id`, `auditId`, `reviewer`, boolean `independent`, `conclusion`, and `reviewedAt`.

Dates must parse through JavaScript Date. The independence reviewer must differ from both the lead auditor and the control owner. Each review must reference an existing audit.

## Run
```sh
node scripts/phase263-governance-audit-quality-independence.mjs --self-test
node scripts/phase263-governance-audit-quality-independence.mjs --input docs/fixtures/audit-register.json
node scripts/phase263-governance-audit-quality-independence.mjs --input docs/fixtures/audit-register.json --output docs/fixtures/audit-quality-report.json
```

Paths are restricted to the repository root. If `--output` is omitted, report JSON is printed to stdout.

## Checks
- required arrays and unique audit/review identifiers;
- valid audit chronology;
- lead auditor and control-owner separation;
- scope, methodology version, and finding-list presence;
- independent reviewer separation and explicit independence assertion;
- review conclusion, date, and audit linkage;
- audits without a corresponding independence review.

## Status and exit codes
`PASS` indicates no blocker-level issue; warnings may remain. `BLOCKED` indicates at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
The evaluator checks declared records and relationships only. It cannot establish an auditor's actual impartiality, validate methodology quality, or prove that an audit was competently performed. It is read-only and performs no network, deployment, or source-register mutation.

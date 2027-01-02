# Phase 412 — Evidence Retention Exception Portfolio Concentration and Cumulative Exposure

## Purpose
A deterministic, read-only portfolio audit of retention exceptions. It summarizes concentration by record class, owner, status and retention record; calculates cumulative exception exposure duration; and evaluates configured concentration and duration limits. It does not infer legal risk or establish that a concentration is unacceptable without an explicitly supplied threshold.

## Input
A UTF-8 JSON object may contain:
- `records`: retention records with `id` and optional `recordClass` or `classification`.
- `exceptions`: `id`, `recordId`, `owner`, `status`, optional `recordClass`, `requestedAt`, `approvedAt`, `closedAt`, `rejectedAt`, and non-negative numeric `exposureUnits` (defaults to 1).
- `thresholds`: optional `maxRecordClassShare` and `maxOwnerShare` (fractions from 0 to 1), `maxExposureDays`, and positive integer `maxExceptionsPerRecord`.

Dates should be ISO-8601. Non-terminal exposure duration ends at the earlier of expiry and the evaluation date when expiry is supplied; otherwise it runs to the evaluation date. Closed/rejected duration ends at its terminal date. The calculation uses approved date, falling back to requested date.

## Checks and outputs
1. Missing/duplicate IDs and retention-record linkage.
2. Invalid/future exposure start dates, invalid terminal dates and negative intervals.
3. Exposure-unit validation and cumulative exposure-days.
4. Portfolio concentration by record class, owner, status and record.
5. Concurrent non-terminal exceptions on one retention record.
6. Configured concentration, duration and concurrent-exception thresholds.
7. Deterministic group ordering and summary counts.

The report includes `concentration` group arrays and portfolio totals in `summary`, alongside issue details and read-only/mutation metadata.

## Status and exit codes
- PASS: no metadata or configured-threshold issues.
- REVIEW: review-level issues exist.
- BLOCKED: blocker-level issues exist (reserved for structural identity failures).
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase412-evidence-retention-exception-portfolio-concentration-and-cumulative-exposure-audit.mjs --input register.json
node scripts/phase412-evidence-retention-exception-portfolio-concentration-and-cumulative-exposure-audit.mjs --input register.json --output report.json
node scripts/phase412-evidence-retention-exception-portfolio-concentration-and-cumulative-exposure-audit.mjs --self-test
```

## Limitations
Exposure units are caller-supplied weights and are not monetary, legal or calibrated risk values. Duration is elapsed calendar time, not proof of actual access, use or retention. Group concentration is descriptive unless an explicit threshold is supplied; no statistical inference or exposure-normalized rate is claimed. Missing terminal dates suppress duration calculation for that terminal record and generate a review. The audit does not change exceptions, approve renewals, authorize deletion, or establish legal compliance.

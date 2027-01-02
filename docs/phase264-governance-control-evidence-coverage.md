# Phase264 — Governance Control Evidence Coverage and Freshness Audit

## Purpose
Read-only validation that each declared control has linked evidence and that evidence records have usable provenance references, SHA-256 identifiers, and current validity windows.

## Input
UTF-8 JSON with:
- `asOf`: the fixed ISO-compatible timestamp used for deterministic freshness checks.
- `controls`: records with `id`, `owner`, `objective`, and `reviewDueAt`.
- `evidence`: records with `id`, `controlId`, `source`, `artifactRef`, `sha256`, `collectedAt`, and `validUntil`.

Every evidence record must reference a declared control. Each control must have at least one evidence record. Evidence validity must start no later than its expiry and must include the supplied `asOf` instant.

## Run
```sh
node scripts/phase264-governance-control-evidence-coverage.mjs --self-test
node scripts/phase264-governance-control-evidence-coverage.mjs --input docs/fixtures/control-evidence-register.json
```

The input path is restricted to the repository root. The evaluator writes its JSON report to stdout and does not modify the input register.

## Checks
- required arrays and valid fixed assessment timestamp;
- unique control and evidence identifiers;
- evidence-to-control referential integrity and control coverage;
- owner, objective, source and artifact-reference presence;
- SHA-256 digest shape;
- evidence collection chronology and expiry/freshness;
- overdue control-review dates.

## Status and exit codes
`PASS` means no blocker-level issue; warnings may remain. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
The evaluator validates declared register structure, references, digest format, and date windows only. It does not open or hash the referenced artifacts, establish that evidence is authentic, or prove that a control operated effectively. The supplied `asOf` timestamp is used rather than the machine clock to keep results reproducible. No network, deployment, control execution, or source-register mutation occurs.

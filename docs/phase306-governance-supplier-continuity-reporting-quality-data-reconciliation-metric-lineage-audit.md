# Phase306 — Supplier Continuity Reporting Quality, Data Reconciliation and Metric Lineage Audit

## Purpose
Assess whether supplier continuity reporting can be traced to identified source records, defined metric calculations, reconciliations, and documented data-quality exception handling. The tool is read-only and does not certify the accuracy of source systems.

## Input register
UTF-8 JSON with optional arrays:
- `sourceRecords`: `id`, `system`, `recordLocator`, `extractedAt`, `owner`, `integrityReference`.
- `reportedMetrics`: `id`, `definitionVersion`, `calculationMethod`, `sourceRecordIds` (array), `reportedValue`, `reportingPeriodStart`, `reportingPeriodEnd`, `preparedBy`, `preparedAt`, `reviewedBy`, `reviewedAt`.
- `reconciliations`: `metricId`, `sourceRecordId`, numeric `sourceValue`, numeric `reportedValue`, non-negative numeric `tolerance`, `result`, `resolutionRef`, `performedBy`, `performedAt`.
- `dataQualityExceptions`: `id`, `description`, `severity`, `owner`, `dueAt`, `status`, `containment`, `closureEvidence`.

Dates should be parseable ISO-8601 strings. Source and metric references are checked against identifiers in the same supplied register. Reconciliation results are retained as recorded; a mismatch requires a resolution or exception reference.

## Checks
- Source identity, system, locator, extraction time, ownership, and provenance/integrity reference.
- Metric identity, definition version, calculation method, source lineage, reported value, reporting period, preparer, and reviewer traceability.
- Reconciliation links, numeric values, tolerance, result, mismatch resolution, performer, and timestamp.
- Data-quality exception identity, description, severity, owner, deadline, containment for open items, and closure evidence.

## Run
```sh
node scripts/phase306-governance-supplier-continuity-reporting-quality-data-reconciliation-metric-lineage-audit.mjs --input register.json
node scripts/phase306-governance-supplier-continuity-reporting-quality-data-reconciliation-metric-lineage-audit.mjs --input register.json --output report.json
node scripts/phase306-governance-supplier-continuity-reporting-quality-data-reconciliation-metric-lineage-audit.mjs --self-test
```

## Output and exit codes
JSON contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues`, and summary counts. `BLOCKED` means high-severity findings exist; `REVIEW` means medium/low findings exist without high-severity findings; `PASS` means no findings. Exit codes: 0 PASS, 1 REVIEW/BLOCKED, 2 invalid invocation.

## Assurance boundary
The audit evaluates only the supplied snapshot. It does not retrieve external data, recalculate proprietary source-system values, prove source authenticity, determine contractual compliance, or modify source records. A reviewer must validate the source extracts, calculation logic, tolerances, and resolution evidence.

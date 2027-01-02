# Phase254 — Governance Risk, Control Effectiveness and Evidence Assurance Audit

## Purpose
Read-only structural audit of risk registers, linked controls, control tests and evidence records.

## Version 1 input
Root object requires `schemaVersion: 1` and:
- `risks[]`: unique `id`, `statement`, `owner`, `status`, `inherentScore`, `residualScore`; accepted risks additionally require `acceptanceAuthority`, `acceptanceRationale`, UTC `acceptedAt`; closed risks require `closureEvidence`.
- `controls[]`: unique `id`, `riskId`, `description`, `owner`, `frequency`, `status`; operating controls require `operatingEvidence`.
- `tests[]`: unique `id`, `controlId`, UTC `testedAt`, `tester`, `method`, `result`; non-passing tests may include `findingReference`.
- `evidence[]`: unique `id`, `subjectType` (`risk`, `control`, `test`), `subjectId`, `reference`, 64-character hexadecimal SHA-256 `digest`, UTC `capturedAt`, and `custodian`.

Risk status: `open`, `mitigating`, `accepted`, `closed`. Control status: `designed`, `implemented`, `operating`, `failed`, `retired`. Test result: `pass`, `fail`, `inconclusive`.

## Checks
- Unique identifiers and valid risk/control/test/evidence references.
- Risk ownership, status, score bounds and acceptance/closure traceability.
- Control ownership, design fields, operating evidence and status.
- Test chronology, method, tester and result.
- Evidence subject resolution, digest format, capture timestamp and custodian.
- Operating controls must have test records; failed controls cannot be marked operating.
- Risk/control inconsistencies are surfaced as blockers or warnings.

## CLI
```sh
node scripts/phase254-governance-risk-control-assurance-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase254-governance-risk-control-assurance-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
The utility checks supplied JSON only. It does not calculate risk scientifically, execute controls, authenticate evidence digests against source systems, or prove control operation in production. PASS indicates structural consistency only.

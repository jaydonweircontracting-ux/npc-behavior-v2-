# Phase 333 — Subcontractor and Fourth-Party Dependency Mapping, Concentration Risk, and Downstream Assurance Audit

## Purpose

Provide a deterministic, read-only audit of supplier dependency records below the primary supplier tier. The audit checks chain traceability, critical service mapping, concentration exposure, contractual flow-down evidence, downstream assurance freshness, accountable ownership, and remediation linkage.

## Files

- Script: `scripts/phase333-governance-supplier-continuity-evidence-assurance-subcontractor-fourth-party-dependency-mapping-concentration-risk-downstream-assurance-audit.mjs`
- This document: `docs/phase333-governance-supplier-continuity-evidence-assurance-subcontractor-fourth-party-dependency-mapping-concentration-risk-downstream-assurance-audit.md`

## Input

JSON object:

- `dependencies`: array of downstream dependency records.
- `policy.concentrationThresholdPct`: optional percentage threshold; defaults to 25.
- `policy.assuranceMaxAgeDays`: optional maximum assurance age; defaults to 365.

Each dependency may contain:

| Field | Meaning |
|---|---|
| `dependencyId` | Unique downstream dependency identifier |
| `supplierId` | Primary supplier identifier associated with the dependency |
| `parentDependencyId` | Parent supplier/dependency record in the chain |
| `tier` | Numeric tier; tier 2 or deeper is expected |
| `criticalServices` | Array of affected services or business functions |
| `concentrationGroup` | Shared region, provider, platform, or other concentration grouping |
| `concentrationSharePct` | Recorded share of relevant service/capacity |
| `singleSourceCritical` | Whether the dependency is a single source for a critical service |
| `flowDownRequired` | Explicit true/false determination |
| `flowDownEvidenceId` | Contract clause, schedule, or evidence reference |
| `assuranceStatus` | Current downstream assurance disposition |
| `assuranceReviewedAt` | ISO-compatible assurance review date |
| `owner` | Accountable internal owner |
| `exposureStatus` | Set to `unresolved` when an exposure remains open |
| `remediationId` | Linked remediation record for unresolved exposure |

The parent dependency must be represented in the same input register for this audit to resolve the chain. A missing parent is treated as a blocker; a missing parent link is a review item.

## Checks

1. Register shape, record validity, identifier presence, and uniqueness.
2. Supplier association, tier classification, and parent-chain resolution.
3. Mapping to critical services/functions.
4. Concentration share validity and configurable threshold flags.
5. Concentration grouping to expose common-cause dependencies.
6. Explicit flow-down decisions and supporting contract/evidence references.
7. Assurance status, review date validity, and evidence age.
8. Accountable ownership and remediation linkage for unresolved exposure.
9. Single-source critical service warning where the register explicitly identifies a single source.

## Output and status

The report includes `schemaVersion`, `phase`, `readOnly`, `mutated`, evaluation timestamp, status, issue list, and summary counts.

- `PASS`: no issues detected in the supplied records.
- `REVIEW`: one or more incomplete, stale, or risk-indicating records require human assessment.
- `BLOCKED`: at least one structural or evidence-control blocker exists.

This is a register-quality and evidence-completeness audit. It does not prove that supplier declarations are true, discover undisclosed fourth parties, calculate enterprise-wide concentration without complete inputs, or replace contractual/legal review.

## Usage

```bash
node scripts/phase333-governance-supplier-continuity-evidence-assurance-subcontractor-fourth-party-dependency-mapping-concentration-risk-downstream-assurance-audit.mjs --input supplier-dependencies.json
node scripts/phase333-governance-supplier-continuity-evidence-assurance-subcontractor-fourth-party-dependency-mapping-concentration-risk-downstream-assurance-audit.mjs --input supplier-dependencies.json --output phase333-report.json
node scripts/phase333-governance-supplier-continuity-evidence-assurance-subcontractor-fourth-party-dependency-mapping-concentration-risk-downstream-assurance-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED assessment, and `2` for usage/input invocation errors. The evaluator itself is exported as `evaluate(input, nowValue)` for deterministic integration tests.

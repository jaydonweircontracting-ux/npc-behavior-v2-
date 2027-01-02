# Phase194 — Governance Cross-Phase Integrity Audit

## Purpose
Check that adjacent governance phases form a coherent, evidence-bound chain. Verify each report's exact digest, expected status, zero findings, declared count, read-only authority, and predecessor binding. This audit does not change governance or runtime state.

## Inputs and contract
The integrity register is schema version 1, recently reviewed, and explicitly read-only. Its `reports` manifest contains at least two unique, contiguous phase entries ordered numerically. Each entry supplies:
- `phase`, repository-relative `reportRef`, and exact `reportSha256`;
- `expectedStatus`, `countField`, and `expectedCount`;
- for every entry after the first, `predecessorPhase` and `predecessorReportSha256` matching the immediately preceding entry.

The audit loads every report from within the repository, recomputes SHA-256, and checks the expected status, empty findings array, count field, and authority flags (`auditOnly`, `runtimeMutationAllowed`, `productionWritten`, `notificationsSent`). The register must attest that cross-phase mutation, runtime mutation, production writes, notifications, and record changes did not occur.

## Run
```sh
node --check scripts/phase194-governance-cross-phase-integrity-audit.mjs
node scripts/phase194-governance-cross-phase-integrity-audit.mjs --self-test
node scripts/phase194-governance-cross-phase-integrity-audit.mjs --integrityRegister <integrity-register.json> --out <report.json>
```

All report, register, and output paths must remain repository-contained. The report includes per-phase failures and an overall read-only status. The manifest's count field must exist on each report and exactly equal its expected count.

## Authority boundary
Successful output is `GOVERNANCE_CROSS_PHASE_INTEGRITY_VERIFIED_READ_ONLY`; otherwise output is `GOVERNANCE_CROSS_PHASE_INTEGRITY_BLOCKED`. This audit does not execute actions, mutate records, change controls, send notifications, write production state, or alter runtime state.

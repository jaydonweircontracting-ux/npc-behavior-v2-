# Phase244 — Governance Remediation Dependency, Blocker and Critical-Path Readiness Audit

## Purpose
Read-only audit of task dependency integrity, prerequisite ordering, dependency cycles, due-date sequencing, and policy-designated critical task readiness.

## Input registers
Each JSON register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.

- Tasks: `id`, `status` (open/in_progress/blocked/completed/cancelled), `dueAt`, `estimatedHours`.
- Dependencies: `id`, `predecessorId`, `successorId`, `type` (blocks/requires/informs). Informational edges are excluded from prerequisite graph checks.
- Policy rules: optional `criticalTaskIds`.

Checks include missing endpoints, self-links, duplicate edges, cycles, successor activity before prerequisite completion, due-date order conflicts, unknown critical tasks, and overdue critical tasks.

## Run
```sh
node scripts/phase244-governance-remediation-dependency-audit.mjs --self-test
node scripts/phase244-governance-remediation-dependency-audit.mjs --tasks governance/phase244-tasks.json --dependencies governance/phase244-dependencies.json --policy governance/phase244-policy.json --now 2027-01-01T12:00:00Z --out reports/phase244-audit.json
```

Exit codes: 0 no blockers, 2 blocked audit, 1 input or execution error. Paths are restricted to the repository.

## Assurance boundary
The audit evaluates supplied task and dependency records only. It does not calculate a resource-loaded project schedule, change task states, assign owners, or execute remediation. Validate register provenance and separately run syntax checks, self-tests, independent review, and deployment.

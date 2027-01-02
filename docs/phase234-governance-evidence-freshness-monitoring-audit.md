# Phase234 — Governance Evidence Freshness and Continuous Monitoring Audit

## Purpose
Read-only evaluation of whether active controls have current, independently observed, verified evidence and whether scheduled monitoring reviews remain within their required cadence.

## Registers
Each JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Controls**: unique control ID, ACTIVE/RETIRED status, owner, required evidence IDs, optional per-control maximum evidence age, monitoring cadence in days, and last review timestamp.
- **Evidence**: unique evidence ID, linked control, source reference and SHA-1/SHA-256 digest, observation timestamp, observer, and VERIFIED status.
- **Policy**: optional positive integer `defaultMaxAgeDays` (defaults to 30).

## Blocking conditions
Missing or duplicate identifiers, active controls without evidence requirements, missing required evidence, evidence linked to the wrong control, malformed or future-dated observations, stale or unverified evidence, owner self-attestation, invalid monitoring cadence, overdue or future-dated reviews, and orphan evidence are blockers. Retired controls must not retain active evidence requirements.

## CLI
```sh
node --check scripts/phase234-governance-evidence-freshness-monitoring-audit.mjs
node scripts/phase234-governance-evidence-freshness-monitoring-audit.mjs --self-test
node scripts/phase234-governance-evidence-freshness-monitoring-audit.mjs --check --controls data/controls.json --evidence data/evidence.json --policy data/policy.json --now 2027-01-03T00:00:00Z --out reports/phase234.json
```

Input and output paths are confined to the repository. No governance register, control, approval, or production state is mutated. An optional report file is an explicit local CLI output.

## Verification boundary
The audit verifies supplied metadata and attestation status; it cannot prove that evidence is authentic or that a control operated continuously between observations. Syntax, self-tests, evidence-owner validation, and independent review remain separate gates.

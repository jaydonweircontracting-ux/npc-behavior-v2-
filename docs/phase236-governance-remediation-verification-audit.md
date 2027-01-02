# Phase236 — Governance Finding Remediation Verification and Recurrence Audit

## Purpose
Read-only verification that findings have traceable root causes, documented remediation actions, independent effectiveness tests, and valid closure evidence. It also detects repeated findings sharing the same control and root cause.

## Registers
All JSON registers require `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Findings**: unique finding ID, control, severity, root cause, opening timestamp, and OPEN/REMEDIATED/CLOSED status. CLOSED requires closure reference, digest, and timestamp.
- **Remediations**: unique remediation ID linked to one finding, action reference/digest, owner, and completion timestamp.
- **Tests**: unique test ID linked to one remediation, PASS result, independent verifier, test reference/digest, and timestamp.
- **Policy**: optional positive `maxVerificationAgeDays` (default 30) and `maxSameRootCauseFindings` (default 3).

## Blocking conditions
Malformed or duplicate IDs, missing root-cause/action/closure evidence, missing or duplicate remediation/test links, owner self-verification, non-PASS or stale tests, future timestamps, verification before remediation, orphan records, and recurrence thresholds exceeded are blockers.

## CLI
```sh
node --check scripts/phase236-governance-remediation-verification-audit.mjs
node scripts/phase236-governance-remediation-verification-audit.mjs --self-test
node scripts/phase236-governance-remediation-verification-audit.mjs --check --findings data/findings.json --remediations data/remediations.json --tests data/tests.json --policy data/policy.json --now 2027-01-04T00:00:00Z --out reports/phase236.json
```

All input/output paths are confined to the repository. The audit does not change finding, remediation, test, control, or production state.

## Verification boundary
The audit checks supplied evidence and declared test outcomes; it cannot independently prove remediation effectiveness or source authenticity. Syntax checks, self-tests, and independent evidence review remain separate gates.

# Phase231 — Governance Assurance Segregation of Duties and Conflict-of-Interest Audit

## Purpose
Read-only audit of role separation and conflict-of-interest controls across governed activities. It verifies role identities, policy-defined separation rules, independent verification, conflict-check evidence, and approved mitigation.

## Registers
Each input JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Activities**: `items[]` with `activityId`, subject reference/digest, activity type, performed timestamp, and optional role map: requester, author, approver, verifier, executor.
- **People**: `items[]` with unique `personId` records.
- **Conflicts**: `items[]` keyed by activity ID, with checker identity/time, result (CLEAR/MITIGATED/CONFLICT), and subject digest. MITIGATED requires mitigation reference/digest and a distinct approver; CONFLICT requires approved mitigation status.
- **Policy**: optional `separationRules` pairs of role-field names, `requireDistinctVerifier`, and `requireConflictCheck`.

## Blocking controls
Unknown role identities, invalid activity metadata, same-person role combinations prohibited by policy, non-independent verifier or conflict checker, absent required conflict checks, invalid conflict outcomes, unmitigated conflicts, incomplete mitigation evidence, subject-digest mismatch, and orphan conflict records are blockers.

## CLI
```sh
node scripts/phase231-governance-sod-conflict-control-audit.mjs --self-test
node scripts/phase231-governance-sod-conflict-control-audit.mjs --check --activities data/activities.json --people data/people.json --conflicts data/conflicts.json --policy data/policy.json --now 2027-01-02T00:00:00Z --out reports/phase231.json
```
Paths are confined to the repository. Any issue or register error is a downstream stop condition.

## Verification boundary
The evaluator checks supplied role and conflict attestations; it cannot discover undisclosed relationships or establish that a person's declarations are truthful. Syntax checks, self-tests, and independent review remain separate gates.

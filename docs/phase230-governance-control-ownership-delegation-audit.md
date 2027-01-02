# Phase230 — Governance Assurance Control Ownership, Delegation and Accountability Audit

## Purpose
Read-only verification that each governance control has an identifiable, active, accepting owner and that any delegation is scoped, current, accepted, approved, and does not silently transfer ultimate accountability.

## Registers
Each input JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Controls**: `items[]` with `controlId`, `requirementId`, description, risk tier, `ownerId`, explicit owner acceptance and its timestamp/reference/digest. Optional `delegationId` and `lastReviewedAt`.
- **People**: `items[]` with unique `personId` and `active: true`.
- **Delegations**: `items[]` with delegation ID, control ID, delegator/delegate IDs, scope array containing the control requirement, start/expiry, approval and acceptance references/digests, and optional revocation timestamp. Set `ownerRetainedAccountability: true` when required by policy.
- **Policy**: optional `requireOwnerRetention`, `delegationRequiredForAll`, and positive `maxReviewAgeDays`.

## Blocking controls
Unknown/inactive owners or delegates, missing owner acceptance, mismatched delegation parties/scope, non-current or revoked delegation, missing approval/acceptance evidence, failure to retain owner accountability, orphan delegation records, and stale control reviews are blockers.

## CLI
```sh
node scripts/phase230-governance-control-ownership-delegation-audit.mjs --self-test
node scripts/phase230-governance-control-ownership-delegation-audit.mjs --check --controls data/controls.json --people data/people.json --delegations data/delegations.json --policy data/policy.json --now 2027-01-03T00:00:00Z --out reports/phase230.json
```
All paths are confined to the repository. A report containing any issue or register error is a downstream stop condition.

## Verification boundary
The audit verifies supplied ownership and delegation records; it does not confer legal authority or establish that a control is effective in operation. Syntax checks, self-tests, and independent review remain separate gates.

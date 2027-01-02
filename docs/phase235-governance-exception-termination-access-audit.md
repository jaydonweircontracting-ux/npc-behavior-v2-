# Phase235 — Governance Assurance Exception Revocation, Closure and Residual-Access Verification

## Purpose
Read-only verification that revoked, expired, or closed policy exceptions have an authorized terminal action, completion evidence, terminal-state evidence, and a current attestation that related access has been removed.

## Registers
Each JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Exceptions**: unique exception ID and status; terminal records include end timestamp and terminal evidence reference/digest.
- **Actions**: unique action ID, exception ID, action type (REVOKE/CLOSE/EXPIRE), performed timestamp, authorizer, authorization reference/digest, reason, completion evidence reference/digest, and optional independent verifier.
- **Access**: exception ID, resource ID, principal ID, status (ACTIVE/REVOKED), checked timestamp, and revocation evidence reference/digest when revoked.
- **Policy**: optional `requireActionForTerminal` boolean.

## Blocking controls
Unknown or duplicate links, invalid action types/timestamps, missing authorization or completion evidence, self-verification, terminal status mismatch, missing terminal proof, absent access attestations, residual active access, and missing required action records are blockers.

## CLI
```sh
node scripts/phase235-governance-exception-termination-access-audit.mjs --self-test
node scripts/phase235-governance-exception-termination-access-audit.mjs --check --exceptions data/exceptions.json --actions data/actions.json --access data/access.json --policy data/policy.json --now 2027-01-04T00:00:00Z --out reports/phase235.json
```
Paths are confined to the repository. Findings are downstream stop conditions.

## Verification boundary
The audit validates supplied terminal and access-revocation evidence; it does not itself revoke credentials, change exception status, or inspect external systems. Syntax checks, self-tests, and independent review remain separate gates.

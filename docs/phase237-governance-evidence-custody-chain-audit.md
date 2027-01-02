# Phase237 — Governance Evidence Provenance and Custody-Chain Audit

## Purpose
Read-only validation of evidence provenance and custody event chains. It checks that supplied custody events identify an actor, action, timestamp, reason, and object digest; that events reference known evidence; and that policy-required chain continuity and transfer independence hold.

## Inputs
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and a `records` array.

- Evidence: `id`, `sha256`.
- Custody events: `id`, `evidenceId`, `actorId`, `action`, `at`, `objectDigest`, `reason`; optional `previousEventId`, `previousDigest`.
- Policy: `rules.allowedActions`, `requireInitialCapture`, `requireContinuousSequence`, `maxCustodyGapHours`, and `requireCustodianChangeOnTransfer`.

The first event's digest is compared with the evidence digest. When continuity is required, each event must point to its immediate predecessor. A supplied previousDigest must match the preceding event's objectDigest.

## Run
```sh
node scripts/phase237-governance-evidence-custody-chain-audit.mjs --self-test
node scripts/phase237-governance-evidence-custody-chain-audit.mjs --evidence governance/phase237-evidence.json --custody governance/phase237-custody.json --policy governance/phase237-policy.json --now 2027-01-01T12:00:00Z --out reports/phase237-audit.json
```

Exit code 0 indicates no blocking findings; 2 indicates a blocked audit; 1 indicates an execution/input error. All paths are restricted to the repository root.

## Assurance boundary
This utility validates the supplied register data only. It does not independently authenticate actors, verify external storage systems, retrieve source objects, or establish legal admissibility. It performs no production mutation. Syntax checks, self-tests, independent review, and deployment must be recorded separately.

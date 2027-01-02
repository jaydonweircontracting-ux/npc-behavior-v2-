# Phase266 — Governance Evidence Custody-Chain Audit

## Purpose
Read-only validation of declared custody history for evidence artifacts. The audit checks that each artifact has an ordered event sequence, a valid genesis event, continuous previous-event links, monotonic timestamps, and a consistent artifact digest across events.

## Input
UTF-8 JSON containing:
- `artifacts`: records with unique `id` and a 64-character hexadecimal `sha256`.
- `events`: records with unique `id`, `artifactId`, positive integer `sequence`, `previousEventId` (null for the first event), `actor`, `action`, `occurredAt`, and `artifactSha256`.

Each artifact must have at least one custody event. Event sequences begin at 1 and increase without gaps. Each event after the first must point to the immediately preceding event for the same artifact.

## Run
```sh
node scripts/phase266-governance-evidence-custody-chain.mjs --self-test
node scripts/phase266-governance-evidence-custody-chain.mjs --input docs/fixtures/evidence-custody-register.json
```

The report is written to stdout. The input path is restricted to the repository root.

## Checks
- required arrays and unique artifact/event identifiers;
- artifact references and per-artifact custody history presence;
- valid sequence numbers and contiguous ordering;
- null genesis link and correct previous-event linkage;
- parseable, nondecreasing event timestamps;
- valid artifact digests and consistency across all custody events.

## Status and exit codes
`PASS` means no blocker-level issue. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
This audit checks the internal consistency of declared custody records. It does not cryptographically sign events, authenticate actors, prove that transfers occurred, or independently establish custody. Artifact byte verification is handled separately by Phase265. No network, deployment, custody transfer, or source-register mutation occurs.

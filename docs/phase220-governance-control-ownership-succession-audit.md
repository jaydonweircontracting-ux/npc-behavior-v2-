# Phase220 — Governance Control Ownership Succession and Continuity Audit

## Purpose
Verify that every governance control has an explicit succession path, an active and authorized successor, independently approved handover, continuity coverage during transfer, and a documented escalation fallback.

## Inputs
- Control register: schema version 1; unique control IDs; current owner, required authority, explicit succession requirement, control SHA-256 digest; zero missing count and read-only attestation.
- People register: schema version 1; unique person IDs; active status and authority set; zero missing count and read-only attestation.
- Transition register: schema version 1; unique transition IDs; outgoing/incoming owners; independent authorization reference and digest with effective/expiry timestamps; completed handover and acceptance evidence; independent continuity review; interim gap coverage; rollback/escalation route; zero missing count and read-only attestation.

## Run
```bash
node --check scripts/phase220-governance-control-ownership-succession-audit.mjs
node scripts/phase220-governance-control-ownership-succession-audit.mjs --self-test
node scripts/phase220-governance-control-ownership-succession-audit.mjs --controls <controls.json> --people <people.json> --transitions <transitions.json> --out <report.json>
```

All input and output paths must remain inside the repository. Self-tests cover valid succession, missing plans, unauthorized successors, expired authorization, self-approval, malformed handover digest, and uncovered ownership gaps.

## Authority boundary
This is a read-only evidence audit. It does not appoint owners, grant authority, approve a handover, or modify production/runtime state. Success is `GOVERNANCE_CONTROL_SUCCESSION_CONTINUITY_VERIFIED_READ_ONLY`; any failed condition blocks.

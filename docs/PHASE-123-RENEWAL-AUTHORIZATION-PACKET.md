# Phase123 — Renewal Authorization Packet Completeness Audit

## Purpose
Check whether a proposed, human-reviewed renewal authorization packet is complete, bounded, and separated from prior recommendation and governance-review evidence. A ready packet remains pending separate human authorization; this phase never grants authority.

## Inputs
- A clean Phase122 governance-review report, bound by exact SHA-256.
- Matching review, handoff, policy, recommendation, and renewal-state identifiers.
- Distinct RETENTION_AUTHORITY and INDEPENDENT_CONTROL_WITNESS proposed signers with explicit packet-review attestations.
- A bounded RETENTION_RENEWAL_ONLY requested scope, future retention end date, and short packet expiry.
- Explicit pending status and false authorization, execution, mutation, deletion, production-write, and runtime flags.

## Run
```bash
node --check scripts/phase123-renewal-authorization-packet.mjs
node scripts/phase123-renewal-authorization-packet.mjs --self-test
node scripts/phase123-renewal-authorization-packet.mjs --governanceReviewReport artifacts/phase122/governance-review-report.json --packet artifacts/phase123/authorization-packet.json --out artifacts/phase123/authorization-packet-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RENEWAL_AUTHORIZATION_PACKET_READY` or `GOVERNANCE_RENEWAL_AUTHORIZATION_PACKET_BLOCKED`. READY means only that the proposed packet passed structural checks. It is not an authorization, policy change, or renewal instruction. A separate human authorization process and operational controls remain mandatory. No archive write, deletion, deployment, or runtime action is performed or enabled.

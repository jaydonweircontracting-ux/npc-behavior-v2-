# Phase127 — Change-Gate Packet Completeness Audit

## Purpose
Audit a pending change-gate packet against the exact Phase126 independent review. Check reviewer decision, scope continuity, separate release and operator identities, expiry, rollback reference, and evidence custody. This is a packet-completeness audit, not release or execution authorization.

## Inputs
- Clean Phase126 report with `GOVERNANCE_CHANGE_CONTROL_PLAN_REVIEWED` and exact SHA-256 binding.
- Matching review, change plan, authorization, policy, and RETENTION_RENEWAL_ONLY scope.
- ACCEPT_PLAN_FOR_SEPARATE_CONTROL_GATE decision.
- Distinct CHANGE_RELEASE_AUTHORITY and EXECUTION_OPERATOR identities, neither overlapping Phase126 reviewers.
- Short gate expiry, rollback reference, immutable evidence-custody reference.
- Explicit pending status and false release, execution, renewal, policy-change, archive-mutation, deletion, production-write, and runtime flags.

## Run
```bash
node --check scripts/phase127-change-gate-packet.mjs
node scripts/phase127-change-gate-packet.mjs --self-test
node scripts/phase127-change-gate-packet.mjs --reviewReport artifacts/phase126/change-control-review-report.json --gatePacket artifacts/phase127/change-gate-packet.json --out artifacts/phase127/change-gate-packet-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CHANGE_GATE_PACKET_READY_NOT_RELEASED` or `GOVERNANCE_CHANGE_GATE_PACKET_BLOCKED`. READY means only that the proposed gate packet is complete. It does not release a change, authorize execution, renew retention, or permit archive mutation. Separate operational controls remain mandatory.

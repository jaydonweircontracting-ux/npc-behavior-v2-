# Phase129 — End-to-End Evidence Continuity and Operational Boundary Audit

## Purpose
Verify the Phase123–128 governance evidence chain end to end. The audit binds each report to its original source files, checks stable authorization/plan/gate identities and scope, verifies separation of duties, and confirms that no stage represents evidence review as operational execution. It is read-only.

## Inputs
Supply the Phase123 packet report, Phase124 authorization record and report, Phase125 plan and report, Phase126 review and report, Phase127 gate packet and report, and Phase128 release-decision record and report. The tool computes SHA-256 from each supplied file and compares it to the upstream report fields; a missing, stale, substituted, or mismatched artifact blocks the chain.

## Run
```bash
node --check scripts/phase129-evidence-chain-audit.mjs
node scripts/phase129-evidence-chain-audit.mjs --self-test
node scripts/phase129-evidence-chain-audit.mjs --packet123 artifacts/phase123/authorization-packet-report.json --authorization124 artifacts/phase124/human-authorization.json --report124 artifacts/phase124/authorization-boundary-report.json --plan125 artifacts/phase125/change-control-plan.json --report125 artifacts/phase125/change-control-plan-report.json --review126 artifacts/phase126/change-control-review.json --report126 artifacts/phase126/change-control-review-report.json --gatePacket127 artifacts/phase127/change-gate-packet.json --report127 artifacts/phase127/change-gate-packet-report.json --decision128 artifacts/phase128/release-decision.json --report128 artifacts/phase128/release-decision-report.json --out artifacts/phase129/evidence-chain-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_PHASE123_128_EVIDENCE_CHAIN_CONTINUOUS_NOT_EXECUTED` or `GOVERNANCE_PHASE123_128_EVIDENCE_CHAIN_BLOCKED`. CONTINUOUS means only that supplied artifacts form a consistent evidence chain. It does not approve, release, renew, execute, mutate, delete, deploy, or write production/runtime state.

# Phase128 — Release Decision Evidence Audit

## Purpose
Audit a separate human release-decision record against the exact Phase127 gate report and original gate packet. Verify source hashes, scope continuity, decision expiry, and separation of release authority and safety review from gate-packet members. This verifier records evidence only; it never releases or executes a change.

## Inputs
- Clean Phase127 report with `GOVERNANCE_CHANGE_GATE_PACKET_READY_NOT_RELEASED`.
- Original gate-packet file and exact SHA-256 binding.
- Decision record matching gate, plan, authorization, policy, and RETENTION_RENEWAL_ONLY scope.
- Distinct RELEASE_AUTHORITY and INDEPENDENT_SAFETY_OFFICER approvers who are not Phase127 gate members.
- Bounded decision timestamp and expiry.
- Explicit release-evidence-audit-only scope and false execution/mutation flags.

## Run
```bash
node --check scripts/phase128-release-decision-audit.mjs
node scripts/phase128-release-decision-audit.mjs --self-test
node scripts/phase128-release-decision-audit.mjs --gateReport artifacts/phase127/change-gate-packet-report.json --packet artifacts/phase127/change-gate-packet.json --decision artifacts/phase128/release-decision.json --out artifacts/phase128/release-decision-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RELEASE_DECISION_EVIDENCE_AUDITED` or `GOVERNANCE_RELEASE_DECISION_EVIDENCE_BLOCKED`. AUDITED means only that the decision evidence is structurally valid. Even `RELEASE_TO_SEPARATE_EXTERNAL_CONTROL_GATE` does not release the change or authorize execution in this pipeline. No renewal, policy change, archive mutation, deletion, deployment, or runtime action is performed or enabled.

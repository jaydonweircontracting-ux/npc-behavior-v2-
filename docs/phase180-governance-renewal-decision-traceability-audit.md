# Phase180 — Governance Renewal Decision Traceability and Delegation Boundary Audit

## Purpose and authority boundary
Audit an already recorded renewal decision against Phase179 readiness evidence, approval scope, current delegation authority, quorum, recorded votes, independent review and decision evidence. The audit is strictly read-only: it does not make, write, execute, notify, or automate a renewal decision.

## Required inputs
- Phase179 report with exact status `GOVERNANCE_APPROVAL_RENEWAL_READINESS_VERIFIED_READ_ONLY` and zero findings.
- Decision record with unique ID, outcome, approval ID, scope, decision time, quorum, individual votes, rationale, conditions and hash-bound evidence.
- Delegation register with unique delegation IDs, named identities, active/authorized/independent flags, scope, validity window, authority basis and evidence hashes.
- Renewal packet linking the Phase179 report, decision record and delegation register by SHA-256; linking the exact approval record and Phase179 evidence; identifying its preparer; and carrying at least two independent, attested reviewers with hash-bound review evidence.
- Explicit attestations that the audit did not make/write/execute the decision, renew the approval, mutate records, send notifications or write to production/runtime.

Each voting identity must hold a current delegation for the decision scope at the decision timestamp. Votes must be unique, attested, justified and hash-bound. The outcome must agree with the quorum and recorded votes. Independent reviewers must be distinct from all voters and the packet preparer.

## Execution
```bash
node --check scripts/phase180-governance-renewal-decision-traceability-audit.mjs
node scripts/phase180-governance-renewal-decision-traceability-audit.mjs --self-test
node scripts/phase180-governance-renewal-decision-traceability-audit.mjs --phase179Report <phase179-report.json> --decisionRecord <decision.json> --delegationRegister <delegations.json> --renewalPacket <packet.json> --out <report.json>
```

Self-tests cover a valid decision, wrong delegation hash, expired delegation, insufficient quorum, reviewer/voter overlap, outcome/vote mismatch and an automated-decision claim.

## Interpretation
`GOVERNANCE_RENEWAL_DECISION_TRACEABILITY_VERIFIED_READ_ONLY` means the supplied decision record is traceable and its authority evidence passes these checks. It is not an instruction to renew or an independent legal/governance determination. Missing, stale, unauthorized or inconsistent evidence blocks verification.

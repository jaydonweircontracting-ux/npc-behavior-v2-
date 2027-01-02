# Phase124 — Human Authorization Evidence and Execution-Boundary Audit

## Purpose
Verify separately supplied human authorization evidence against the exact Phase123 packet report. This is a read-only audit: it verifies the evidence record but does not execute, enable, or authorize an operational renewal.

## Inputs
- Clean Phase123 packet report with exact SHA-256 binding.
- Matching packet, review, handoff, policy, recommendation, and narrowly scoped renewal identifiers.
- Two distinct approvals matching the packet's proposed RETENTION_AUTHORITY and INDEPENDENT_CONTROL_WITNESS identities.
- Explicit approved scope equal to the requested RETENTION_RENEWAL_ONLY scope.
- Current bounded authorization expiry and a human authorization reference.
- Explicit pending-separate-execution-control status and false execution/mutation flags.

## Run
```bash
node --check scripts/phase124-authorization-boundary-audit.mjs
node scripts/phase124-authorization-boundary-audit.mjs --self-test
node scripts/phase124-authorization-boundary-audit.mjs --packetReport artifacts/phase123/authorization-packet-report.json --authorization artifacts/phase124/human-authorization.json --out artifacts/phase124/authorization-boundary-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_HUMAN_AUTHORIZATION_EVIDENCE_VERIFIED_NOT_EXECUTED` or `GOVERNANCE_HUMAN_AUTHORIZATION_EVIDENCE_BLOCKED`. Verification confirms only the structure and binding of supplied approval evidence. It does not establish the legal or organizational authority of signers, alter retention policy, or permit an execution tool. No renewal, archive mutation, deletion, deployment, or runtime action is performed or enabled.

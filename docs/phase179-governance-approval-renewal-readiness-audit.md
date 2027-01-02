# Phase179 — Governance Approval Renewal Readiness Audit

## Purpose
Audit approval lifecycle health, expiry timing, periodic review cadence, scope/control reassessment and independent renewal authority. This is a read-only readiness gate. It does not renew, extend, suspend or otherwise change an approval.

## Inputs
- A current Phase178 post-sign-off drift-watch report with exact verified status and zero findings.
- An active, granted approval record with scope, approval time and future expiry.
- A versioned renewal policy with lead time and periodic-review interval.
- A renewal packet with hash-bound source links, preparation/review dates, at least two independent chronological periodic reviews, complete scope/drift/incident/control-health reassessment, and at least two distinct authorized independent renewal approvers.
- All evidence files must be repository-contained. Phase178 report, approval record and renewal policy are SHA-256 checked against their actual files.

The renewal packet must be prepared inside the policy renewal window, reviewed before expiry, and have no overdue periodic-review interval. Reviewers and renewal approvers must be separated. Explicit no-mutation attestations are required.

## Execution
```bash
node --check scripts/phase179-governance-approval-renewal-readiness-audit.mjs
node scripts/phase179-governance-approval-renewal-readiness-audit.mjs --self-test
node scripts/phase179-governance-approval-renewal-readiness-audit.mjs --phase178Report <phase178-report.json> --approvalRecord <approval.json> --renewalPolicy <policy.json> --renewalPacket <packet.json> --out <report.json>
```

Self-tests cover a valid renewal packet, wrong policy hash, expired approval, stale review cadence, insufficient independent approvers and attempted renewal mutation.

## Interpretation and authority
A verified result means only that supplied evidence passed this readiness audit; it is not a renewal decision. Missing, stale, expired, inconsistent or unauthorized evidence blocks readiness. No approval record, policy, production system or runtime is changed.

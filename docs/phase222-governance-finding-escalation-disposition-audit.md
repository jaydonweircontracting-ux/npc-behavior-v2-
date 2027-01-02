# Phase222 — Governance Audit Finding Escalation and Independent Disposition Audit

## Purpose
Verify audit findings are classified under an approved severity policy, acknowledged and dispositioned within severity-based deadlines, escalated when overdue, and closed only with independent approval and effectiveness evidence.

## Inputs
- Findings register: unique finding ID, title, severity, accountable owner, source reference, SHA-256 evidence digest, detection timestamp, acknowledgement timestamp, escalation state, zero missing count, and read-only attestation.
- Severity policy: unique severity, positive acknowledgement/disposition deadlines in hours, escalation route, SHA-256 policy digest, zero missing count, and read-only attestation.
- Action register: unique action ID, finding reference, disposition type, assessor, independent approver, approval reference/digest, disposition timestamp, escalation state, and disposition-specific closure evidence. Remediation requires independent effectiveness verification; risk acceptance requires a separate risk owner and unexpired acceptance; false-positive closure requires independent rationale and evidence.
- All registers require schema version 1 and explicit read-only attestation.

## Run
```bash
node --check scripts/phase222-governance-finding-escalation-disposition-audit.mjs
node scripts/phase222-governance-finding-escalation-disposition-audit.mjs --self-test
node scripts/phase222-governance-finding-escalation-disposition-audit.mjs --findings <findings.json> --severity-policy <severity-policy.json> --actions <actions.json> --out <report.json>
```

All input/output paths must remain inside the repository. Self-tests cover valid disposition, missing severity policy, owner self-approval, overdue acknowledgement, missing overdue escalation, unverified remediation closure, and expired risk acceptance.

## Authority boundary
This is a read-only audit. It does not alter findings, assign remediation, approve risk, or close records. Success is `GOVERNANCE_FINDING_ESCALATION_DISPOSITION_VERIFIED_READ_ONLY`; any failed condition blocks.

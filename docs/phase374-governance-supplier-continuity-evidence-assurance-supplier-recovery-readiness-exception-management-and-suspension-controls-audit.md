# Phase 374 — Supplier Recovery Readiness Exception Management and Suspension Controls

## Purpose
Read-only audit of supplier recovery-readiness exceptions, compensating controls, approvals, expiry, suspension triggers, and reinstatement records. It checks register metadata only; it does not establish that a control is effective or that supplier recovery is operational.

## Input
JSON object containing `suppliers[]`. Each supplier may include `supplierId`, `readinessStatus`, `suspensionRequired`, `exceptions[]`, and `reinstatement`.

Exception fields: `exceptionId`, `controlOrRequirement`, `rationale`, `riskOwner`, `requestedAt`, `expiresAt`, `approvedBy`, `approvalAuthority`, `approvedAt`, `status`, `compensatingControls[]`, optional renewal fields `renewedAt`, `renewedExpiry`, `renewedBy`, and closure field `closureEvidenceRef`.

Compensating controls should include `description`, `owner`, `evidenceRef`, and `effective`. Reinstatement fields include `approved`, `approvedBy`, `authority`, `approvedAt`, `evidenceRef`, and `openConditions[]`.

## Checks
1. Exception identity, affected requirement, rationale, and risk ownership.
2. Request date, approval authority, approver, and approval timestamp.
3. Future expiry, renewal metadata, and closure evidence.
4. Compensating control coverage, accountable owner, evidence reference, and recorded effectiveness.
5. Active readiness with suspension triggers or blocker-level exception defects.
6. Suspended supplier reinstatement approval, evidence, and outstanding conditions.

## Status and limitations
- `PASS`: no metadata issues detected.
- `REVIEW`: follow-up or human confirmation is needed.
- `BLOCKED`: critical exception, control, approval, expiry, or reinstatement defects exist.

A PASS does not validate approval authority, evidence authenticity, or actual compensating-control effectiveness. Human owners must determine whether suspension, renewal, or escalation is required.

## Usage
```sh
node scripts/phase374-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-exception-management-and-suspension-controls-audit.mjs --input exceptions.json
node scripts/phase374-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-exception-management-and-suspension-controls-audit.mjs --input exceptions.json --output phase374-report.json
node scripts/phase374-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-exception-management-and-suspension-controls-audit.mjs --self-test
```
Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED or usage/input failure. Self-tests are included but not run automatically.

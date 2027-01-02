# Phase 352 — Supplier Continuity Evidence Assurance: Access Exceptions, Emergency Access, and Break-Glass Monitoring

## Purpose

Audit the governance metadata for temporary access exceptions and emergency or break-glass access to supplier-continuity evidence. The checks focus on explicit scope, business justification, approval, expiry, compensating controls, activation and termination records, credential rotation, access revocation, and post-event review.

The script is read-only. It does not grant or revoke access, rotate credentials, or query identity systems.

## Inputs

A JSON object with optional arrays:

- `exceptions[]`: `id`, `principalId`, `resourceId`, `permission`, `businessReason`, `requestor`, `approvedBy`, `approvalRef`, `startsAt`, `expiresAt`, `owner`, `compensatingControls`, `status`, `closureEvidenceRef`.
- `emergencyEvents[]`: `id`, `principalId`, `resourceId`, `activatedBy`, `reason`, `incidentRef`, `activatedAt`, `endedAt`, `credentialRotationRef`, `accessRevocationRef`, `postReviewId`.
- `postEventReviews[]`: `id`, `eventId`, `reviewer`, `activatedBy`, `reviewedAt`, `findings`, `actionsRequired`, `actionRegisterRef`.

Dates should be ISO-8601. Evidence references should resolve to authoritative approval, incident, identity-system, credential-rotation, revocation or corrective-action records.

## Checks

- Unique identifiers and complete principal/resource/permission scope.
- Business justification, approver, approval evidence and separation of requestor/approver.
- Start and expiry dates, expired open exceptions, monitoring ownership and compensating controls.
- Exception closure evidence.
- Emergency access actor, justification, incident linkage and activation/end timestamps.
- Credential rotation or invalidation evidence and temporary-access revocation evidence.
- Post-event review linkage, reviewer, review date, findings and corrective-action tracking.

## Run

```sh
node scripts/phase352-governance-supplier-continuity-evidence-assurance-access-exception-emergency-access-break-glass-monitoring-audit.mjs --input register.json
node scripts/phase352-governance-supplier-continuity-evidence-assurance-access-exception-emergency-access-break-glass-monitoring-audit.mjs --input register.json --output report.json
node scripts/phase352-governance-supplier-continuity-evidence-assurance-access-exception-emergency-access-break-glass-monitoring-audit.mjs --self-test
```

## Results and exit codes

- `PASS`: no findings from implemented metadata checks.
- `REVIEW`: completeness or independence requires human attention.
- `BLOCKED`: blocker exists, including expired open exception, missing emergency revocation evidence, or untracked mandatory corrective action.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations

Register metadata cannot prove that emergency access was actually disabled or credentials rotated. Confirm effective permissions and credential state directly in authoritative systems. Emergency-access policy may impose stricter deadlines and additional approvals than these generic checks. A clean report is not proof that the underlying event was justified or safely contained.

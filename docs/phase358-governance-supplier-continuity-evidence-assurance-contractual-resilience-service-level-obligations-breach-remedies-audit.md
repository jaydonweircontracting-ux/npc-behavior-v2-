# Phase 358 — Contractual Resilience Commitments, Service-Level Obligations, and Breach Remedies

## Purpose
Read-only metadata assurance for supplier contract coverage of continuity, recovery, service levels, assurance rights, and remedies.

## Input
JSON object with `suppliers` and `contracts` arrays. Supplier records require stable `id`. Contract fields include `id`, `supplierId`, `owner`, `effectiveDate`, `expiryDate`, `status`, `serviceScope`, `continuityCommitment`, `disasterRecoveryObligation`, `securityIncidentNotice`, `slaReference`, `measurementMethod`, `serviceCreditOrRemedy`, `materialBreachTermination`, `auditRights`, `lastReviewedAt`, `critical`, `continuityEvidence`, `slaEvidence`, `exceptionAccepted`, `exceptionApprover`, and `exceptionExpiry`.

## Checks
- Contract identity, supplier linkage, owner, service scope, effective/expiry dates, and expired status.
- Continuity and disaster-recovery commitments, incident-notification obligations, and service-level schedule/measurement.
- Service credits or other remedies, material-breach termination, and audit/assurance rights.
- Evidence references for critical contracts and bounded exceptions with approver and future expiry.

## Status
`BLOCKED` indicates structural contract/supplier defects, invalid date order, missing critical-contract evidence, or invalid critical exceptions. `REVIEW` indicates missing assurance metadata or unresolved expiry/review information. `PASS` means no findings in the supplied fields.

## Usage
```sh
node scripts/phase358-governance-supplier-continuity-evidence-assurance-contractual-resilience-service-level-obligations-breach-remedies-audit.mjs --input contracts.json
node scripts/phase358-governance-supplier-continuity-evidence-assurance-contractual-resilience-service-level-obligations-breach-remedies-audit.mjs --input contracts.json --output phase358-report.json
node scripts/phase358-governance-supplier-continuity-evidence-assurance-contractual-resilience-service-level-obligations-breach-remedies-audit.mjs --self-test
```

## Limitations
The audit checks register metadata, not legal enforceability, the complete signed contract, supplier performance, actual SLA calculations, or the availability of remedies in a dispute. Evidence references are not independently opened or validated. Obtain legal/contract-owner review and compare the register with executed agreements and operational measurements. No network calls or runtime changes are performed.

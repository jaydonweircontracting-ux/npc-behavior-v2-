# Phase268 — Governance Change-Request to Version Authorization Traceability

## Purpose
Read-only validation that evidence-register versions are linked to an approved change request for the same artifact, with distinct requester/approver roles and coherent approval chronology.

## Input
UTF-8 JSON containing:
- `artifacts`: records with unique `id`.
- `changeRequests`: records with unique `id`, `artifactId`, `versionId`, `status` (approved, rejected, cancelled, or pending), `requestedBy`, `approvedBy`, `rationale`, `requestedAt`, and `approvedAt`.
- `versions`: records with unique `id`, `artifactId`, and `changeRequestId`.

An approved request must identify exactly one version. That version must reference the same request and artifact. Non-approved requests must not produce a version. Requester and approver must be different for approved changes.

## Run
```sh
node scripts/phase268-governance-change-version-authorization.mjs --self-test
node scripts/phase268-governance-change-version-authorization.mjs --input docs/fixtures/change-version-register.json
```

The report is written to stdout. The input path is restricted to the repository root.

## Checks
- required arrays and unique identifiers;
- change-request-to-artifact and version-to-request references;
- valid request status and required requester/approver identities;
- separation of requester and approver;
- request/approval chronology;
- approved-request to version cardinality;
- matching artifact and target-version identity;
- prevention of versions created from pending, rejected, or cancelled requests.

## Status and exit codes
`PASS` means no blocker-level issue; warnings may remain. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
This audit validates declared authorization metadata and cross-register references. It does not authenticate identities, verify signatures, prove that approval was informed or properly obtained, or enforce repository write permissions. Version lineage is checked separately by Phase267. No network, deployment, or source-register mutation occurs.

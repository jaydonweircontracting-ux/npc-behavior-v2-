# Phase239 — Governance Evidence Verification Recertification and Drift Audit

## Purpose
Read-only comparison of previous and current source-verification snapshots. Detects changed subject digests, source assignments, authorities and verifiers; overdue recertification; missing prior records; and missing reapproval/recertification evidence.

## Inputs
Previous and current registers each require `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`. Records use `id`, `subjectDigest`, `sourceId`, `authorityId`, `verifierId`, `status`, `verifiedAt`, `ownerId`, `approverId`; current records may include `reapproved` and `recertified`.

Policy `rules`: `requirePriorSnapshot`, `requireNoRemovedCurrentRecords`, `requireReapprovalOnVerifierChange`, `requireRecertificationAfterDigestChange`, `requireVerifierIndependence`, and `maxRecertificationAgeDays`.

## Run
```sh
node scripts/phase239-governance-evidence-recertification-drift-audit.mjs --self-test
node scripts/phase239-governance-evidence-recertification-drift-audit.mjs --previous governance/phase239-previous.json --current governance/phase239-current.json --policy governance/phase239-policy.json --now 2027-01-01T12:00:00Z --out reports/phase239-audit.json
```

Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths are restricted to the repository. This compares supplied snapshots only; it does not fetch evidence, authenticate identities, or itself recertify any record.

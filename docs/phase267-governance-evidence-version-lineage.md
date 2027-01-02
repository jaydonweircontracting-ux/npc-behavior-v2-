# Phase267 — Governance Evidence Register Version-Lineage Audit

## Purpose
Read-only validation of declared evidence-register version history, including version continuity, predecessor links, chronology, independent approval, and current-version pointers.

## Input
UTF-8 JSON containing:
- `artifacts`: records with unique `id` and integer `currentVersion`.
- `versions`: records with unique `id`, `artifactId`, positive integer `version`, `previousVersionId`, `sha256`, `recordedAt`, `recordedBy`, `approvedBy`, and `changeReason`.

Each artifact must have at least one version. Version numbers begin at 1 without gaps. The first version has a null predecessor; each later version points to the immediately preceding version. The current-version pointer must match the highest observed version.

## Run
```sh
node scripts/phase267-governance-evidence-version-lineage.mjs --self-test
node scripts/phase267-governance-evidence-version-lineage.mjs --input docs/fixtures/evidence-version-register.json
```

The report is written to stdout. The input path is restricted to the repository root.

## Checks
- required arrays and unique artifact/version identifiers;
- version-to-artifact referential integrity;
- positive, contiguous version numbering;
- genesis and predecessor links;
- parseable, nondecreasing version timestamps;
- SHA-256 digest format;
- author/approver separation and change rationale;
- declared current version matches the latest version.

## Status and exit codes
`PASS` means no blocker-level issue; warnings may remain. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
This audit validates declared version metadata and lineage relationships. It does not hash version artifacts, authenticate authors or approvers, prove that approvals occurred, or prevent later edits. Artifact byte verification is covered by Phase265; custody-event linkage is covered by Phase266. No network, deployment, or source-register mutation occurs.

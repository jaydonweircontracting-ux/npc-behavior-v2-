# Phase265 — Governance Evidence Artifact Integrity Verification

## Purpose
Extend the Phase264 evidence-register checks by verifying the bytes of each referenced evidence artifact against its declared SHA-256 digest. This is a read-only repository-local check.

## Input
UTF-8 JSON containing an `evidence` array. Each record requires:
- `id`: unique evidence identifier;
- `artifactPath`: path to a regular file within the repository;
- `sha256`: expected 64-character hexadecimal SHA-256 digest.

Paths are resolved against the repository root. The verifier resolves symlinks and blocks any target outside the repository, including symlink escapes.

## Run
```sh
node scripts/phase265-governance-evidence-artifact-integrity.mjs --self-test
node scripts/phase265-governance-evidence-artifact-integrity.mjs --input docs/fixtures/evidence-artifact-register.json
```

The report is written to stdout. The verifier does not rewrite evidence, register files, or repository artifacts.

## Checks
- evidence array and unique evidence identifiers;
- artifact path and SHA-256 format;
- repository-root containment after path resolution;
- symlink escape prevention;
- artifact existence and regular-file status;
- exact SHA-256 byte digest comparison.

## Status and exit codes
`PASS` means every supplied artifact was read and matched its declared digest. `BLOCKED` means at least one artifact could not be verified. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
A matching digest establishes byte-level consistency with the supplied expected digest, not authorship, truth, completeness, trusted custody, or operational effectiveness. The expected digest itself must come from a trusted independent source. This verifier only reads repository-local files; it does not access networks, change files, deploy, or execute controls. Its self-test creates and removes an isolated temporary fixture outside the repository.

# Phase99 — Archive Restore-Drill Evidence Verifier

## Purpose
Evaluate whether an independently operated restore drill demonstrates that every archived artifact can be restored byte-for-byte into an isolated staging environment. This tool evaluates supplied evidence only. It never performs a restore, writes to production, or mutates the archive.

## Inputs
- Phase98 archive-custody report with status `ARCHIVE_CUSTODY_VERIFIED`.
- Exact archive manifest, including archive ID, manifest ID, storage reference, owner, retention policy and artifact role/path/SHA-256/byte-size entries.
- Restore-drill receipt bound to the exact manifest file hash.
- Separate, current review authorization bound to the Phase98 report, manifest, drill receipt and archive ID.

## Acceptance requirements
- Every manifest artifact has a unique role and safe relative path, SHA-256 and nonnegative byte size.
- Every manifest artifact has exactly one restore record; source path/hash/size and restored hash/size must match the manifest exactly.
- Restore evidence must include its own reference and SHA-256.
- The drill must pass in `isolated-staging`, be completed no later than evaluation time, report zero restore errors and prove no production write, archive mutation or runtime mutation.
- The restore operator must be distinct from the archive custodian and archive owner.
- A separate reviewer must authorize the exact evidence hashes with scope `ARCHIVE_RESTORE_DRILL_REVIEW`; authorization is limited to 24 hours and the reviewer must be independent of the operator and custodian.

## Run
```bash
node --check scripts/phase99-archive-restore-drill-verifier.mjs
node scripts/phase99-archive-restore-drill-verifier.mjs --self-test
node scripts/phase99-archive-restore-drill-verifier.mjs --phase98 artifacts/phase98/custody-report.json --manifest archive/manifest.json --drill artifacts/phase99/restore-drill.json --authorization artifacts/phase99/restore-review-authorization.json --out artifacts/phase99/restore-drill-report.json
```

## Outputs and safety boundary
The report status is `ARCHIVE_RESTORE_DRILL_VERIFIED` or `ARCHIVE_RESTORE_DRILL_REJECTED`, with source hashes, artifact coverage, findings and authority flags. A passing report is evidence of a supplied drill only; it is not a restore command, operational approval, deployment authorization or proof that the verifier itself accessed the archive.

No deletion, replacement, upload, restore, production write, archive mutation or runtime change is performed.

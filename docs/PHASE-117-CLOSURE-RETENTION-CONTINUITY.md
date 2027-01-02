# Phase117 — Governance Closure and Retention Continuity

## Purpose
Reconcile the Phase116 evidence-only closure decision with the Phase111 retention audit/manifest and Phase112 actual-byte verification. Confirm that closure does not cancel, shorten, overwrite, delete, or mutate any retained evidence obligation.

## Inputs
- Phase116 closure-review report with `GOVERNANCE_EVIDENCE_CLOSURE_REVIEW_ACCEPTED` and `EVIDENCE_AUDIT_COMPLETE_ONLY`.
- Phase111 retention audit report and the exact retention manifest bytes.
- Phase112 byte-verification report, bound to the exact Phase111 report and manifest hashes.
- All reports and manifest files are hashed directly from disk at audit time.

## Validation
- Require clean Phase116/111/112 statuses and zero findings.
- Reconcile Phase111's manifest digest with Phase112's declared source hash.
- Verify Phase112's source report hash and full artifact coverage against the manifest.
- Require unique, matching artifact identities, SHA-256 values, and byte sizes.
- Confirm active retention dates, append-only policy, overwrite/deletion prohibitions, and no mutation.
- Explicitly reject any closure interpretation that authorizes recovery, execution, archive mutation, production writes, or runtime changes.

## Run
```bash
node --check scripts/phase117-closure-retention-continuity.mjs
node scripts/phase117-closure-retention-continuity.mjs --self-test
node scripts/phase117-closure-retention-continuity.mjs --closureReport artifacts/phase116/closure-review-report.json --retentionReport artifacts/phase111/retention-audit-report.json --manifest artifacts/phase111/retention-manifest.json --byteReport artifacts/phase112/byte-verification-report.json --out artifacts/phase117/continuity-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CLOSURE_RETENTION_CONTINUITY_VERIFIED` or `GOVERNANCE_CLOSURE_RETENTION_CONTINUITY_BLOCKED`. Acceptance verifies supplied reports' declared relationships and current local manifest/byte evidence; it does not prove external provider durability, legal compliance, or future recoverability. Audit-only and read-only.

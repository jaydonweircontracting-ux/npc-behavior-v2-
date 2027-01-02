# Phase98 — Archive Custody and Retention-Control Verifier

## Purpose

Verify independent custody attestations and evidence for archive controls after Phase97 confirms retention compliance.

## Required evidence

- Phase97 report with `RETENTION_COMPLIANCE_CONFIRMED`, zero findings and read-only authority.
- Custody attestation bound to the exact Phase97 report hash and archive ID.
- Named archive owner, independent custodian, storage reference, attestation timestamp and future validity deadline.
- Exactly four passing, tested controls: immutable storage, access control, retention lock and restore verification.
- Each control must include an evidence reference, SHA-256 and observation timestamp.
- Current `AUTHORIZE_CUSTODY_ATTESTATION_REVIEW` approval from someone other than the custodian, bound to the exact evidence hashes.

## Run

```bash
node --check scripts/phase98-archive-custody-verifier.mjs
node scripts/phase98-archive-custody-verifier.mjs --self-test
node scripts/phase98-archive-custody-verifier.mjs \
  --phase97 artifacts/phase97/compliance-report.json \
  --custody archive/custody-attestation.json \
  --authorization artifacts/phase98/custody-authorization.json \
  --out artifacts/phase98/custody-report.json
```

Accepted status: `ARCHIVE_CUSTODY_VERIFIED`. Otherwise: `ARCHIVE_CUSTODY_REJECTED`.

## Authority boundary

Evidence verification only. The tool does not configure storage, alter retention locks or access controls, restore files, mutate archives, enforce retention, sign off, deploy or change runtime.

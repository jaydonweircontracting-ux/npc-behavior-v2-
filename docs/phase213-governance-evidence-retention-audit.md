# Phase213 — Governance Evidence Retention and Integrity Audit

## Purpose
Verify governance evidence provenance, SHA-256 integrity, retention periods, legal-hold enforcement, controlled reader access, independent access review, and authorized disposal.

## Inputs
- Evidence register: schema version 1, unique evidence IDs, source, owner, classification, creation/expiry dates, storage reference, SHA-256 digest, authorized readers, and legal-hold/disposal state.
- Observations: independently observed digest and hash verification, hold enforcement, access review, reviewer identity, disposal authorization/proof, and zero unauthorized access or unverified digests.
- Retention policy: schema version 1 and minimum retention days by evidence classification.

## Run
```bash
node --check scripts/phase213-governance-evidence-retention-audit.mjs
node scripts/phase213-governance-evidence-retention-audit.mjs --self-test
node scripts/phase213-governance-evidence-retention-audit.mjs --register <register.json> --observations <observations.json> --policy <policy.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid retained evidence, malformed observed digest, premature expiry, unenforced legal hold, owner self-review, missing evidence, and mutation.

## Authority boundary
The audit is read-only and cannot alter evidence, retention policy, access permissions, production, or runtime state. Success is GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY; failures are blocked.

# Phase159 — Governance Evidence Retention, Integrity and Chain-of-Custody Audit

## Purpose
Verify governance evidence has intact content hashes, enforceable retention metadata, legal-hold checks, and a complete hash-linked custody sequence. The audit is read-only.

## Inputs
- Clean Phase158 emergency-access exception report, bound by exact SHA-256.
- Complete archive manifest with unique evidence IDs.
- Source references and SHA-256 values, retention class/policy/hash, creation and retain-until dates, immutable retention-lock confirmation, legal-hold check, and no-deletion flag.
- At least two hash-linked custody events per evidence item, with actor, action, timestamp, event reference/hash, and previous-event hash.
- Two independent attested reviewers and a review timestamp within 90 days.
- Explicit no-mutation/no-deletion/no-retention-lock-change/no-notification/no-execution flags.

## Run
```bash
node --check scripts/phase159-evidence-retention-custody-audit.mjs
node scripts/phase159-evidence-retention-custody-audit.mjs --self-test
node scripts/phase159-evidence-retention-custody-audit.mjs --exceptionReport artifacts/phase158/emergency-access-exception-report.json --archiveManifest artifacts/phase159/governance-evidence-archive-manifest.json --out artifacts/phase159/evidence-retention-custody-report.json
```

## Boundary
A clean result verifies supplied retention and custody evidence only. It does not read protected source payloads, alter retention locks, place or release legal holds, delete or modify evidence, mutate archives, send notifications, execute workloads, or change production/runtime state.

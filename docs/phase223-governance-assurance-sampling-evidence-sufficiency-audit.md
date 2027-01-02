# Phase223 — Governance Assurance Sampling and Evidence Sufficiency Audit

## Purpose
Verify assurance sampling plans are approved independently, drawn from a defined population, meet their required sample size, and contain sufficient independently reviewed evidence with acceptable outcomes.

## Inputs
- Population register: schema version 1, unique population unit IDs, zero missing count, and explicit read-only attestation.
- Sampling plan register: unique plan IDs, population reference and SHA-256 digest, positive required sample count, sampling method and reproducible selection seed, independent approval reference/digest, planned timestamp, and population coverage statement/digest.
- Sample register: unique sample IDs, plan and population-unit references, evidence reference/digest, PASS/FAIL/INCONCLUSIVE result, review timestamp, reviewer distinct from the evidence owner, and explicit independent-review attestation.
- All registers require zero missing count and explicit read-only attestation.

## Run
```bash
node --check scripts/phase223-governance-assurance-sampling-evidence-sufficiency-audit.mjs
node scripts/phase223-governance-assurance-sampling-evidence-sufficiency-audit.mjs --self-test
node scripts/phase223-governance-assurance-sampling-evidence-sufficiency-audit.mjs --population <population.json> --plan <plan.json> --samples <samples.json> --out <report.json>
```

All input/output paths must remain inside the repository. Self-tests cover valid sampling, undersized samples, out-of-population units, non-independent review, failed sample outcomes, and unapproved plans.

## Authority boundary
This is a read-only audit. It does not select samples, alter evidence, approve assurance plans, or modify production/runtime state. Success is `GOVERNANCE_ASSURANCE_SAMPLING_EVIDENCE_SUFFICIENCY_VERIFIED_READ_ONLY`; any failed condition blocks.

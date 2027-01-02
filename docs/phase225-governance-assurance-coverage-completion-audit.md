# Phase225 — Governance Assurance Coverage and Completion Audit

## Purpose
Verify every mandatory assurance requirement is tested against the defined assurance universe, with complete evidence, independent review, and passing outcomes. Missing or failed coverage blocks completion.

## Inputs
- Assurance universe: schema version 1, unique unit IDs, zero missing count, and explicit read-only attestation.
- Requirement register: unique requirement IDs, description, risk tier, accountable owner, mandatory flag, SHA-256 requirement digest, zero missing count, and read-only attestation.
- Coverage register: unique coverage IDs, requirement and universe-unit references, evidence reference/digest, performance timestamp, independent reviewer distinct from the owner, and PASS/FAIL/NOT_TESTED result; zero missing count and read-only attestation.

## Run
```bash
node --check scripts/phase225-governance-assurance-coverage-completion-audit.mjs
node scripts/phase225-governance-assurance-coverage-completion-audit.mjs --self-test
node scripts/phase225-governance-assurance-coverage-completion-audit.mjs --universe <universe.json> --requirements <requirements.json> --coverage <coverage.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid coverage, missing unit coverage, out-of-universe units, owner self-review, failed requirements, and malformed evidence digests.

## Authority boundary
This audit is read-only. It does not perform assurance tests, create evidence, approve exceptions, or modify production/runtime state. Success is `GOVERNANCE_ASSURANCE_REVIEW_COVERAGE_AND_COMPLETION_VERIFIED_READ_ONLY`; failures are blocked.

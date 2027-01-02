# Phase 345 — Policy and Standard Obligation-to-Evidence Traceability and Coverage Audit

## Purpose
Read-only audit of the register linking supplier-continuity policy and standard obligations to evidence records. It detects missing coverage, broken references, duplicate identifiers, incomplete metadata, and expired evidence metadata.

## Input contract
JSON object containing:
- `obligations`: `id`, `sourceRef`, `requirement`, optional `applicable` (defaults to applicable), and `applicabilityRationale`.
- `evidence`: `id`, `recordRef`, `owner`, optional ISO-compatible `expiresAt`.
- `mappings`: `obligationId`, `evidenceIds` array, optional `status` (`mapped`, `accepted`, `not-applicable`, `planned`) and `rationale`.

## Checks
1. Stable, unique obligation and evidence identifiers.
2. Policy/standard source references and requirement text.
3. Evidence location/reference and named custodian.
4. Mapping references resolve to known records; duplicate pairs and empty mappings are surfaced.
5. Each applicable obligation has a mapping; not-applicable decisions require rationale.
6. Evidence records not linked to obligations are flagged.
7. Expiry metadata is parseable and has not passed the injected evaluation date.

## Interpretation and limits
- `BLOCKED`: one or more blocker-level structural or coverage defects.
- `REVIEW`: no blockers, but review findings remain.
- `PASS`: no findings.
The script evaluates register metadata and declared relationships only. It does not inspect evidence contents, establish authenticity, assess control effectiveness, or decide legal applicability. Human owners remain responsible for evidence sufficiency and applicability decisions.

## Usage
```sh
node scripts/phase345-governance-supplier-continuity-evidence-assurance-policy-standard-obligation-to-evidence-traceability-coverage-audit.mjs --input register.json
node scripts/phase345-governance-supplier-continuity-evidence-assurance-policy-standard-obligation-to-evidence-traceability-coverage-audit.mjs --self-test
```

Exit codes: `0` pass, `1` review, `2` blocked. Self-tests are included but were not run as part of this commit.

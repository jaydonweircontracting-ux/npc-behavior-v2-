# Phase233 — Governance Assurance Exception Portfolio Risk Aggregation and Concentration Audit

## Purpose
Read-only aggregation of active policy-exception exposure across the portfolio, by accountable owner and risk. Enforces aggregate caps and validates risk/owner linkage without changing exception status or accepting risk.

## Registers
Each JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Exceptions**: `items[]` with unique `exceptionId`, status, expiry, risk ID, accountable owner ID, non-negative numeric residual exposure, start timestamp, and approval reference/digest.
- **Risks**: `items[]` with unique `riskId`, risk statement, tier, and risk owner.
- **Owners**: `items[]` with unique `ownerId`.
- **Policy**: non-negative numeric `maxPortfolioExposure`, `maxOwnerExposure`, and `maxRiskExposure`.

Only ACTIVE exceptions contribute to aggregate exposure. All active records must be unexpired and linked to known risks and owners.

## Blocking controls
Missing/duplicate identifiers, invalid exposure or timestamps, expired active exceptions, missing approval evidence, unknown risk/owner links, incomplete risk statements, and portfolio, owner, or risk concentration caps being exceeded are blockers.

## CLI
```sh
node scripts/phase233-governance-exception-portfolio-risk-audit.mjs --self-test
node scripts/phase233-governance-exception-portfolio-risk-audit.mjs --check --exceptions data/exceptions.json --risks data/risks.json --owners data/owners.json --policy data/policy.json --now 2027-01-03T00:00:00Z --out reports/phase233.json
```
Paths are confined to the repository. Any issue or register error is a downstream stop condition.

## Verification boundary
The audit aggregates declared residual exposure; it does not independently quantify risk or replace formal risk acceptance. Syntax checks, self-tests, and independent review remain separate gates.

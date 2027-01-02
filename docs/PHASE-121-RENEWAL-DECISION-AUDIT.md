# Phase121 — Renewal Decision Evidence and Authorization Boundary Audit

## Purpose
Audit a human recommendation record against the exact Phase120 renewal-review handoff. Distinguish a recommendation from authority to change retention policy or execute renewal. This phase is evidence validation only.

## Inputs
- Phase120 report with `GOVERNANCE_RETENTION_RENEWAL_HANDOFF_READY`, zero failed checks, and no findings.
- Decision record bound to the exact SHA-256 of that report and matching handoff ID, policy ID, and renewal state.
- One or more of the defined recommendation values; renewal recommendations are only accepted when review is due or the retention period is expired.
- Distinct RETENTION_OWNER and INDEPENDENT_REVIEWER approvals, both matching the corresponding Phase120 reviewer identities and explicitly limited to `RECOMMENDATION_ONLY`.
- Explicit false values for policy-change authorization, renewal authorization/execution, archive mutation, deletion, production writes, runtime mutation, and execution.

## Run
```bash
node --check scripts/phase121-renewal-decision-audit.mjs
node scripts/phase121-renewal-decision-audit.mjs --self-test
node scripts/phase121-renewal-decision-audit.mjs --handoffReport artifacts/phase120/handoff-report.json --decision artifacts/phase121/renewal-decision.json --out artifacts/phase121/renewal-decision-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RENEWAL_RECOMMENDATION_AUDITED` or `GOVERNANCE_RENEWAL_RECOMMENDATION_BLOCKED`. An audited recommendation is not approval or authorization to change retention policy, renew retention, write or alter archives, delete evidence, deploy, or touch runtime systems. No such action is performed or enabled by this verifier.

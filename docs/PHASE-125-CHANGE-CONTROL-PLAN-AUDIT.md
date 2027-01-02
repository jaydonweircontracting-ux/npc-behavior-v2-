# Phase125 — Renewal Change-Control Plan Audit

## Purpose
Audit a proposed, bounded change-control plan against Phase124's verified human-authorization evidence. This phase checks planning, separation of duties, evidence preservation, and rollback documentation. It never performs the change or enables execution.

## Inputs
- Phase124 report with `GOVERNANCE_HUMAN_AUTHORIZATION_EVIDENCE_VERIFIED_NOT_EXECUTED`, clean findings, and exact SHA-256 binding.
- Matching authorization, packet, policy, and RETENTION_RENEWAL_ONLY scope.
- Distinct CHANGE_MANAGER and INDEPENDENT_CHANGE_REVIEWER attestations.
- A bounded future implementation window, documented rollback plan, and evidence-preservation plan.
- Explicit false execution, renewal, policy-change, archive-mutation, deletion, production-write, and runtime flags.

## Run
```bash
node --check scripts/phase125-change-control-plan-audit.mjs
node scripts/phase125-change-control-plan-audit.mjs --self-test
node scripts/phase125-change-control-plan-audit.mjs --authorizationReport artifacts/phase124/authorization-boundary-report.json --plan artifacts/phase125/change-control-plan.json --out artifacts/phase125/change-control-plan-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CHANGE_CONTROL_PLAN_READY_NOT_EXECUTED` or `GOVERNANCE_CHANGE_CONTROL_PLAN_BLOCKED`. READY means only that the plan record passed structural review. It is not an execution command or permission. Operational execution remains outside this pipeline and requires separate controls. No renewal, policy change, archive mutation, deletion, deployment, or runtime action is performed or enabled.

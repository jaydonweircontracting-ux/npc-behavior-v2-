# Phase157 — Governance Evidence Access Recertification and Revocation Readiness Audit

## Purpose
Audit whether every active evidence-access grant has a current, independently evidenced recertification decision. Validate proposed revocation or scope-restriction authority and rollback readiness without executing changes.

## Inputs
- Clean Phase156 authorization report and exact SHA-256 hashes for that report and the unchanged access register.
- Exactly one review decision for every active grant: RETAIN, PROPOSE_REVOCATION, or RESTRICT_SCOPE.
- Confirmed identity, business need, resource owner, and rechecked scopes for each decision.
- Retention authority for retained grants; change authority, proposal, and rollback evidence for proposed changes.
- Independent reviewers separate from all grant subjects and grant actors.
- Recent completion timestamp and explicit no-access-change/no-revocation/no-scope-change/no-notification/no-execution flags.

## Run
```bash
node --check scripts/phase157-evidence-access-recertification-audit.mjs
node scripts/phase157-evidence-access-recertification-audit.mjs --self-test
node scripts/phase157-evidence-access-recertification-audit.mjs --authorizationReport artifacts/phase156/evidence-access-authorization-report.json --accessRegister artifacts/phase156/evidence-access-register.json --recertification artifacts/phase157/evidence-access-recertification.json --out artifacts/phase157/evidence-access-recertification-report.json
```

## Boundary
A clean result verifies recertification and proposed-change evidence only. No grant is revoked, no scope is changed, no access-control system is touched, and no records, archives, notifications, production, or runtime state are modified.

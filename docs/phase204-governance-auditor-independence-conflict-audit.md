# Phase204 — Governance Auditor Independence and Conflict-of-Interest Audit

## Purpose
Verify separation of control ownership, evidence ownership, assessment, approval, and independent review. Detect conflicts, unauthorized delegations, expired exceptions, and missing declarations.

## Input contract
Schema version 1 requires a fresh read-only review. Five distinct role holders must be active and authorized. Each must have a timestamped conflict declaration affirming no conflict. Any conflict affecting a decision role must have documented resolution and recusal.

Delegations must be authorized, bounded, non-self-directed, and unexpired. Exceptions require a documented reason and scope, owner distinct from approver, approval reference, and future expiry. Omitted exceptions/delegations are blocked.

## Run
```bash
node --check scripts/phase204-governance-auditor-independence-conflict-audit.mjs
node scripts/phase204-governance-auditor-independence-conflict-audit.mjs --self-test
node scripts/phase204-governance-auditor-independence-conflict-audit.mjs --review <review.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid independence, role overlap, undeclared conflict, self-approval, expired delegation, omission, and mutation.

## Authority boundary
Success is `GOVERNANCE_INDEPENDENCE_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_INDEPENDENCE_BLOCKED`. The audit assesses evidence only; it does not assign roles, approve exceptions, revoke delegations, or mutate production/runtime state.

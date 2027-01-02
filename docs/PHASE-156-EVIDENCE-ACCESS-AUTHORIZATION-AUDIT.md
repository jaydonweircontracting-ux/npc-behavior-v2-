# Phase156 — Governance Evidence Access Authorization and Least-Privilege Audit

## Purpose
Verify that evidence access grants are attributable, approved, current, restricted to declared role scopes, and independently reviewed. This is a read-only audit; it does not grant, change, or revoke access.

## Inputs
- Clean Phase155 succession-readiness report, bound by its exact file SHA-256.
- Complete evidence access register with unique grant IDs and resource identities.
- For every grant: identity, role, resource, allowed and granted scopes, purpose, independent approval reference/hash, grant and expiry timestamps, requester/grantor/approver/resource-owner identities, and evidence reference/hash.
- At least two independent, attested reviewers who are not grant subjects, requesters, grantors, approvers, or resource owners.
- Review timestamp within 90 days and explicit no-change/no-revocation/no-notification/no-execution flags.

## Run
```bash
node --check scripts/phase156-evidence-access-authorization-audit.mjs
node scripts/phase156-evidence-access-authorization-audit.mjs --self-test
node scripts/phase156-evidence-access-authorization-audit.mjs --readinessReport artifacts/phase155/succession-readiness-report.json --accessRegister artifacts/phase156/evidence-access-register.json --out artifacts/phase156/evidence-access-authorization-report.json
```

## Boundary
A clean result verifies supplied authorization evidence only. It does not access protected resources, grant or revoke permissions, modify access-control systems, alter records or archives, send notifications, execute workloads, or change production/runtime state.

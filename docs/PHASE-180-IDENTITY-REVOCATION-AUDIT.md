# Phase180 — Identity Lifecycle Revocation Evidence Audit

## Purpose
Verify that terminated, expired or disabled identities have timely, independently verified credential revocation, session/token invalidation and denied access after revocation. This audit reads evidence only and never revokes identities or credentials.

## Inputs
- Clean, hash-bound Phase178 evidence-repository access report.
- Identity lifecycle register and event history.
- Revocation tickets, credential invalidation proofs, session/token invalidation records and post-revocation access attempts.
- Two independent reviewer attestations and explicit no-side-effect declarations.

## Required gates
1. Bind the clean Phase178 report and lifecycle register by exact SHA-256.
2. Require unique identity and lifecycle-event identifiers with valid timestamps and evidence.
3. Require every terminated, expired or disabled identity to have timely revocation proof within its stated SLA.
4. Require distinct executor/verifier identities, independent verifier attestation, credential invalidation evidence and complete session/token invalidation.
5. Require post-revocation access attempts to be denied and independently evidenced.
6. Reject orphaned or duplicate revocation proofs; active identities must not have revocation proofs.
7. Require two independent reviewers and explicit declarations that the audit did not revoke credentials, invalidate sessions/tokens, change identities or write production/runtime state.

## Run
```bash
node --check scripts/phase180-identity-revocation-audit.mjs
node scripts/phase180-identity-revocation-audit.mjs --self-test
node scripts/phase180-identity-revocation-audit.mjs \
  --accessReport artifacts/phase178/evidence-repository-access-report.json \
  --identityLifecycle artifacts/phase180/identity-lifecycle.json \
  --revocationEvidence artifacts/phase180/revocation-evidence.json \
  --out artifacts/phase180/identity-revocation-report.json
```

## Negative tests
The self-test blocks wrong Phase178 hash, missing revocation proof, late revocation, incomplete session invalidation, post-revocation access and mutation.

## Output and authority boundary
Clean output: `GOVERNANCE_IDENTITY_REVOCATION_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_IDENTITY_REVOCATION_BLOCKED`. The audit does not revoke identities or credentials, invalidate sessions/tokens, notify parties or write production/runtime state.

## Scope
Scripts and documentation only. Phase179 is an independently occupied approval-renewal readiness phase; this Phase180 audit therefore binds directly to the Phase178 access report rather than assuming a Phase179 dependency. No gameplay/runtime files or live identity controls are changed.

# Phase178 — Evidence Repository Access Governance Audit

## Purpose
Audit least-privilege access to retained assurance evidence, including identity lifecycle, multifactor authentication, independent access reviews, privileged-session safeguards and accountable handling of denied access. This is a read-only audit.

## Inputs
- Clean, hash-bound Phase177 evidence-retention report.
- Access policy with role-to-scope grants.
- Principal register with identity owner, authentication, privilege and grant-expiry data.
- Access events, per-principal access reviews, incident escalation evidence and independent audit attestations.

## Required gates
1. Bind the clean Phase177 report, access policy and principal register by exact SHA-256.
2. Require unique roles and principals; every grant must be within its role's allowed scopes.
3. Require enabled principals, enforced MFA, future grant expiry and no standing administrator grants.
4. Require one recent independent access review per principal.
5. Require every access event to be linked and evidenced; allowed events must match grants, while denied/blocked events require independent escalation evidence.
6. Require privileged access to be time-bounded and dual-approved by distinct independent approvers.
7. Require two independent reviewers and explicit no-mutation/no-revocation declarations.

## Run
```bash
node --check scripts/phase178-evidence-repository-access-audit.mjs
node scripts/phase178-evidence-repository-access-audit.mjs --self-test
node scripts/phase178-evidence-repository-access-audit.mjs \
  --retentionReport artifacts/phase177/assurance-evidence-retention-report.json \
  --accessPolicy artifacts/phase178/access-policy.json \
  --principalRegister artifacts/phase178/principal-register.json \
  --accessEvidence artifacts/phase178/access-evidence.json \
  --out artifacts/phase178/evidence-repository-access-report.json
```

## Negative tests
The self-test blocks a wrong Phase177 hash, excess scope, disabled MFA, missing access review, unreported denied access and grant mutation.

## Output and authority boundary
Clean output: `GOVERNANCE_EVIDENCE_REPOSITORY_ACCESS_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_EVIDENCE_REPOSITORY_ACCESS_BLOCKED`. The audit cannot change policy/grants, revoke sessions, send notifications or write production/runtime state.

## Scope
Scripts and documentation only. No gameplay/runtime files or live access controls are changed.

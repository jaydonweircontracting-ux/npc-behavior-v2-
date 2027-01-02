# Phase 164 — Recovery Governance Acceptance and Residual-Risk Audit

## Purpose
Audit the residual-risk register and governance acceptance record after Phase163 corrective-action closure sign-off. Verify that the acceptance is bound to the exact risk register, each residual risk has an accountable owner and implemented independently verified controls, no critical residual risk is accepted, any high residual risk has a current executive exception, and the acceptance is current and independently approved. This phase verifies evidence only; it does not accept risks or authorize recovery.

## Required gates
1. Exact SHA-256 binding to a clean Phase163 closure/sign-off report.
2. The acceptance record's residual-risk inventory exactly matches the separately supplied risk register; risk IDs are unique.
3. Every risk has a rationale, owner, implemented control evidence, independent control owner/verifier, current review date, future review date, and unexpired acceptance.
4. Critical residual risks are blocked. High residual risks require a documented, hash-bound, unexpired executive exception.
5. Governance acceptance explicitly covers the entire register, is bound to its exact SHA-256, and is signed within 90 days with a review cycle no longer than 90 days.
6. At least two independent, attested approvers who are not risk owners or control actors.
7. No risk acceptance, recovery authorization/execution, register mutation, notification, production write, or runtime mutation.

## Run
```bash
node --check scripts/phase164-recovery-governance-acceptance-residual-risk-audit.mjs
node scripts/phase164-recovery-governance-acceptance-residual-risk-audit.mjs --self-test
node scripts/phase164-recovery-governance-acceptance-residual-risk-audit.mjs --closureSignoffReport artifacts/phase163/corrective-action-closure-signoff-report.json --riskRegister artifacts/phase164/residual-risk-register.json --acceptanceRecord artifacts/phase164/recovery-governance-acceptance.json --out artifacts/phase164/recovery-governance-acceptance-report.json
```

## Result
A clean audit returns `GOVERNANCE_RECOVERY_RESIDUAL_RISK_ACCEPTANCE_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_RECOVERY_RESIDUAL_RISK_ACCEPTANCE_BLOCKED` with a non-zero exit code.

## Negative tests
The self-test verifies blocking for an incorrect Phase163 report hash, a critical residual risk, an unverified control, stale acceptance, a risk owner presented as an approver, an empty risk register, an omitted `riskRegister` input, and attempted recovery authorization.

# Phase 176 — Continuous Assurance Trend and Exception Aging Audit

## Purpose
Audit multiple independent assurance cycles for deteriorating control outcomes and verify that open exceptions are owned, time-bounded and escalated according to age and severity. This is read-only and does not alter evidence or exception records.

## Required gates
1. Exact SHA-256 binding to a clean Phase175 revalidation report, assurance history and exception register.
2. At least three unique, strictly chronological assurance cycles with complete test/failure counts and report hashes.
3. Any worsening failed-control count has a documented explanation, owner, future due date and hash-bound follow-up evidence.
4. Exceptions are uniquely identified, owned and supported by hash-bound evidence.
5. Open exceptions have valid age limits, future due dates/reviews and escalation ownership; high/critical items require escalation evidence.
6. Closed exceptions have independent resolution evidence and reviewer attestation.
7. Two independent reviewers attest to a recent read-only audit; no history/register mutation, notifications, execution, production writes or runtime mutation.

## Run
```bash
node --check scripts/phase176-continuous-assurance-trend-audit.mjs
node scripts/phase176-continuous-assurance-trend-audit.mjs --self-test
node scripts/phase176-continuous-assurance-trend-audit.mjs --revalidationReport artifacts/phase175/control-revalidation-report.json --assuranceHistory artifacts/phase176/assurance-history.json --exceptionRegister artifacts/phase176/exception-register.json --trendEvidence artifacts/phase176/trend-evidence.json --out artifacts/phase176/continuous-assurance-trend-report.json
```

## Result
A clean audit returns `GOVERNANCE_CONTINUOUS_ASSURANCE_TREND_VERIFIED_READ_ONLY`; any failed gate returns `GOVERNANCE_CONTINUOUS_ASSURANCE_TREND_BLOCKED`.

## Negative tests
The self-test blocks a wrong Phase175 hash, insufficient history, unexplained deterioration, an over-age exception and attempted mutation.

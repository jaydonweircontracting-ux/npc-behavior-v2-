# Phase 347 — Control Performance Monitoring, Testing Cadence, Results, and Retesting Audit

## Purpose
Read-only audit of supplier-continuity control monitoring and testing registers. It checks that controls have owners, defined monitoring and testing expectations, recorded test results, evidence references, and follow-up for failures.

## Input contract
JSON object containing:
- `controls`: `id`, `owner`, `monitoringMethod`, `testingFrequency`, `successCriteria`, optional `nextTestDue`.
- `tests`: `id`, `controlId`, `testedAt`, `result` (`pass`, `fail`, `inconclusive`, `not-tested`), `tester`, `evidenceRef`; failed tests should include `findingRef`, `remediationOwner`, and `retestDue`.

## Checks
1. Unique control and test identifiers; test-to-control references resolve.
2. Control ownership, monitoring method, testing cadence, and success criteria are recorded.
3. Next-test dates parse and overdue tests are flagged.
4. Test date, result vocabulary, tester, and evidence reference are present.
5. Failed tests link to findings and have remediation ownership and retest due dates.
6. The latest dated test for each control is identified; a latest result other than pass blocks the audit pending successful retest evidence.
7. Controls without test results are surfaced for review.

## Status and limitations
- `BLOCKED`: overdue testing, invalid structural references, failed tests without findings, or a latest test result that is not pass.
- `REVIEW`: incomplete monitoring/testing metadata or follow-up fields.
- `PASS`: no findings.
The script evaluates declared register metadata and dates only. It does not execute control tests, validate evidence contents, confirm operational effectiveness, or infer a testing frequency from policy. The latest-result rule is intentionally conservative; organizations should define accepted retest and exception handling in their approved methodology.

## Usage
```sh
node scripts/phase347-governance-supplier-continuity-evidence-assurance-control-performance-monitoring-testing-cadence-results-retesting-audit.mjs --input register.json
node scripts/phase347-governance-supplier-continuity-evidence-assurance-control-performance-monitoring-testing-cadence-results-retesting-audit.mjs --self-test
```

Exit codes: `0` pass, `1` review, `2` blocked. Self-tests are included but have not been run as part of this commit.

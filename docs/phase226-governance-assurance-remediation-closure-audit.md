# Phase226 — Governance Assurance Findings, Remediation Tracking and Closure Audit

## Purpose
Provide a read-only gate connecting failed assurance coverage to controlled findings, accountable corrective action, independent retesting, and evidence-backed closure. This phase adds no production/gameplay behavior and grants no authority to modify source registers.

## Inputs
All four JSON registers must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Findings**: `items[]` with `findingId`, `severity` (LOW/MEDIUM/HIGH/CRITICAL), `sourceRequirementId`, `sourceCoverageId`, `sourceEvidenceDigest`, `identifiedAt`, `ownerId`, and `status`. Closed findings also require `closureRef`, `closureDigest`, and `closedAt`. Accepted-risk findings require approval reference/digest and a future `riskAcceptanceExpiresAt`.
- **Remediation**: `items[]` keyed by `findingId`, with a distinct `ownerId`, `dueAt`, corrective `action`, `actionRef`, `actionDigest`, and status OPEN/IN_PROGRESS/IMPLEMENTED/CANCELLED.
- **Retests**: `items[]` keyed by `findingId`, with `reviewerId`, result, `testRef`, `testDigest`, `testedAt`, and the exact corrective-action reference and digest independently retested.
- **Policy**: `rules` keyed by severity. Optional `maxRemediationDays` limits the interval from identification to due date.

## Controls
- Every finding must have a unique ID and traceable source assurance requirement, coverage record, and valid evidence digest.
- Every finding must have one remediation record, with an accountable owner distinct from the finding owner, a valid deadline, and traceable action evidence.
- Overdue open/in-progress remediation is blocked. Severity policy deadlines are enforced when configured.
- An IMPLEMENTED remediation requires a passing independent retest. The retester must differ from both finding and remediation owners and must attest to the exact action reference/digest.
- CLOSED findings require implemented remediation, a passing independent retest performed no later than closure, and closure evidence.
- Accepted risk requires complete approval evidence and a non-expired acceptance window.
- Orphan remediation and retest records are reported as register errors.

## CLI
Run the self-test:
```sh
node scripts/phase226-governance-assurance-remediation-closure-audit.mjs --self-test
```

Evaluate registers:
```sh
node scripts/phase226-governance-assurance-remediation-closure-audit.mjs --check --findings data/findings.json --remediation data/remediation.json --retests data/retests.json --policy data/policy.json --now 2027-01-01T00:00:00Z --out reports/phase226.json
```

All paths are restricted to the repository. Output is a JSON decision report with per-finding issues. Exit status is not used as an authorization mechanism; downstream governance must treat any BLOCKED result or register error as a stop condition.

## Safety boundary and verification
This evaluator is read-only: it does not edit registers, approve risk, assign owners, execute remediation, or close findings. It is a governance evidence check, not proof that corrective action works outside the supplied attestations. Script syntax checks and self-tests must be run independently before marking implementation verified. Muse review is a separate verification status.

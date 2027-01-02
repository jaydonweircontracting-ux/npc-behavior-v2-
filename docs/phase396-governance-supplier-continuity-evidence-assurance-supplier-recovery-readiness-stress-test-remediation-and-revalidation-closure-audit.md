# Phase 396 — Stress-Test Remediation and Revalidation Closure

## Purpose
A deterministic, read-only metadata audit of remediation plans arising from stress-test findings. It checks action ownership and deadlines, completion evidence, revalidation records, residual exposure and closure authorization.

## Usage
`node <script> --input register.json [--output report.json]`
`node <script> --self-test`

The exported `evaluate(input, nowValue)` accepts an injected clock. The CLI clock can be overridden with `AUDIT_NOW`.

## Input model
Root arrays:
- `findings`: `id`, `scenarioId`, `resultId`, `severity`, `owner`, `status`, optional `closureReviewId`, `closedAt`, `closedBy`.
- `actions`: `id`, `findingId`, `owner`, `plan`, `dueAt`, `milestones`, `status`, optional `completedAt`, `completionEvidenceReference`.
- `reviews`: `id`, `findingId`, `reviewer`, `reviewedAt`, `evidenceReference`, `outcome` (`effective`, `partially_effective`, or `ineffective`), `approver`, `residualExposure`; ineffective reviews should include `reopenedAt`.

## Checks
1. Duplicate finding, action and review identifiers.
2. Finding-to-origin metadata and action-to-finding traceability.
3. Remediation plan, owner, milestones and due date.
4. Overdue open actions and closed-action completion evidence.
5. Revalidation reviewer, date, evidence and supported outcome.
6. Reviewer/owner equality as an independence warning only.
7. Residual exposure recording and closure approval metadata.
8. Findings closed without an effective linked revalidation are blocked.
9. Ineffective revalidation of a closed finding is blocked; reopening metadata is expected.

## Status and exit codes
- `PASS`: no programmed metadata issue.
- `REVIEW`: missing, incomplete or questionable governance metadata.
- `BLOCKED`: overdue open remediation, closure without effective revalidation, or ineffective revalidation while finding remains closed.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Interpretation limits
This audit does not implement remediation, rerun stress tests, inspect evidence contents, establish the validity of residual exposure estimates, or prove reviewer independence. Reviewer/owner comparison is a simple metadata signal and cannot establish organizational independence. Milestones are checked for presence, not completion quality. PASS means only that supplied records satisfy the programmed metadata checks.

## Safety and verification
The evaluator is read-only and makes no network calls. It writes a report only when an output path is explicitly supplied. Runtime/game files are outside scope. Included self-tests are **NOT RUN** unless executed during the current cycle. Commit and fetch-back confirmation do not imply Actions, Pages deployment or operational validation.

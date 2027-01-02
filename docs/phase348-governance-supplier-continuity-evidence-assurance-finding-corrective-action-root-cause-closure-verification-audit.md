# Phase 348 — Finding, Corrective Action, Root Cause, and Closure Verification Audit

## Purpose
Read-only assurance of findings and corrective-action records arising from supplier-continuity monitoring, testing, and evidence reviews.

## Input contract
JSON object containing:
- `findings`: `id`, `sourceRef`, `description`, `severity`, `status` (`open`, `in-progress`, `pending-verification`, `closed`, `accepted`), optional `closureEvidenceRef` and `acceptanceApprovalRef`.
- `correctiveActions`: `id`, `findingId`, `rootCause`, `actionDescription`, `owner`, `dueAt`, `status` (`planned`, `in-progress`, `completed`, `cancelled`), optional completion/effectiveness references and `effectivenessResult`.

## Checks
1. Finding and action identifiers are present and unique.
2. Findings have source, description, severity, and recognized lifecycle status.
3. Open findings link to at least one corrective action; action finding references resolve.
4. Corrective actions record root cause, action description, accountable owner, due date, and status.
5. Overdue actions are flagged unless completed.
6. Completed actions carry completion evidence and effectiveness verification; effectiveness must be explicitly recorded as effective to support closure.
7. Closed findings have closure evidence; accepted findings identify approval evidence.

## Status and limitations
- `BLOCKED`: structural identity/reference defects, open findings without actions, overdue actions, or missing evidence for declared closure/completion.
- `REVIEW`: incomplete analysis, acceptance, or effectiveness metadata.
- `PASS`: no findings.
The audit checks register metadata and cross-references only. It does not validate source evidence, independently confirm root cause, judge remediation quality, or establish that the corrective action worked. Closure and acceptance decisions remain subject to authorized human review.

## Usage
```sh
node scripts/phase348-governance-supplier-continuity-evidence-assurance-finding-corrective-action-root-cause-closure-verification-audit.mjs --input register.json
node scripts/phase348-governance-supplier-continuity-evidence-assurance-finding-corrective-action-root-cause-closure-verification-audit.mjs --self-test
```

Exit codes: `0` pass, `1` review, `2` blocked. Self-tests are included but have not been run as part of this commit.

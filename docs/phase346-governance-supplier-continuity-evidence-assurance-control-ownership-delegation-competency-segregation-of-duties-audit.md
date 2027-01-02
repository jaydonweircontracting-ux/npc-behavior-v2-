# Phase 346 — Control Ownership, Delegation, Competency, and Segregation-of-Duties Audit

## Purpose
Read-only review of supplier-continuity control accountability, delegated authority, competency records, and incompatible role assignments.

## Input
JSON object with:
- `controls`: `id`, `owner`, optional `ownerRole`, `delegated`, `delegate`, `delegationApprovedBy`, `delegationExpiresAt`, `requiredCompetencies` and `verifiedCompetencies` arrays, `competencyEvidenceRef`, `criticality`, `reviewer`, and `approver`.
- `roleAssignments`: optional array of `person`, `role`, and `controlId`.

## Checks
1. Unique control identifiers and accountable owner assignment.
2. Delegation includes a named delegate, approval reference, and parseable future expiry.
3. Required competencies are matched by verified entries and supported by a reference.
4. Critical controls identify reviewer and approver; owner/reviewer/approver conflicts are surfaced.
5. Common incompatible role pairs are checked: performer/approver, operator/reviewer, requester/approver, evidence-preparer/evidence-approver.

## Status and limitations
- `BLOCKED`: missing accountable owner, missing/duplicate control identity, or expired delegation.
- `REVIEW`: competency, delegation metadata, role conflict, or other assurance gaps.
- `PASS`: no findings.
Role and competency labels are compared as supplied. This is not an HR credential check, authority determination, or exhaustive SoD policy engine. Configure vocabulary and competency criteria to match the approved framework. The audit reads metadata only and does not modify records.

## Usage
```sh
node scripts/phase346-governance-supplier-continuity-evidence-assurance-control-ownership-delegation-competency-segregation-of-duties-audit.mjs --input register.json
node scripts/phase346-governance-supplier-continuity-evidence-assurance-control-ownership-delegation-competency-segregation-of-duties-audit.mjs --self-test
```

Exit codes: `0` pass, `1` review, `2` blocked. Self-tests are included but have not been executed as part of this commit.

# Phase 378 — Supplier Recovery Readiness Assurance Findings Dispute and Resolution Management

## Purpose

Provide a deterministic, read-only metadata audit for challenges to supplier recovery assurance findings, reviewer responses, adjudication records, appeals, and resolution actions. The utility checks traceability and process completeness; it does not decide whether a challenge is substantively correct.

## Input contract

Supply a UTF-8 JSON object with optional arrays:

- `assuranceFindings`: `id`, `reviewId`, `title`, `severity`, `status`, `raisedAt`, `owner`.
- `findingDisputes`: `id`, `findingId`, `raisedBy`, `raisedAt`, `challengeGrounds`, `challengedEvidenceRefs`, `requestedOutcome`, `status`, `resolutionDueAt`.
- `reviewerResponses`: `disputeId`, `responder`, `respondedAt`, `position`, `rationale`, `supportingEvidenceRefs`.
- `adjudications`: `disputeId`, `authority`, `decisionMaker`, `decidedAt`, `decision`, `rationale`, `decisionRecordRef`; amended decisions should include `amendedFindingRef`, upheld decisions should include `upheldFindingStatus`.
- `appeals`: `id`, `disputeId`, `appellant`, `raisedAt`, `grounds`, `status`, `appealAuthority`; decided appeals require `decision`, `decidedAt`, and `decisionRecordRef`.
- `resolutionActions`: `id`, `disputeId`, `description`, `owner`, `dueAt`, `status`; closed actions should include `closureEvidenceRef`.

Dates must be ISO-8601 strings. Identifiers are exact and case-sensitive. Terminal dispute statuses recognized by the audit are `resolved`, `withdrawn`, and `rejected`.

## Checks

1. Finding and dispute identifiers, required challenge metadata, and finding linkage.
2. Dispute deadlines and resolution status; resolved disputes require a linked adjudication with a decision record reference.
3. Reviewer response completeness and linkage to a known dispute.
4. Adjudication authority, decision-maker, rationale, chronology, and outcome-specific references.
5. Appeal linkage and completeness of decided appeal records.
6. Resolution action ownership, due dates, overdue detection, and closure evidence references.

## Results

- `PASS`: no metadata issues detected in the supplied register.
- `REVIEW`: non-blocking omissions or follow-up requirements exist.
- `BLOCKED`: blocker conditions exist, including broken references, invalid dates, unresolved overdue disputes/actions, or a resolved dispute without a decision record.

The report includes `readOnly: true`, `mutated: false`, issue codes and paths, counts, and open-dispute count. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, and 2 for CLI usage errors.

## Usage

```sh
node scripts/phase378-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-assurance-findings-dispute-and-resolution-management-audit.mjs --input register.json
node scripts/phase378-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-assurance-findings-dispute-and-resolution-management-audit.mjs --input register.json --output report.json
node scripts/phase378-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-assurance-findings-dispute-and-resolution-management-audit.mjs --self-test
```

## Limitations and governance boundary

The audit does not authenticate submitters, establish adjudicator independence or delegated authority, validate the content of challenged evidence, determine whether a finding is factually correct, enforce procedural fairness, or provide legal or contractual interpretation. Evidence references and decision-record references are strings only; their contents are not inspected. It does not automatically amend findings, suspend controls, or close remediation. Human governance owners must apply approved dispute procedures and retain the authoritative decision records. A PASS is metadata completeness only, not an assurance conclusion.

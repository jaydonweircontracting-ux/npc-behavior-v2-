# Phase277 — Governance Privacy Rights, Data Subject Requests and Consent Assurance Audit

## Purpose

Read-only review of a supplied privacy governance register covering individual rights requests, processing-purpose and lawful-basis records, retention references, consent lifecycle, privacy assessments, and privacy-incident notification decisions.

The audit does not identify individuals, contact requesters, execute deletion/export/correction, change consent state, or determine legal obligations. It does not connect to production systems.

## Run

```sh
node scripts/phase277-governance-privacy-rights-consent-assurance-audit.mjs --self-test
node scripts/phase277-governance-privacy-rights-consent-assurance-audit.mjs --input <register.json>
node scripts/phase277-governance-privacy-rights-consent-assurance-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `requests[]`: `id`, `requestType`, `status`, `receivedAt`, `owner`, `identityVerified`, optional `dueAt`, `completedAt`, `responseEvidenceRef`, `extensionApplied`, `extensionReason`, `extensionNotifiedAt`
- `processingActivities[]`: `id`, `purpose`, `lawfulBasis`, `dataCategories`, `retentionRuleRef`, optional `specialCategory`, `additionalConditionRef`, `thirdPartySharing`, `sharingAgreementRef`
- `consentRecords[]`: `id`, `purpose`, `capturedAt`, `consentRequired`, `granted`, `withdrawn`, `withdrawnAt`, `processingContinues`
- `privacyAssessments[]`: `id`, `owner`, `completedAt`, `highRisk`, `mitigationPlanRef`, `approvalRequired`, `approver`
- `privacyIncidents[]`: `id`, `detectedAt`, `owner`, `severity`, `notificationAssessmentRequired`, `notificationDecisionRef`, `status`, `closureEvidenceRef`

Use synthetic identifiers and evidence references. Do not include names, contact details, government identifiers, request contents, or other personal data in test fixtures.

## Checks

The audit flags missing/duplicate request identifiers, unclassified or unowned requests, missing receipt and identity-verification records, completed requests without response evidence, overdue open requests, incomplete extension records, processing activities without purpose/lawful-basis/data-category/retention records, missing additional conditions or sharing terms, incomplete consent records, required consent not granted, processing continuing after withdrawal, missing withdrawal timestamps, incomplete privacy assessments, missing high-risk mitigation or required approval, and incomplete privacy-incident intake, notification-decision, or closure evidence.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that the supplied register passed these programmed checks. It does not establish legal compliance, determine the applicable response deadline, or prove that a request was fulfilled correctly.

The self-test includes clean and negative fixtures and must be executed separately before claiming test success. No production personal data or runtime/game files are accessed or modified.

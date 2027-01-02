# Phase264 — Governance Evidence Retention, Records Lifecycle, Legal Hold and Secure Disposal Assurance Audit

## Purpose

Provide a read-only audit of an evidence register's retention schedule, lifecycle ownership, legal-hold traceability and disposal authorization. This is an assurance aid, not a records-management system or legal determination.

## Files

- \`scripts/phase264-governance-evidence-retention-legal-hold-audit.mjs\`
- \`docs/phase264-governance-evidence-retention-legal-hold-audit.md\`

## Input

The JSON document must contain a top-level \`records\` array. Each record may contain:

- \`evidenceId\`: unique non-empty identifier.
- \`classification\`: evidence classification label.
- \`owner\`: accountable lifecycle owner.
- \`retention\`: \`periodDays\` (non-negative integer), \`startDate\`, \`expiryDate\`, and optional \`reviewDueDate\`, all dates in \`YYYY-MM-DD\`.
- \`legalHolds\`: array of hold records with \`holdId\`, \`placedAt\`, and optional \`releasedAt\`. A hold without a release date is treated as active.
- \`disposal\`: optional object. Supported statuses are \`disposed\`, \`pending\`, and \`not_applicable\`. A completed disposal requires \`approvedBy\`, \`approvalDate\`, \`recordId\`, \`method\`, and \`disposedAt\`.

The expiry calculation is inclusive of the supplied start date plus \`periodDays\`; organizations must align this convention with their approved policy before relying on the result. The evaluator does not infer policy-specific retention periods from classification labels.

## Run

From the repository root:

\`\`\`sh
node scripts/phase264-governance-evidence-retention-legal-hold-audit.mjs --self-test
node scripts/phase264-governance-evidence-retention-legal-hold-audit.mjs --input path/to/evidence-register.json
node scripts/phase264-governance-evidence-retention-legal-hold-audit.mjs --input path/to/evidence-register.json --output path/to/retention-audit.json
\`\`\`

Input and output paths are confined to the repository root. The evaluator itself does not modify the source register.

## Checks

- Missing and duplicate evidence identifiers.
- Missing classification and lifecycle owner.
- Invalid retention periods, start dates, expiry dates and review dates.
- Expiry-date mismatch against the supplied period and start date.
- Overdue retention review.
- Missing legal-hold identifiers or invalid hold chronology.
- Disposal while a legal hold remains active.
- Missing disposal authorization and evidence record fields.
- Disposal before recorded retention expiry or approval after disposal.
- Pending disposal while evidence remains on legal hold.

## Result and exit codes

The JSON report includes \`schemaVersion: 1\`, \`readOnly: true\`, \`mutated: false\`, status, evaluated date, record count, severity counts and issue details.

- \`PASS\`: no findings.
- \`REVIEW\`: findings exist but none are high or critical.
- \`BLOCKED\`: at least one high or critical finding.
- Exit \`0\`: PASS or REVIEW.
- Exit \`1\`: BLOCKED.
- Exit \`2\`: invalid invocation, input, or path.

## Assurance boundary

This script checks only the fields supplied in the register. It cannot establish whether a retention schedule is legally sufficient, whether a hold is complete across all repositories, whether an approver had actual delegated authority, whether disposal was secure, or whether source records are authentic. Validate policy, jurisdictional requirements, legal instructions, access controls, backups and disposal evidence with accountable records/legal/security owners. No evidence is deleted, altered or transmitted by this audit.

# Phase270 — Governance Decision Rationale and Escalation Traceability Audit

## Purpose
Read-only validation that governance decisions have a traceable subject, accountable decision-maker, documented rationale, policy reference, and correctly handled escalation when required.

## Input
UTF-8 JSON containing:
- `decisions`: records with unique `id`, `subjectRef`, `outcome` (approved, rejected, deferred), `decisionMaker`, `rationale`, `policyRef`, `decidedAt`, and boolean `escalationRequired`.
- `escalations`: records with unique `id`, `decisionId`, `raisedBy`, `escalatedTo`, `raisedAt`, optional `resolvedAt`, and `resolution` when resolved.

A decision marked as requiring escalation must have exactly one linked escalation. Escalation must be raised before the decision, routed to someone other than the decision-maker, and resolved before a final approved/rejected decision. A deferred decision may retain an unresolved escalation.

## Run
```sh
node scripts/phase270-governance-decision-escalation-audit.mjs --self-test
node scripts/phase270-governance-decision-escalation-audit.mjs --input docs/fixtures/decision-escalation-register.json
```

The report is written to stdout. The input path is restricted to the repository root.

## Checks
- required arrays and unique decision/escalation identifiers;
- escalation-to-decision referential integrity;
- subject, outcome, decision-maker, rationale, and policy reference;
- explicit escalation requirement and one-to-one linkage;
- escalation raiser and recipient presence;
- recipient separation from the decision-maker;
- escalation raised/resolved chronology relative to the decision;
- resolution evidence for final decisions.

## Status and exit codes
`PASS` means no blocker-level issue; warnings may remain. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
This audit validates declared decision and escalation records. It does not authenticate decision-makers, establish the substantive correctness of a decision, prove that escalation occurred, or enforce a policy workflow. No network, deployment, or source-register mutation occurs.

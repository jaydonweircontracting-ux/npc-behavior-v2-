# Phase274 — Security Exception Notification and Escalation Evidence Audit

## Purpose
Audit the evidence trail for exception notifications, delivery outcomes, and overdue escalation. This complements Phase272's approval/lifecycle checks and Phase273's monitoring/expiry evidence.

## Input
JSON object containing `exceptions` and `notifications` arrays. Notification records identify an exception, recipient role, notice type, delivery status, send timestamp, and (for successful delivery) a delivery evidence reference. Failed notices require a failure reason; overdue escalations require a reason and escalation target.

## Checks
- Unique notification identifiers and valid exception references.
- Allowed recipient roles, notice types, and delivery states.
- Required send timestamps and delivery/failure evidence.
- Approved exceptions have notification coverage.
- Expiry warnings and overdue escalations are checked against the runtime date.

## Run
```sh
node scripts/phase274-governance-security-notification-audit.mjs --self-test
node scripts/phase274-governance-security-notification-audit.mjs --input path/to/register.json
```

## Assurance boundary
Read-only structural validation only. The script does not send notifications, verify mailbox delivery, contact escalation recipients, or change exception status. Delivery evidence references are not independently authenticated. The expiry warning coverage check is a warning where the exception is already expired; overdue escalation coverage is a blocker.

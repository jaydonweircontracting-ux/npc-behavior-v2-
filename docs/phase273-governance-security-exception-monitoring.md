# Phase273 — Security Exception Monitoring and Expiry Enforcement Evidence

## Purpose
Provide a read-only evidence audit for ongoing monitoring of approved security exceptions. Phase272 validates the approval/lifecycle record; this phase checks whether approved exceptions have monitoring evidence, periodic review evidence, and post-expiry enforcement evidence.

## Input
JSON object:
- `exceptions`: records with `id`, `status`, and for approved records `owner`, `expiresAt`, and `reviewDueAt`.
- `monitoringEvents`: records with unique `id`, linked `exceptionId`, `observedAt`, `reviewer`, `evidenceRef`, and `eventType`.

Supported event types: `reviewed`, `expiry_notice`, `revoked`, `closed`, `exception`.

## Enforcement
The audit blocks malformed or duplicate identifiers, invalid statuses, unlinked events, missing reviewer/evidence/timestamps, approved exceptions without monitoring, overdue review dates without a qualifying review, and past-expiry exceptions without a post-expiry notice or closure/revocation event.

## Run
```sh
node scripts/phase273-governance-security-exception-monitoring.mjs --self-test
node scripts/phase273-governance-security-exception-monitoring.mjs --input path/to/register.json
```

## Assurance boundary
This is a static evidence validator. It does not query ticketing systems, send notifications, revoke access, alter exception records, or establish that referenced evidence is authentic. Date checks use the runtime clock; provide normalized ISO-8601 timestamps. A passing result means only that the supplied records satisfy these structural and chronology checks.

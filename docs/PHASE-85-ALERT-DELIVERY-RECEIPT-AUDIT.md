# Phase85 — Alert Delivery Receipt Audit

## Purpose

Audit a claimed notification delivery against an exact Phase84 prepared alert plan and a separate, current authorization. Verify the fingerprint, recipient group, provider receipt, delivery timestamp and evidence hashes.

## Inputs

- Phase84 plan with status `ALERT_PLAN_READY`, `PREPARED_NOT_SENT` and `notificationSent: false`.
- Separate authorization with `decision: "AUTHORIZE_ALERT_DELIVERY"`, explicit authorizer, exact plan SHA-256/fingerprint and validity window no longer than 24 hours.
- Delivery receipt with delivered flag, provider, provider message ID, recipient group, operator and timestamp.
- SHA-256 hashes for message content, provider receipt and delivery log.

## Run

```bash
node --check scripts/phase85-alert-delivery-receipt-audit.mjs
node scripts/phase85-alert-delivery-receipt-audit.mjs --self-test
node scripts/phase85-alert-delivery-receipt-audit.mjs \
  --plan artifacts/phase84/alert-plan.json \
  --authorization artifacts/phase85/delivery-authorization.json \
  --receipt artifacts/phase85/delivery-receipt.json \
  --out artifacts/phase85/delivery-audit.json
```

Accepted status: `ALERT_DELIVERY_RECEIPT_AUDITED`. Rejected or incomplete receipts return `ALERT_DELIVERY_RECEIPT_REJECTED`.

## Authority boundary

Phase85 inspects supplied evidence only. It does not send messages, connect to a notification provider, create tickets, authorize rollback, deploy, roll back, mutate runtime, commit or merge. A passing receipt audit proves only that the supplied receipt matches the supplied authorization and plan; it does not independently query the provider.

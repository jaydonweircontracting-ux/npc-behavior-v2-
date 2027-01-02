# Phase 40 — Control-trace auditor handoff

Builds on the Phase39 F/R0/R10/R10-sham/R10-reset-control protocol.

The Phase40 auditor consumes the Phase39 experiment artifact and Phase38 reviewed inventory. It verifies three replicates per arm, raw/served identity, zero page errors and unhandled rejections, and per-symbol reviewed reset/write-site evidence. It then orders first-write events by simulated minute and mutation sequence and surfaces the earliest repeated-symbol signature mismatch.

Run:
- node --check scripts/phase40-control-trace-auditor.mjs
- node scripts/phase40-control-trace-auditor.mjs --self-test
- node scripts/phase40-control-trace-auditor.mjs --input artifacts/phase39-reset-control-experiment.json

A validated trace is not causal proof. The report deliberately stops at TRACE_VALIDATED_NOT_CAUSAL until the exact symbol, owner scope, write site, reset omission and minimal correction are demonstrated. Missing arms, replicates, inventory review or identity evidence remain PARTIAL_UNVERIFIABLE.

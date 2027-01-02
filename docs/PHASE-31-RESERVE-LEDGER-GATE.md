# Phase 31 — Reserve Ledger Instrumentation & Hard-Floor Gate

**Owner:** main runtime lane for instrumentation in `index.html`; assistant owns this auditor and specification. Do not ship a reserve behavior change as part of instrumentation.

## Objective

Turn the #1158 reserve cliff from an aggregate symptom into a complete, reconcilable causal ledger. The current Phase 30 report establishes plausible sinks and sources but cannot attribute the first zero without per-write evidence.

## Required runtime contract

Route every mutation of `stockpile.Berries`, `stockpile.Bread`, and `stockpile.Meat` through one helper (or equivalent audited boundary):

`reserveDelta(reason, item, signedUnits, actorId, phase)`

Each event must capture:
- monotonic sequence number and exact `totalGameMins`;
- item, reason, signed delta, before and after;
- actor/entity ID or null, phase/cohort, caller symbol;
- run ID and whether the write occurred during yearfast;
- source/sink classification and optional linked service/audit ID.

Do not change call order, amount, item selection, RNG use, scheduler cadence, save payload, or gameplay semantics merely to add logging. The ledger is diagnostic and excluded from deterministic state/save payload unless explicitly approved.

## Mandatory writer inventory

Search all direct writes and compound operators for the three reserve items, including dynamic-key writes. Instrument and enumerate:
- child reserve meal and adult bulk meal;
- GOAP meal/consume paths and carried inventory transfers;
- berry harvesting and surplus deposits;
- farm harvest, wheat conversion and stored inventory deposits;
- market restock/merchant transfer;
- decay/spoilage or any other removal;
- load/restore and any reproduction/birth path that changes food.

The inventory is complete only when static search and runtime counters reconcile: direct uninstrumented writes = 0.

## Auditor

`scripts/phase31-reserve-ledger-auditor.mjs` validates a JSON event stream:
```sh
node scripts/phase31-reserve-ledger-auditor.mjs --self-test
node scripts/phase31-reserve-ledger-auditor.mjs --input artifacts/phase31-reserve-ledger.json
```

Input shape:
```json
{
  "initialBalances":{"Berries":120,"Bread":30,"Meat":0},
  "events":[
    {"sequence":1,"minute":120,"item":"Berries","delta":-1,"before":120,"after":119,"reason":"childReserveFood","actorId":17,"phase":"survival"}
  ],
  "finalBalances":{"Berries":119,"Bread":30,"Meat":0}
}
```

The auditor checks monotonic unique sequence, per-item before/after continuity, delta arithmetic, negative balances, final reconciliation, and observed minimum. Missing ledger events are not detectable from the ledger alone; the runtime owner must separately prove every writer is instrumented.

## Acceptance

1. Event stream covers every stockpile mutation; static writer inventory has no uninstrumented writer.
2. Start + deposits − withdrawals equals exact final balances, per item and aggregate.
3. No negative item or aggregate balance; no missing/duplicate sequence; no unexplained delta.
4. Capture first-zero event and the exact preceding withdrawals and subsequent recovery deposits.
5. The hard-floor gate is explicit: proposed default is reserve >0 at all times. If product design chooses a different floor, record the exact value and why; do not silently call a zero reserve safe.
6. Re-run +1/+10/+100 and deterministic A/B ×2. Compare outcomes to the same served baseline; ledger must not alter simulation state or RNG.
7. Preserve child service-before-drain and all existing yearfast service-order assertions.

## Sequence

1. Commander adds no-op-equivalent write instrumentation and exhaustive writer inventory.
2. Muse runs same seed +1 year first; auditor proves reconciliation and first trough cause.
3. Repair only the proven sink/source imbalance, if needed, in a separate runtime commit.
4. Re-run +1, then +10, then +100 and determinism ×2. Do not combine instrumentation and gameplay tuning in one acceptance claim.

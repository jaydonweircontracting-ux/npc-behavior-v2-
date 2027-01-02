# Phase 33 — Causal Event Correlator

**Scope:** assistant-owned scripts/docs only. Muse captures evidence; commander owns runtime instrumentation and any \`index.html\` changes. No gameplay changes are made here.

## Purpose

Phase29 identifies literal A/B state differences. Phase32 specifies complete snapshots and mutation telemetry. Phase33 correlates them to identify the earliest A/B writer difference, compares upstream RNG/scheduler/actor/save-load ordering, and emits a minimal commander repair target. It also analyzes the reserve first-zero event, preceding withdrawals and subsequent recovery deposits.

## Identity is a hard gate

The capture must include \`identity\` fields:
- \`status: "PASS"\` or \`identityPass: true\`;
- \`expectedBuild\`, \`servedBuild\`;
- \`expectedIndexBlob\`, \`servedIndexBlob\`;
- \`rawServedLabel\`, \`headerLabel\`, \`menuLabel\`;
- \`pageErrors: []\`.

The correlator independently checks these values. Missing values, stale #1157 labels, mismatched blobs/builds or page errors reject the capture. A failed identity produces \`IDENTITY_REJECTED\`; it cannot produce a determinism repair attribution.

## Mutation event schema

Each A/B event should include:
\`\`\`json
{
  "run":"A",
  "minute":1440,
  "sequence":18,
  "path":"people[0].food",
  "before":4,
  "after":3,
  "operation":"decrement",
  "callsite":"eatMeal",
  "actorId":7,
  "phase":"needs",
  "rngStream":"food",
  "rngStateBefore":"...",
  "rngStateAfter":"...",
  "rngDrawCount":18,
  "dueMinute":1440,
  "cohortIndex":2,
  "actorOrder":4,
  "serializationBoundary":null
}
\`\`\`

Capture ordered events for both runs, not just events for the final changed field. Record the first global event-order difference. For RNG calls, scheduler events and serialization events, use the same \`run\`, minute and sequence convention. At save/load boundaries include pre-save state digest, serialized payload digest, post-load state digest and stage.

## Correlation rules

For every Phase29 \`changedPaths[]\` entry:
1. Match exact \`path\` events and explicit \`pathPrefix\` writer coverage.
2. Sort A and B events by simulation minute then sequence.
3. Find the earliest event signature that differs: minute, sequence, phase, actor, before/after, operation, callsite, RNG stream/state/draw, due time, cohort or actor order.
4. Compare the global mutation stream and independent RNG, scheduler and serialization streams.
5. Emit the earliest evidenced event as a candidate, not proof beyond the captured event coverage.
6. If there is no matching event, report \`NO_MATCHING_WRITE_EVIDENCE\`; do not guess from a field name.

The commander repair is deliberately minimal: inspect the two callsites and repair only the earliest proven causal edge. Preserve RNG draw count/order, scheduler cadence, actor ordering, service-before-drain behavior and save schema unless the evidence isolates that exact boundary. Add an event-level same-seed regression fixture.

## Reserve first-zero analysis

Pass the Phase31 ledger or embed \`reserveLedger\` in the capture. A ledger run contains:
- \`initialBalances\`, \`finalBalances\`;
- ordered item-level \`events[]\` with \`sequence\`, \`minute\`, \`item\`, \`delta\`, \`before\`, \`after\`, \`reason\`, \`callsite\`, actor and phase;
- exhaustive \`writerInventory[]\` with \`instrumented: true\` for every static writer.

The report finds the first aggregate reserve zero, withdrawals before it and the zero-causing withdrawal itself, deposits after it, subsequent withdrawals, first-zero callsite and recovery callsites. It refuses RECONCILED unless writerInventoryComplete is explicitly true. The report is only complete when final balances reconcile and the writer inventory is exhaustive. A partial event stream cannot prove the actual trough cause.

## Run

\`\`\`sh
node scripts/phase33-causal-event-correlator.mjs --self-test
node scripts/phase33-causal-event-correlator.mjs \\
  --localization artifacts/phase29-determinism-localization.json \\
  --capture artifacts/phase32-capture.json \\
  --ledger artifacts/phase31-reserve-ledger.json
\`\`\`

Output: \`artifacts/phase33-causal-correlation.json\`. Exit 0 means the identity gate passed and changed paths were correlated; it does not mean a gameplay repair has passed. Exit 2 means evidence is incomplete or identity was rejected.

## Acceptance

- Exact same served identity and no page errors.
- Full A/B snapshots and all mutation streams from the same seed/horizon.
- First changed field linked to earliest A/B writer event or explicitly unresolved.
- RNG, scheduler, actor order and save/load comparisons retained.
- Reserve first-zero event, all withdrawals through the zero-causing write, recovery deposits and final balance reconciliation reported.
- No source attribution based solely on field-name heuristics.
- Commander receives one minimal repair target plus a reproducible regression fixture.

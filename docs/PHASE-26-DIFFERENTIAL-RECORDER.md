# Phase 26 — Differential failure recorder

`scripts/phase26-differential-recorder.mjs` is the next-cycle diagnostic companion to the live gate evaluator. It does not edit the simulation or infer missing events. It compares two captured run snapshots, surfaces the first changed person/property, groups reproduction-term rejection reasons, and separates repeated dialogue by interruption status, topic, participant pair, and speaker.

## Run

```sh
node scripts/phase26-differential-recorder.mjs --input artifacts/phase26-diff-input.json --out artifacts/phase26-diff-report.json
```

## Input contract

```json
{
  "build": 1158,
  "url": "https://…/",
  "seed": 73421,
  "runA": {
    "hash": "hash-a",
    "state": {"people": [{"id": 1, "age": 30, "food": 8}]}
  },
  "runB": {
    "hash": "hash-b",
    "state": {"people": [{"id": 1, "age": 30, "food": 7}]}
  },
  "reproduction": {
    "ledger": {"conceptions": 3, "births": 0},
    "termAttempts": [
      {"pregnancyId": "p1", "reason": "reservePerPerson"},
      {"pregnancyId": "p2", "reason": "spawnUnavailable"}
    ]
  },
  "dialogue": {
    "realtime": [
      {"a": "Avery", "b": "Morgan", "topic": "food", "interrupted": false,
       "lines": [{"speaker": "Avery", "text": "Hello there."}]}
    ],
    "skip": []
  }
}
```

The values above are illustrative only. The recorder:
- compares people by stable `id` (falling back to name) and reports added/removed/changed people;
- compares all other top-level snapshot fields independently;
- emits the first divergence and complete per-person changed-property list;
- aggregates pregnancy term rejection reasons and spawn failures when those events are present;
- groups exact repeated dialogue lines by `interrupted`, topic, sorted participant pair, and speaker;
- reports missing evidence explicitly through empty collections and limitation notes.

For determinism, Muse should export both the full saved-state snapshots (or the `people` and other top-level state fields) and each run's complete hash. For reproduction, export one event for every pregnancy term attempt with a reason code: `unhealthyAdults`, `reservePerPerson`, `capacity`, `budget`, or `spawnUnavailable`. For dialogue, export the actual conversation objects returned by `window.__conversationLog()` separately for realtime and accelerated runs.

This is diagnostic tooling only. It cannot determine which reproduction gate should be relaxed, and it must not be used to bypass survival, family, or world-state rules.

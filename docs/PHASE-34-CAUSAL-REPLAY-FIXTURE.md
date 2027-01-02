# Phase 34 — Minimal Causal Replay Fixture

**Owner:** assistant-owned fixture generator; Muse owns execution against served build; commander owns runtime repair.

Phase34 converts Phase33's earliest evidenced event into a small, identity-pinned regression artifact. It does not run the simulation or modify the game.

## Run

\`\`\`sh
node scripts/phase34-replay-fixture.mjs --self-test
node scripts/phase34-replay-fixture.mjs \\
  --correlation artifacts/phase33-causal-correlation.json \\
  --capture artifacts/phase32-capture.json
\`\`\`

Output: \`artifacts/phase34-minimal-replay-fixture.json\`.

## Requirements

- Phase33 identity must be PASS. A stale raw-served label, mismatched build/blob, missing identity field or page error rejects fixture creation.
- Both full A/B snapshots must exist.
- Seed, build and simulation horizon must be retained.
- The earliest causal event and target field's A/B values are copied into the fixture.
- Nearby RNG, scheduler and serialization checkpoints are retained for the same simulation-minute neighborhood.
- The output explicitly says \`FIXTURE_READY_NOT_REPLAYED\`; only Muse's actual replay can promote it to tested evidence.

## Commander use

Use the fixture before and after the smallest repair. Reproduce the same first divergent event, then prove that the repaired A/B run has matching full-state snapshots and hashes. Do not weaken the fixture by changing seed, horizon, browser/runtime, reset order or probe order.

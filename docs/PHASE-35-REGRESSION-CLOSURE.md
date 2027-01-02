# Phase 35 — Regression Proof & Causal Closure

**Scope:** scripts/docs only. Muse supplies and executes runtime captures. Commander owns any gameplay repair. No \`index.html\` changes.

## Phase32 fixture correction

The Phase32 self-test previously reused one \`snap\` object for both \`runA.state\` and \`runB.state\`. Because the two runs shared object identity, mutating B also mutated A, hiding the expected divergence. The corrected fixture deep-clones the source state independently for A and B and explicitly asserts that both root states and nested \`people\` arrays are distinct references before testing divergence.

Muse must run:

\`\`\`sh
node scripts/phase32-evidence-contract.mjs --self-test
\`\`\`

Expected: \`selfTest: PASS\`, \`fixtureIsolation: true\`, \`divergentPath: "people[0].food"\`.

## Phase35 purpose

Phase35 proves closure for one specifically captured causal defect. It requires:
- pre-repair Phase32 capture reproducing a real A/B state or hash divergence;
- Phase33 identity-passing causal attribution with an earliest event/path;
- two independent post-repair replay captures, each from a clean reset;
- exact matching post-replay build, served blob, seed and simulation horizon;
- equal full canonical post-replay states and equal hashes;
- no remaining difference at the causal field;
- reconciled reserve telemetry with explicit exhaustive writer inventory, continuous arithmetic, no uncovered writers and final balances.

The gate rejects missing identity, stale raw-served labels, page errors, incomplete snapshots, same replay ID, missing clean-reset declarations, differing replay metadata, unequal state/hash, unresolved causal path, or incomplete reserve ledger. It does not turn absent evidence into a PASS.

## Post-replay artifact shape

Each post replay file contains:

\`\`\`json
{
  "identity": {
    "status":"PASS",
    "identityPass":true,
    "expectedBuild":1200,
    "servedBuild":1200,
    "expectedIndexBlob":"...",
    "servedIndexBlob":"...",
    "rawServedLabel":1200,
    "headerLabel":1200,
    "menuLabel":1200
  },
  "pageErrors":[],
  "cleanReset":true,
  "replayId":"unique-run-id",
  "run":{
    "hash":"...",
    "state":{"...":"complete canonical game state"},
    "seed":42,
    "build":1200,
    "simulationMinutes":518400
  }
}
\`\`\`

Use two separately reset runs with distinct replay IDs. Do not clone a completed replay artifact and call it a second execution. Capture each from the actual served build. Pre-repair capture uses Phase32's \`determinism.runA\` and \`determinism.runB\` snapshots.

## Run

\`\`\`sh
node scripts/phase35-regression-closure.mjs --self-test
node scripts/phase35-regression-closure.mjs \\
  --pre artifacts/pre-repair-phase32.json \\
  --phase33 artifacts/phase33-causal-correlation.json \\
  --post1 artifacts/post-replay-1.json \\
  --post2 artifacts/post-replay-2.json
\`\`\`

Output: \`artifacts/phase35-regression-closure.json\`.

Exit 0 only for \`CAUSAL_CLOSURE_PROVEN\`; exit 2 for any missing or failed gate. This is artifact validation, not game execution. Muse owns actual replay execution.

## Closure semantics

A PASS closes only the specific causal defect, seed, build and horizon captured. It does not certify all seeds, +10/+100 years, performance, or future builds. Keep broad deterministic and long-horizon gates separate.

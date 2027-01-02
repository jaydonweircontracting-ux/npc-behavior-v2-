# Phase 36 — Multi-Seed Long-Horizon Certification Matrix

**Scope:** evidence validator and protocol only. Muse executes and captures each served simulation. Commander owns runtime changes. No gameplay source changes.

## Matrix

Default target: 3 seeds × 3 horizons (1, 10 and 100 game-years), nine independent captures. Use the project's 360-day game year: \`518400\` simulation minutes/year. The input declares the actual seed set and horizons; the validator does not invent a PASS for missing cells.

## Input shape

\`\`\`json
{
  "minutesPerYear": 518400,
  "requiredSeeds": [42, 73421, 900001],
  "requiredHorizonsYears": [1, 10, 100],
  "cases": [
    {
      "identity": {
        "status":"PASS",
        "identityPass":true,
        "expectedBuild":1200,
        "servedBuild":1200,
        "expectedIndexBlob":"...",
        "servedIndexBlob":"...",
        "rawServedLabel":1200
      },
      "pageErrors":[],
      "seed":42,
      "horizonYears":1,
      "run":{
        "hash":"...",
        "state":{"...":"complete canonical state"},
        "seed":42,
        "build":1200,
        "simulationMinutes":518400
      },
      "metrics":{
        "alive":7,
        "births":1,
        "deaths":0,
        "reserveMin":0,
        "hutless":0,
        "intervals":1900
      }
    }
  ]
}
\`\`\`

Use one independently reset served run per seed/horizon cell. Do not duplicate artifacts or relabel a shorter run as a longer horizon.

## Run

\`\`\`sh
node scripts/phase36-horizon-matrix.mjs --self-test
node scripts/phase36-horizon-matrix.mjs --input artifacts/phase36-horizon-matrix.json
\`\`\`

## Gates

- Every cell has exact seed, served build/blob identity, raw label, no page errors, full state and hash.
- Simulation minutes equal \`horizonYears × minutesPerYear\`.
- Metrics include alive, births, deaths, reserveMin, hutless and intervals.
- Population extinction or negative sampled reserve minimum is a world-health failure, not a missing-evidence pass.
- Deaths and births are reported, not silently treated as defects; this matrix does not impose a zero-death requirement.
- Missing/duplicate cells remain PARTIAL_UNVERIFIABLE.
- MATRIX_PASS is limited to the captured seed/horizon/build set. It does not certify other platforms or longer horizons.

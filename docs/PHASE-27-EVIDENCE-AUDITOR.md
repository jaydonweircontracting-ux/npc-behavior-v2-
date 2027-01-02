# Phase 27 — independent Phase 26 evidence auditor

This cycle adds an independent acceptance audit for the Phase 26 orchestrator's JSON report and normalized Muse evidence bundle. It is intentionally separate from the collection code: the auditor reads artifacts only and cannot trigger a simulation.

## Run

\`\`\`sh
node scripts/phase26-evidence-auditor.mjs --report artifacts/phase26-orchestrator-report.json --evidence artifacts/phase26-muse-evidence.json --out artifacts/phase26-independent-audit.json
\`\`\`

Run the built-in synthetic contract fixture:

\`\`\`sh
node scripts/phase26-evidence-auditor.mjs --self-test
\`\`\`

## Acceptance gates

- Served identity: HTML and godmode factory Git blob SHA values must both match the served manifest, and header/menu labels must match the build.
- Runtime errors: no captured pageerrors.
- Exact horizons: +1/+10/+100 runs must complete their exact requested game-minute advances.
- Reproduction: +10 and +100 evidence must include exact runs, at least one conception and one successful birth.
- Dialogue: realtime and skip transcripts must include nonzero line counts, at least 50% unique lines, and complete zero-failure turn/direction checks.
- Determinism: two actual run hashes must match, with peopleDiff=0 and fieldDiff=0.

Every gate is one of PASS, FAIL, or NOT_RUN. Missing fields are NOT_RUN; an overall PASS is possible only when every gate is PASS. The fixture tests both a complete evidence pack and an incomplete one to guard against accidental false positives.

The auditor does not infer conception counts from births, infer missing hashes, treat CAPTURED as PASS, or relax game acceptance thresholds.

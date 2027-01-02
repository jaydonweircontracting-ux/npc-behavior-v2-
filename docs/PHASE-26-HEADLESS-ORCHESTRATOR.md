# Phase 26 — one-command headless evidence orchestrator

## Run once from the current main checkout

\`\`\`sh
npm install --no-save playwright
npx playwright install chromium
node scripts/phase26-headless-orchestrator.mjs --url "https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/"
\`\`\`

Optional bounded run:

\`\`\`sh
node scripts/phase26-headless-orchestrator.mjs --url "https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/" --seed 73421 --realtime-ms 45000 --probe-timeout-ms 2700000 --out artifacts/phase26-orchestrator-report.json
\`\`\`

\`--probe-timeout-ms\` is applied per probe and clamped to 30 seconds–2 hours. Realtime dialogue capture is bounded to 5–180 seconds. \`--self-test\` runs a local synthetic check of the transcript and reproduction normalizers without launching a browser.

## Execution sequence

1. Fetch the served build manifest and raw served \`index.html\`; compute Git blob SHA-1 and compare with \`manifest.indexBlob\`; compare raw header/menu labels with \`manifest.build\`.
2. Open a clean realtime game session, enter the world, and collect completed dialogue plus transcript diagnostics during the bounded capture window.
3. Open fresh clean-seed sessions for real +1, +10 and +100 year-skip button probes using \`?probe=yearskip&years=N\`.
4. Run the existing \`?probe=godmode\` probe. An init-script wrapper records every actual \`__hashYearOutcome()\` return and a corresponding public snapshot so the +1 and repeated +1 run hashes are not inferred.
5. Capture reproduction ledger, population gate, births-by-path, and conversation exports when exposed by the served build.
6. Write a normalized evidence bundle and invoke the existing live regression evaluator and differential failure recorder.

No simulation rules, RNG, source files, save formats, or acceptance thresholds are modified by this tool.

Run the built-in adapter fixture without Playwright to verify normalization logic:

```sh
node scripts/phase26-headless-orchestrator.mjs --self-test
```

## Output files

- \`artifacts/phase26-orchestrator-report.json\`: consolidated identity, pageerrors/full stacks, probe verdicts, evaluator results, timing limits, and explicit NOT_RUN states.
- \`artifacts/phase26-muse-evidence.json\`: normalized input to the live regression evaluator.
- \`artifacts/phase26-live-gates.json\`: existing live gate evaluator output.
- \`artifacts/phase26-differential-input.json\`: available A/B snapshots, reproduction ledger, and transcripts.
- \`artifacts/phase26-differential-report.json\`: per-person/state differences, rejection reason groups, and repeated dialogue groups.

## Verdict contract

- \`PASS\`: identity matches, required probes completed, no pageerrors, and the regression evaluator passes all gates.
- \`FAIL\`: served identity mismatch, runtime pageerror, or an evaluated regression failure.
- \`PARTIAL_UNVERIFIABLE\`: timeout, absent hook, incomplete metric, startup abort, or missing artifact.
- Per-probe \`NOT_RUN\`: no complete output; never interpreted as success.
- Per-probe \`CAPTURED\`: raw probe artifact was collected. It does not assert the game behavior passed its acceptance criteria.

The orchestrator stops a page when a pageerror is observed, and refuses to start subsequent probes after a served identity mismatch. Every page navigation, probe, and realtime window is bounded. The browser is closed in a finally block.

## Current #1158 probe contract

- Year skips: \`?probe=yearskip&years=1|10|100\`, output \`window.__probeResult\` / \`#deviceProbeJson\`.
- Godmode: \`?probe=godmode&cleanSeed=73421\`, output from the godmode preformatted panel and \`window.__hashYearOutcome()\`.
- Dialogue: \`window.__conversationLog()\`, \`window.__conversationAnalysis()\`, \`window.__transcriptCheck()\`.
- Reproduction: \`window.__yearfastReproductionLedger\`, \`window.__populationGateSnapshot()\`, \`window.__birthsByPathSnapshot()\`.

If a later build changes these interfaces, that probe remains NOT_RUN until the adapter is inspected and updated. The orchestrator never edits \`index.html\`.

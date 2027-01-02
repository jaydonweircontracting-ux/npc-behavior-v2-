# Phase 27B — Integrated evidence archive and replay

The Phase 26 orchestrator runs the independent Phase 27 auditor automatically after collecting evidence. It archives raw probe payloads and evaluator outputs under `artifacts/phase26-raw-archive/`.

## One-command live run

```sh
npm install --no-save playwright
npx playwright install chromium
node scripts/phase26-headless-orchestrator.mjs --url "https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/"
```

Optional bounded controls: `--seed 73421 --realtime-ms 45000 --probe-timeout-ms 2700000 --archive-dir artifacts/phase26-raw-archive`.

Outputs:
- `artifacts/phase26-orchestrator-report.json`: served identity, all probe outcomes, page errors, exact stacks, evaluator statuses.
- `artifacts/phase26-muse-evidence.json`: normalized evaluator input.
- `artifacts/phase26-independent-audit.json`: independent gate verdicts.
- `artifacts/phase26-raw-archive/`: separate JSON files for identity, page errors, each probe, normalized evidence and each evaluator result.

## Replay without running simulation

```sh
node scripts/phase26-headless-orchestrator.mjs --replay artifacts/phase26-orchestrator-report.json
```

Replay reads the existing report and evidence path from its archive metadata, invokes only the independent auditor, and does not launch Playwright or trigger simulation. Override evidence with `--evidence path/to/evidence.json` and audit output with `--audit-out path.json`.

## Corrective checks

- `node scripts/phase26-headless-orchestrator.mjs --self-test` verifies dialogue uniqueness (including the 66.67% fixture), year reproduction extraction and the Git blob SHA-1 fixture.
- The fatal-startup fixture confirms the original pageerror message and stack survive alongside any secondary navigation failure. The pageerror handler no longer closes the page during navigation.
- `node scripts/phase26-evidence-auditor.mjs --report missing-report.json --evidence missing-evidence.json` must produce structured `PARTIAL_UNVERIFIABLE` output with all unavailable gates `NOT_RUN`, not crash on ENOENT.
- The auditor independently validates godmode raw-served labels against the report's manifest build. Stale expected labels cannot produce PASS.

## Determinism acceptance

The auditor accepts normalized `evidence.determinism` values or godmode's embedded determinism counts and two hash results. Both hashes, `peopleDiff`, and `fieldDiff` are mandatory for PASS. Missing either hash or either diff count remains `NOT_RUN`; a non-zero diff or unequal hashes is FAIL.

## Safety

A served identity mismatch stops all probes. A startup pageerror stops further probes and preserves its complete stack. Timeouts, missing hooks and incomplete results remain NOT_RUN. Captured evidence is not acceptance PASS by itself. No simulation results are synthesized during replay.

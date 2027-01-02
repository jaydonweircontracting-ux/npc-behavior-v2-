# Phase 26 — Root-cause report and fix specification

**Inspection baseline:** main, Build #1158, commit `7e919b54021754b74bebd56edfd8ae21c886a5b2`.  
**Index blob:** `5333d0640feb5caf9fff33b5a39466f5783ced8f`.  
**Scope:** `scripts/` and `docs/` only. Main lane owns `index.html`.

## Evidence boundary

Muse's supplied headless results are from a served **#1154 snapshot**, seed 73421, viewport 390×844. They are not current #1158 runtime results. Current static source was inspected at #1158; no browser simulation was run in this environment. Therefore all new live runtime gates are **NOT RUN** until Muse runs the harness with fresh evidence.

Reported #1154 evidence:
- +1y 7,285 ms; alive 5; deaths 1 (Froze); exact 518,400 min.
- +10y 67,820 ms; alive 9; deaths 0; exact 5,184,000 min.
- +100y twice: identical; alive 0; deaths 7; births 0; conceptions 3; successful conceptions/births 0; reserve 69,479; exact 51,840,000 min.
- Determinism: peopleDiff 1, fieldDiff 1.
- Phone zoom: PASS, p95 0.2 ms, no green edges/duplicates.
- Dialogue: realtime unique 79%; skip unique 1%; repeated interruption boilerplate 499/460 times; directionFailures 39.
- Every #1154 load reportedly raised `goapFoodTick is not defined` at `installYearfastNeedProfilesLate`.

## Current source evidence — Build #1158

### 1. P0 — yearfast food planner late wrapper / reported startup ReferenceError

Current `index.html`:
- Line 8848 declares `function goapFoodTick(p,mins,forceHunger)`.
- Lines 12640–12659 run `installYearfastNeedProfilesLate()`; line 12645 evaluates `goapFoodTick=wrap('goapFoodTick',goapFoodTick)`.
- Call sites: lines 6349, 6449, 6655.
- The entire relevant region is in the same HTML script element (closed at line 12660), so simple “separate script tag” ordering is not supported by current source evidence.

The #1154 pageerror is credible user-supplied runtime evidence. However, #1158 source contains the declaration and the unguarded lexical read in the same script element. Static inspection cannot explain why the browser would see it as undefined. Possibilities requiring runtime proof include a block/lexical-scope boundary around the declaration, a prior script evaluation failure, or the reported error originating from a different served artifact than its displayed build label. Do not apply a speculative wrapper patch until Muse records the exact served SHA, full stack, and the runtime value of `typeof window.__survivalAudit().goapFoodTick`.

**Status:** reported #1154 fatal error; current #1158 persistence NOT RUN; exact cause unresolved.  
**Impact:** P0 because a startup exception can invalidate later initialization and every dependent measurement.

### 2. P0 — conceptions fail to become births; long-horizon extinction

Current `index.html`:
- Lines 9738–9754: `populationReproductionGate`.
- #1158 has already changed the health test: lines 9743–9745 now check only adults aged 16+ and require at least two healthy adults. This is a real #1158 improvement over the prior all-living-person health gate; do not revert it.
- Lines 9748 onward still require reserve-per-living-person, population below food capacity, and available reproduction budget.
- Lines 9760 onward: `birth()` can still reject on the gate or on `findWorldSpawn` failure.
- Lines 10189–10200: at pregnancy term, a failed gate postpones `pregnantUntil` by another 1,440 minutes; birth is attempted only when the gate passes.
- Lines 10202–10208: conception requires a valid couple, the same gate, a completed hut, child-count/cooldown constraints, and a successful random hazard; gestation is 270 days.

The likely failure mechanism is a conception/term mismatch: a conception passes the gate once, but term delivery rechecks a dynamic food/capacity/health gate and can be deferred day after day. Spawn failure is another explicit no-birth path. #1158 narrows the health veto to adults, but it does not remove the term-time revalidation or expose which exact condition rejected the three #1154 pregnancies.

**Status:** code-supported likely cause; exact #1154 term blockers NOT RUN / absent from supplied aggregate.  
**Impact:** P0. If birth success remains zero, a finite founder cohort eventually dies of age regardless of food reserve.

### 3. P1 — skip-mode dialogue repetition and interruption pollution

Current `index.html`:
- Lines 7381–7388: `contextualAcknowledgement` uses a small fixed fallback pool.
- Lines 7390–7403: `alternateDialogueTurns` merges consecutive same-speaker lines; it does not create new content.
- Lines 8060–8066: interrupted exchanges lose social rewards.
- Lines 8067 onward: `endConvo(interrupted)`.
- Lines 8116–8125: interrupted partial records are still appended to the global conversation log with `interrupted:true`.
- Line 8126 caps the log at 500 entries (confirm exact line in current source when editing).
- Lines 7202–7267 (line offsets may move in later builds) calculate uniqueness/direction checks but do not repair dialogue.

The confirmed design trade-off is that incomplete exchanges remain in the same aggregate as completed conversations. Fast-forward survival interrupts can over-sample the same early turns. The fixed acknowledgement pool compounds repetition. This is consistent with Muse's 1% unique skip transcript, but the supplied aggregate does not identify the specific planner/line generator responsible for the repeated clusters.

**Status:** source mechanism confirmed; exact 499/460 emitting lines not yet mapped.  
**Impact:** P1. It damages world/social quality and makes transcript statistics unrepresentative of completed conversations.

### 4. P1 — deterministic repeat mismatch is not diagnosable from current godmode summary

Current `index.html`:
- Lines 12436–12446 (verify after any main-lane line shifts): complete save hash excludes `savedAt`, canonicalizes object keys, and preserves array order.
- Lines 12447–12473: person hashes include every enumerable field per person ID and the helper can return detailed differing people/properties.
- The godmode runner compares repeated +1 snapshots but its summary reduces the differences to counts; the supplied #1154 report contains only `peopleDiff=1` and `fieldDiff=1`.

This proves a deterministic comparison failed, not which field caused it. Potential causes include a non-seeded time/ordering value or a genuinely divergent simulation decision; do not label any one as root cause until the exact differing person and property are exported. The harness requires both hashes and both diff counts; missing diff counts are NOT_RUN.

**Status:** mismatch reported; exact cause NOT RUN.  
**Impact:** P1 for reproducibility and release certification.

## Ranked impact

1. **P0 — reported food-planner startup exception:** potential runtime-wide failure; verify current served artifact before patch.
2. **P0 — pregnancy term gate / birth spawn path:** direct long-run extinction risk; #1158 adult-health adjustment is retained.
3. **P1 — skip dialogue transcript collapse:** repeated partial conversations undermine autonomous social behavior.
4. **P1 — determinism mismatch:** release correctness is unproven until exact field-level diff is known.

## Exact main-lane fix specification — do not edit index.html in this lane

### Fix 1: food-planner binding diagnostic, then scope-safe wrapper if reproduced

**Target:** `goapFoodTick` at line 8848 and late installer at 12640–12659 (line numbers will move).

1. On a fresh #1158 served load, record raw response SHA, runtime build label, full `pageerror.stack`, and `typeof window.__survivalAudit().goapFoodTick`.
2. If the pageerror reproduces, refactor the late installer to receive an explicit callable reference from the same lexical scope (or install one wrapper at the function declaration), rather than relying on an unexplained outer lexical read.
3. Keep the early profiler and late profiler from double-wrapping the same function. Expose a single wrapper marker and verify exactly one installation.
4. Preserve all food decision order, thresholds, reserve gates, scheduler cadence, RNG calls, save state, and call semantics.

**Acceptance:** 0 pageerrors on fresh load, New Game, Continue, +1y and +10y; `typeof window.__survivalAudit().goapFoodTick === 'function'`; one wrapper marker; static undefined-variable/TDZ scan PASS; raw served SHA equals expected deployed SHA. Do not claim this fix is needed unless current #1158 reproduces the exception.

### Fix 2: pregnancy-term durability and explicit rejection ledger

Keep #1158's adults-only health check. Add term-attempt diagnostics with reason codes `unhealthyAdults`, `reservePerPerson`, `capacity`, `budget`, `spawnUnavailable`. Avoid simply bypassing survival constraints. Define whether an eligible conception reserves birth capacity/food or can be lost; never silently postpone a pregnancy forever.

**Acceptance:** seed 73421 +10y records at least one conception and successful birth; +100y records nonzero births and surviving descendants; exact requested minutes; no unexplained founder extinction; repeat +100 twice with complete identical hashes; then run at least 10 additional seeds.

## Headless harness

`scripts/live-regression-gates.mjs`:
- Optionally opens a served URL at 390×844 and captures fresh pageerrors plus currently exposed dialogue/reproduction hooks.
- Evaluates Muse's machine-readable evidence bundle for +10/+100 reproduction, realtime/skip dialogue uniqueness, and repeat determinism.
- Emits JSON verdicts `PASS`, `FAIL`, or `NOT_RUN`; missing metrics never pass.

Install in Muse's runner:
```sh
npm install --no-save playwright
npx playwright install chromium
```

Fresh load/pageerror capture:
```sh
node scripts/live-regression-gates.mjs --url "https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/" --capture-ms 5000 --out artifacts/current-gates.json
```

Evaluate completed Muse runs:
```sh
node scripts/live-regression-gates.mjs --evidence artifacts/muse-phase26-evidence.json --out artifacts/phase26-gates.json
```

Evidence bundle fields: `build`, `url`, `pageErrors[]`; `runs.plus10` and `runs.plus100` each require `alive`, `deaths`, `births`, `conceptions`, `exact`; `dialogue.realtime` and `dialogue.skip` each require `uniqueLinePct`, `totalLines`, and optionally `transcriptChecks`; `determinism.runA.hash`, `runB.hash`, `peopleDiff`, `fieldDiff`. Defaults: at least one conception and one birth per horizon; dialogue unique-line threshold 50%; no same-speaker consecutive, duplicate-consecutive, empty-line, or direction failures. Set `acceptance` fields explicitly to change thresholds.

A 5-second page capture does not execute +10/+100-year runs or determinism repeats. Muse must export the completed probe outputs. The example measurements in any evidence fixture are not acceptance evidence unless they came from the actual run.

## Next cycle

Create a *differential failure recorder* in scripts/docs only: persist full first-divergence person/property rows from determinism A/B; export conception-term rejection reasons and spawn failure counts; group repeated skip transcript lines by interruption flag, topic, and speaker pair. This will convert unresolved symptoms into exact patch targets without touching the main-lane simulation file.

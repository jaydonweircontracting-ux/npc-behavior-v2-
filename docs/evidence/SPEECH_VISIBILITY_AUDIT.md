# Speech visibility audit

**Audited base:** `48cc63fb87a87f1e00fa975f680b911992d0b4ba`  
**Scope:** speech bubble lifetime in the world renderer and the existing simulation speech-deadline contract.  
**Status:** finding confirmed by source inspection; no production code changed.

## Finding: renderer ignores the authoritative speech deadline

The simulation defines `speechDeadline(ms)` and writes `p.speechUntil` for several important dialogue paths. Examples in the audited source include:
- ambient conversation lines, with a 6.5-second deadline;
- planned conversation turns, with a 6-second deadline;
- urgent farewell lines, with a 6-second deadline.

However, the world renderer around `index.html:4013-4019` currently:
1. records a render-local `p._speechAt = performance.now()` whenever the speech string changes;
2. computes visibility solely from elapsed render-local time being less than 6.5 seconds;
3. does not read `p.speechUntil`.

This creates two clocks for the same UI. A line can remain visible after its simulation deadline, and a repeated identical line does not refresh `_speechAt` because the comparison is string equality. The latter can make a newly-issued identical line inherit the previous line's old render timestamp and disappear too early.

## Required fix contract

The renderer should honor the authoritative deadline when it is present, while preserving a safe fallback for legacy speech writers that do not set it.

Acceptance criteria:
1. A non-empty speech line with a future `speechUntil` is visible only until that deadline.
2. A line with an expired deadline is not visible, even if its text was just observed by the renderer.
3. A newly-issued identical line with a refreshed deadline remains visible for the refreshed interval.
4. Legacy speech writers without a usable deadline retain the existing approximately 6.5-second fallback.
5. The `yearfast` / probe deadline value of `0` remains hidden; it must not fall back to a visible 6.5-second bubble.
6. Rendering remains presentation-only: no mutation of authoritative actor state, no simulation RNG, and no change to simulation scheduling.

## Test matrix

| Case | Expected |
|---|---|
| deadline in future | visible |
| deadline expired | hidden |
| deadline exactly zero | hidden |
| repeated identical text, refreshed deadline | visible through refreshed deadline |
| no deadline (legacy writer) | fallback lifetime |
| empty text or speech display disabled | hidden |

## Integration note

This audit is based on the current `main` snapshot named above, not the older character-render PR branch. The fix should be applied as a narrow, freshly-grounded change to the active renderer, then checked with a deterministic helper test and a browser visual test. Do not merge the older diverged PR as a shortcut.

# Local development
Windows: install Python 3, run `py -m http.server 4173` in this folder, then open `http://localhost:4173/`. Gate harness: `http://localhost:4173/?probe=godmode&cleanSeed=73421`. Phone proof: `http://localhost:4173/?probe=phoneview`. Stop with Ctrl+C. No Actions run is required.

Factory diagnostics live in `development/tools/godmode.js`: gates, raw labels, profiler reconciliation, rollback metadata, spatial index utility, cohort assertions, stockpile ledger, save/movement/world/render/UI/crash diagnostics and manual seed matrix. Transcript and parser-backed undefined-variable checks explicitly report unavailable/not run.

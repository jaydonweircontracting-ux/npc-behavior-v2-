# Local development and verification

## Run locally
Windows: install Python 3, run `py -m http.server 4173` in this folder, then open `http://localhost:4173/`.
God-mode probe: `http://localhost:4173/?probe=godmode&cleanSeed=73421`.
Phone proof: `http://localhost:4173/?probe=phoneview`.

## Independent verification
Install Node.js 20+ then run:
```sh
npm install
npm run verify
```
The independent verifier checks Git blob SHA-1 values against `development/build-manifest.json`, raw header/menu/runtime build labels, JavaScript syntax, and parser-backed ESLint undefined-identifier and use-before-definition/TDZ hazards. Add `--served` to compare the published Pages HTML and factory script against the same manifest. A served check is valid only after Pages publishes this commit.

No Actions workflow is manually triggered by this build. A push may be handled by the repository's configured Pages deployment workflow.

Factory diagnostics are in `development/tools/godmode.js`: survival gates, raw labels, profiler reconciliation, rollback metadata, spatial index utility, cohort/service-order audit, stockpile ledger, save/movement/world/render/UI/crash diagnostics, and manual seed matrix. Conversation and physical-device acceptance remain explicit evidence gates.

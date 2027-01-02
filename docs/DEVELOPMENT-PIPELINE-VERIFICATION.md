# Development pipeline verification

Run from the repository root with Node.js 20 or newer:

```sh
npm run verify:pipeline
```

The read-only runner syntax-checks every `scripts/*.mjs` diagnostic and executes fixture-only self-tests for Phases 50–56. It reports each check and exits nonzero if any check fails. It needs no npm package installation.

This is a diagnostic smoke gate, not a release gate. It does not execute browser gameplay, long-horizon simulations, real Phase39–56 experiment artifacts, Pages deployment checks, or runtime mutations. Run `npm run verify` separately for the game build-manifest, inline JavaScript syntax, and ESLint checks; use `npm run verify:served` only after a deployment is expected to be live.

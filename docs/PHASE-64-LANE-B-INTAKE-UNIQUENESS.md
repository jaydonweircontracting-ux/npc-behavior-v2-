# Phase64 — Lane-B intake manifest uniqueness hardening

## Defect
Phase63 required the determinism, gate1169 and extractor roles to be present, but a Set-based presence check allowed a manifest to repeat one role while omitting another. The same source path could also be listed more than once under different roles. This could make a malformed intake manifest appear to contain the required three independent evidence classes.

## Change
- Require each mandatory role exactly once.
- Reject duplicate source paths.
- Reject unexpected roles instead of silently accepting unclassified entries.
- Extend the Phase63 self-test with a duplicate-role regression fixture.
- Preserve Phase63's existing byte-count, SHA-256, metadata, lexical containment and realpath/symlink containment checks.

## Verification commands
```bash
node --check scripts/phase63-lane-b-intake-verifier.mjs
node scripts/phase63-lane-b-intake-verifier.mjs --self-test
```

Exact local execution and Actions are NOT RUN for this branch. The self-test fixture is authored but must be executed in a Node.js checkout before acceptance.

## Safety
Scripts/docs only. Source artifacts are read-only; no normalization, simulation, runtime mutation, commit of evidence, or deployment is performed by the intake verifier.

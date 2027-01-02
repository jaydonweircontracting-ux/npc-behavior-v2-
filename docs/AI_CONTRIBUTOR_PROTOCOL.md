# Multi-agent engineering protocol

Status: proposed working contract for future AI contributors. This file does not launch agents or grant repository permissions.

## Objectives
- Increase throughput without allowing concurrent edits to shared files.
- Keep the simulation authoritative, deterministic, and independently verifiable.
- Prefer small, reviewable commits with measurable outcomes over broad rewrites.
- Make it possible to add or remove AI contributors without changing the core workflow.

## Coordinator and ownership
The coordinator maintains the integration queue, checks the current `main` SHA before every integration, assigns non-overlapping paths, reviews evidence, and alone performs final merges to `main`.

| Lane | Allowed ownership | Deliverables |
|---|---|---|
| Simulation / survival | Explicitly assigned simulation subsystem files or isolated patch | Seeded survival evidence, exact horizon, save/load and determinism results |
| Rendering / animation | `src/rendering/**`, `src/character-**`, assigned renderer tests | Visual state contract, unit tests, browser screenshots or reproducible manual checklist |
| Dialogue / social | Explicitly assigned dialogue subsystem and tests | Transcript samples, repetition and context metrics, regression cases |
| Performance | Profiling harnesses and isolated optimization modules | Before/after timings, identical correctness hashes, allocation or call-count evidence |
| QA / evidence | `tests/**`, `docs/evidence/**`, audit docs | Independent reproduction, failure classification, exact source SHA |
| Research / design | `docs/research/**` only | Cited findings, actionable acceptance criteria, no unreviewed production code |

No lane may edit `index.html` or another lane's owned path without an explicit handoff. If a feature currently lives in `index.html`, the owner first proposes a narrow extraction or submits a small patch against a freshly fetched exact blob SHA.

## Task contract (required for every AI worker)
Every assignment must include:
1. Task ID and one-sentence outcome.
2. Base commit SHA and allowed paths.
3. Explicit forbidden paths and dependent work.
4. Acceptance criteria stated as observable behaviour or metrics.
5. Required tests and evidence format.
6. Expected output: commit SHA, changed paths, test commands/results, known limitations.
7. Stop condition: stop after one bounded deliverable; do not loop indefinitely or expand scope.

Workers must not claim tests, browser runs, deployments, or simulation horizons they did not actually execute.

## Integration gates
1. Fetch current `main` and record its exact SHA immediately before integration.
2. Compare the worker branch to its declared base; reject unexplained files or large unrelated diffs.
3. Rebase/recreate the patch on current `main` if the base is stale; never overwrite a newer file from an old snapshot.
4. Run syntax checks and the smallest relevant unit tests locally.
5. Run affected browser tests and the seeded simulation gates when production behaviour can be affected.
6. Verify no undefined references, temporal-dead-zone hazards, accidental global writes, or deterministic RNG use in presentation code.
7. Fetch every changed file back from GitHub and verify its contents.
8. Integrate one atomic change at a time. If a gate fails, revert or repair that change before proceeding.
9. Record separately: committed, tested, integrated, deployed, and observed live.

## Simulation safety gates
For simulation changes, use the current project P0 contract from the active main-lane owner, not a copied historical number. Preserve seeded replay, save/load equality, survival floors, and horizon completeness. Rendering and UI must not mutate actor state, consume simulation RNG, or change simulation scheduling.

## AI expansion model
Add contributors by capability, not by opening many uncoordinated sessions:
- One coordinator / integrator.
- One owner per production subsystem.
- Independent QA agents that reproduce results but do not patch the same code.
- Research agents that return sourced recommendations, not production edits.
- A performance agent that profiles before proposing optimization.

Parallelize research, audits, test authoring, and isolated modules. Serialize shared-file integration and release/deploy operations. If two workers need the same path, split the task or queue it; never rely on verbal coordination alone.

## Handoff format
```text
TASK:
BASE SHA:
OWNED PATHS:
FORBIDDEN PATHS:
ACCEPTANCE:
TESTS:
RESULT:
COMMIT SHA:
CHANGED PATHS:
TESTS RUN / NOT RUN:
RISKS / FOLLOW-UP:
```

## Current rendering work
The character pose resolver is a presentation-only module. It must remain a pure function of an actor snapshot and render interpolation values. It may not infer held items from inventory, mutate actors, use simulation RNG, or determine gameplay outcomes. The current renderer integration is a first step only; actual hand attachments require a verified simulation-side equipment/action contract and visual browser validation.

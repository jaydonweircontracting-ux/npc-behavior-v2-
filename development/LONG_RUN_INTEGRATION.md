# Long Run → NPC Behavior V2 Integration Register

**Purpose:** The Long Run repository remains the AI Development Studio and preservation/development workspace. NPC Behavior V2 is the target living-world game. This register is the source-controlled integration plan; it does not claim that an unintegrated module is live in the V2 runtime.

## Source ownership

- Development environment and preserved original source: [The Long Run / AI Development Studio](https://github.com/jaydonweircontracting-ux/2d-game-)
- Target runtime: [NPC Behavior V2](https://github.com/jaydonweircontracting-ux/npc-behavior-v2-)
- Original Long Run TypeScript source is in `2d-game-/src/`; the current source tree contains 26 modules.
- The Long Run repository also preserves 328 vendored Adventure game source files and 10 Hollowvale source files. Those are source libraries, not a mandate to merge every game subsystem into the V2 simulator.
- The Long Run dashboard says a 41 MB snapshot was preserved on 2026-12-27. Keep it and its Git history intact.

## Current V2 baseline

The inspected V2 runtime is a single-page `index.html` app, 9,109 lines / approximately 535 KB, marked BUILD #0788. It already contains implementations or named systems for:
- deterministic terrain, elevation, climate, rainfall, biome generation and river paths;
- ore deposits, mining, smelting, furnaces, tree felling, saplings, gathering and construction;
- weather/disaster hooks including volcano-related world effects;
- farming, food/water/energy/warmth survival, death attribution and time advancement;
- spatial hashing, nearby social-pair selection, pathfinding and deferred path jobs;
- memory, perception, relationship, knowledge/discovery, goals, priority, conversation and thought UI;
- trade, market prices, currency, shops, government/treasury hooks, society and family/ancestry systems;
- save/load, history, people, family, settings and town-board interfaces.

**Rule:** Do not paste a second implementation of a system already present. Compare behaviour and data contracts first, then improve or replace the existing implementation with tests.

## Long Run source modules to reconcile

The following original modules are available in the Long Run repository. Preserve their original paths and commit provenance when importing.

| Module | Integration target | Current V2 status / next action |
|---|---|---|
| `plates.ts` | Tectonics / geological regions | Not confirmed in V2; assess as separate geology layer |
| `world.ts` | Deterministic planet/world fields | V2 already has terrain/climate/rivers; compare algorithms before port |
| `ground.ts` | Soil, moisture, fertility, plant substrate | Partial overlap; add real soil state and daily water/fertility loop if absent |
| `elements.ts` | 118 elements and deposit metadata | V2 has ore deposits; element table/overlay not confirmed |
| `disasters.ts` | Natural disaster simulation | Partial overlap; compare event causes, propagation and persistence |
| `animals.ts` | Individual wildlife, needs, predation, reproduction | V2 animal simulation coverage not confirmed; high-priority gap |
| `sim.ts` | Deterministic daily ecology simulation | V2 time engine exists; adapt only missing world processes |
| `people.ts` | Person needs, behaviour and life history | Major overlap with V2; use as reference, do not duplicate wholesale |
| `social.ts` | Emotion, wants, social state | V2 has social/relationship/conversation systems; compare missing emotional state |
| `knowledge.ts` | Experimentation and discoveries | V2 has knowledge/discovery; compare evidence and learning requirements |
| `industry.ts` | Mines, extraction, smelting, production | Explicitly ported in V2 inline code; verify parity and tests |
| `farm.ts` | Crops and farming | V2 has `farmTick()`; compare growth, yields, soil and food accounting |
| `civilization.ts` | Census, workforce, wellbeing, eras, chronicle | V2 has `societyTick()`; add a measured census/era projection if absent |
| `deeptime.ts` | Long-horizon historical simulation | V2 supports large skips; verify full 1/10/100/1000-year causal fidelity |
| `society.ts` | Households, production, settlements | V2 has social/government/trade systems; compare missing household and civic behaviour |
| `kingdom.ts` | Kingdom formation and politics | Not confirmed in V2; later-stage integration |
| `materials.ts` | Material properties and refinement paths | V2 has item/ore/material logic; reconcile data model |
| `time.ts` | Calendar and seasonal progression | V2 has a 360-day year and season logic; compare and preserve existing save dates |
| `wind.ts` | Wind/weather fields | Not confirmed in V2; integrate only with climate model |
| `sprites.ts` | Long Run 2D visual assets/rendering | Keep renderer-specific; V2 has its own green-world rendering |
| `specialTraits.ts` | Rare traits and variation | V2 has personality/traits; reconcile rather than duplicate |
| `names.ts` | Names and naming data | V2 already has `mkPerson()`/name generation; compare datasets |
| `hex.ts` | Hex geometry utilities | V2 has `drawHexView()`; confirm if compatible/useful |
| `civic.ts` | Civic institutions/projects | Not confirmed in V2; integrate after settlement identity exists |
| `valdrin.ts` | Authored scenario/content | Treat as optional scenario content, not core simulation |
 
## Recommended integration order

1. **Baseline and safety:** tag/record the current V2 #0788 commit; capture current save fixtures and test results. Do not overwrite saves.
2. **Ecology foundation:** soil moisture/fertility, plant lifecycle and seasonal growth; then individual wildlife, predation, forage, water seeking, reproduction and death.
3. **Geology and disasters:** tectonic/region metadata, 118-element deposits, depletion and disaster effects. Keep V2's existing terrain/rivers as the initial authoritative renderer/world map until parity tests pass.
4. **Knowledge and culture:** evidence-gated discoveries, learning from observation/experimentation/teaching, rumours and social memory. Add books/history only with provenance and save persistence.
5. **Civilization:** census, households, jobs, production, storage, trade, civic projects, governance and kingdom formation, all derived from actual population/resource state.
6. **Deep time:** prove 1, 10, 100 and 1,000-year simulation with deterministic replay, births/deaths, ecology, resources, technology and historical records.
7. **Assets/rendering:** reuse compatible sprites and visual assets without importing a second renderer or changing the user's flat 2D design constraints.

## Acceptance gates for every imported system

- Exact original source path, commit SHA and licence/provenance recorded.
- Explicit destination and adaptation notes.
- No duplicate authoritative state or duplicate ticking.
- Deterministic seeded tests and same-time/chunked-time parity.
- Save/load round-trip and old-save compatibility.
- At least one end-to-end gameplay test demonstrating the feature affects the world.
- Performance measured at normal speed and long skips.
- Build number, commit, test command, result and deployment state recorded separately.

## Immediate gaps to close

1. Export the preserved 41 MB snapshot manifest and checksum, then compare its original `src/` against current V2.
2. Extract all 26 Long Run modules and their imports/exports; this register is a reconciliation map, not a substitute for the source.
3. Inspect the entire V2 #0788 source and map every existing function to a Long Run source module.
4. Port the missing ecology and wildlife behaviours first; avoid copying whole `people.ts` or `world.ts` over existing V2 systems.
5. Add a repeatable integration test suite for year, decade, century and millennium skips.

## Ownership rule

The Long Run / AI Development Studio remains the development control plane. NPC Behavior V2 remains the playable living-world simulation. Adventure and Hollowvale remain source projects and optional adapters/assets; do not merge their complete RPG/gameplay layers into V2 unless the feature is genuinely part of the shared world simulation.

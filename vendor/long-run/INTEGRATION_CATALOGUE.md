# Long Run source archive and V2 integration catalogue

**Purpose:** preserve reusable source, design intent and regression evidence from The Long Run inside NPC Behavior V2 without replacing the V2 runtime or changing The Long Run AI Development Studio.

## Ownership boundary

- `npc-behavior-v2-` is the target living-world simulation.
- `2d-game-` / The Long Run remains the AI Development Studio and development control environment. Its dashboard, agents, automation, history and source repository remain authoritative and untouched by this archive.
- `vendor/long-run/` is a read-only provenance archive. Files here are not automatically imported, compiled, executed or connected to the V2 runtime.
- V2's current `index.html` remains the authoritative runtime until a specific adapter/port has passed integration and regression gates.

## Preserved source inventory

The complete 26-module Long Run TypeScript source set is preserved in `vendor/long-run/src/`:

| Module | Main responsibility / reuse candidate |
|---|---|
| `world.ts` | Deterministic terrain, elevation, plate-aware geology, climate, rivers, biomes, resources and habitat fields |
| `plates.ts` | Tectonic plates, boundaries, drift, volcanoes and elevation contribution |
| `elements.ts` | Element/deposit definitions and abundance |
| `ground.ts` | Soil, ground and material state |
| `sim.ts` | Regional daily plant/soil/water/geology simulation |
| `animals.ts` | Individual wildlife simulation and habitat interaction |
| `disasters.ts` | Natural disaster systems |
| `wind.ts` | Wind and environmental movement |
| `time.ts` | Calendar/time support |
| `deeptime.ts` | Geological/deep-time impacts and long-horizon changes |
| `farm.ts` | Farming and cultivated plant progression |
| `materials.ts` | Material definitions and properties |
| `industry.ts` | Production and industry |
| `people.ts` | People, needs, action and life-cycle simulation |
| `social.ts` | Emotion, wants, friendship, rumour, books and social history |
| `knowledge.ts` | Observation, experimentation, practice, teaching and inheritance |
| `society.ts` | Household/community/social organization |
| `civilization.ts` | Civilization progression and civic systems |
| `civic.ts` | Civic-project support |
| `kingdom.ts` | Kingdoms, governance, borders and military organization |
| `hex.ts` | Hex-grid helpers |
| `names.ts` | Name generation |
| `specialTraits.ts` | Special traits and trait effects |
| `sprites.ts` | Long Run sprite/rendering support; presentation-only unless adapted |
| `valdrin.ts` | Valdrin-specific world/content module; review before reuse |
| `main.ts` | Original Long Run application entry point; archive only, never load into V2 |

## Preserved design documents

All eight Long Run design/migration documents are copied into `vendor/long-run/docs/`:
- `ADVENTURE_MODE_MIGRATION.md`
- `CIVILIZATION_SYSTEMS.md`
- `FAMILIES_AND_KINGDOMS.md`
- `HOLLOWVALE_MIGRATION.md`
- `NPC_MIND_AND_HISTORY.md`
- `REA_WORKFLOW.md`
- `WILDLIFE_SIMULATION.md`
- `WORLDBOX_FEATURE_PARITY.md`

## Preserved regression source

All twelve original Long Run tests are copied into `vendor/long-run/test/`:
- animal-test
- book-learning-test
- civic-project-test
- kingdom-test
- knowledge-inheritance-test
- library-test
- military-equipment-test
- npc-origin-and-mind-test
- seed-test
- shelter-progression-test
- society-test
- watercraft-test

These are provenance copies, not yet V2 tests. Their imports, fixtures, assumptions and runner configuration must be adapted before they can be claimed as passing in V2. The original Long Run tests remain in their source repository.

## Integration principles

1. **One authoritative state owner per domain.** Do not run a second world clock, NPC population, needs model, plant model, resource store or relationship graph alongside V2's existing equivalent.
2. **Adapter before replacement.** Map source data to V2 state through explicit, tested adapters. Keep original IDs and seed semantics where possible.
3. **No accidental entry-point collision.** Never import `vendor/long-run/src/main.ts` into the V2 page.
4. **Determinism.** Same seed and same inputs must produce reproducible outcomes; time skips must advance actual state, not just the displayed calendar.
5. **Persistence.** New fields require versioned save/load migration and old-save compatibility.
6. **Survival priority.** Immediate hunger, thirst, warmth, health, safety and rest needs outrank optional social or knowledge actions.
7. **No magical progress.** Births, deaths, food, discoveries, materials and technology must have causal simulation evidence.
8. **Performance.** Regional/chunk updates, spatial broadphase and long-horizon aggregation must be measured; never silently weaken a correctness gate to improve speed.
9. **Provenance.** Keep the original module blob SHA and upstream repo history traceable. Do not edit vendor copies as the first place to implement changes.
10. **Atomic builds.** Each runtime integration should be one coherent build with tests/evidence, then a separate next build.

## Recommended integration sequence

### Phase A — baseline and contracts
- Capture current V2 build, state schema, update loop, save format and existing systems.
- Inventory V2 functions and data structures for terrain, plants, animals, needs, births/deaths, knowledge, relationships, settlements, time skips and persistence.
- Create a domain ownership map and dependency graph for the archived source.
- Add focused test harnesses that can run against V2 without browser-only assumptions.

### Phase B — ecology
- Compare V2 plant/tree/crop lifecycle against Long Run `sim.ts`, `ground.ts`, `farm.ts`.
- Compare current animal behaviour against `animals.ts`.
- Integrate only missing capabilities: soil moisture/fertility balance, plant lifecycle/seed spread, individual wildlife needs, forage/predation/reproduction/mortality, and ecological feedback.
- Verify finite food, real regrowth, no resource duplication and save/load.

### Phase C — people and minds
- Reconcile Long Run `people.ts`, `knowledge.ts`, `social.ts` with V2's existing NPC brain.
- Preserve V2's survival-first action arbitration.
- Add only missing social/memory/teaching/book/rumour behaviours through adapters.
- Verify each person owns individual memory/knowledge and relationships have valid IDs.

### Phase D — households and civilization
- Reconcile `society.ts`, `civilization.ts`, `civic.ts`, `kingdom.ts`, `industry.ts`, `materials.ts`.
- Validate household formation, inheritance, markets, governance, production, logistics and military systems against V2's current structures.
- Do not introduce kingdom labels before a real settlement/civic threshold is met.

### Phase E — deep time and performance
- Reconcile `deeptime.ts`, `time.ts`, `wind.ts`, `disasters.ts`, `plates.ts` and `world.ts`.
- Measure normal tick, +1 year, +10 years, +100 years and +1000 years.
- Prove births/deaths, infant survival/energy, resources, plant/animal populations, climate, technology and history all evolve causally.
- Preserve correctness while optimizing broadphase; explicitly track the previously reported 16.6% broadphase regression.

## Mandatory acceptance gates for every runtime integration

- Syntax/build and focused tests pass.
- Same-seed reproducibility is maintained.
- Existing V2 save files still load; new state round-trips.
- No duplicate population, ticking, resource, relationship or discovery systems.
- No unexplained births, food, resources or discoveries.
- Survival-first arbitration remains true.
- 1/10/100/1000-year simulations complete and produce inspectable state deltas.
- Infant energy/needs and mortality are captured through full simulation windows.
- Performance measurements include baseline, median and worst-case; correctness gates are not weakened.
- Commit message identifies build and subsystem; evidence is recorded in V2's test evidence.

## Current status

- Archived Long Run source modules: 26/26.
- Archived Long Run design documents: 8/8.
- Archived Long Run regression test files: 12/12.
- Runtime adapters/ports: not yet implemented by this archive operation.
- V2 runtime build: unchanged by the archive operation (previously observed BUILD #0788; re-check live build before further work).
- The Long Run AI Development Studio: unchanged.

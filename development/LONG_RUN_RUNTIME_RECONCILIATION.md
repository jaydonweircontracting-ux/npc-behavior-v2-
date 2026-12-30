# Long Run → NPC Behavior V2 runtime reconciliation (BUILD #0790 audit)

This document records what is actually present in the V2 browser runtime and separates it from preserved upstream TypeScript. It is an implementation audit, not a claim that vendor modules are active.

## Current architecture

- V2 runtime is a single-page `index.html` browser application (approximately 536 KB at this audit).
- The runtime's authoritative state is the existing in-page state: `people`, `animals`, `crops`, `trees`, `rocks`, `weather`, `gameDay`, `totalGameMins`, `chronicle`, and associated systems.
- The runtime has its own seeded RNG and save schema. Do not create a second independent clock, population, RNG or save authority.
- `vendor/long-run/src/` is archived TypeScript source. No browser import currently loads it.

## Confirmed Long Run-derived or corresponding V2 systems

| Long Run source | V2 runtime evidence | Assessment |
|---|---|---|
| `world.ts`, `plates.ts`, `elements.ts` | Inline seeded geography helpers: `hash2`, `fbm`, `lrBiomeAt`, `elevationAt`, `temperatureAt`, `rainfallAt`, `riverTiles`, `riverAt`, ore/deposit helpers | Existing V2 world generation is already ported in simplified/in-page form. Compare output before replacing. |
| `industry.ts`, `materials.ts` | Inline smelting recipes, mining, ore, furnace and industry actions | Existing corresponding systems; reconcile recipes/state, don't add a second store. |
| `people.ts`, `knowledge.ts` | Inline NPC needs, actions, skills, knowledge, discovery, books, teaching, experimentation and family | Significant overlap. Existing V2 NPC model is authoritative. |
| `social.ts`, `society.ts` | Inline conversation, relationship, group, social, family, chronicle and society ticks | Significant overlap; preserve V2 survival-first arbitration and relationship IDs. |
| `civilization.ts`, `civic.ts`, `kingdom.ts` | Inline civic, technology, settlement, market, currency, government and succession functions | Partial/overlapping implementation; audit missing invariants before porting. |
| `farm.ts`, `sim.ts`, `ground.ts` | Inline crops, `farmTick`, saplings and plant growth | Partial overlap. V2 currently tracks crop soil with a simple moisture-like value; no equivalent full soil fertility/moisture field was found in the audited runtime. |
| `animals.ts` | Inline `animalTick`, `spawnAnimals`, movement/pathfinding, hunger/thirst, hunting, predation, reproduction and death | Partial overlap. Current runtime's visible animal kinds are rabbit, fox, wolf and horse. Long Run source supports a broader species/food-web model. |
| `deeptime.ts`, `time.ts` | `advanceTime`, `drainNeeds`, day/year clock, `deepTimeTick`, skip UI | Partial overlap. The existing runtime advances in 5-minute simulation quanta and yields during long skips. Horizon proof remains essential. |
| `disasters.ts` | Inline `disasterTick`, volcano and weather/disaster hooks | Corresponding systems exist; compare state and save effects before porting. |
| `sprites.ts`, `ground.ts` | V2 canvas renderer and terrain drawing | Presentation code is not a simulation dependency; preserve V2 visual style. |
| `valdrin.ts` | Long Run-specific content/kingdom/watercraft | Archive and selectively adapt only after V2 needs and prerequisites are defined. |

## Concrete gaps observed

1. **Soil ecology:** V2's crop `soil` is a simple per-crop scalar. The Long Run regional model has per-tile moisture/fertility and plant nutrient feedback. A world-tile soil layer is not yet demonstrated in V2.
2. **Wild plant lifecycle:** V2 has trees, bushes, flowers, grass, crops and sapling growth, but the complete seeded lifecycle/seed-dispersal/death/nutrient-return model from `sim.ts` is not established as integrated.
3. **Wildlife diversity and ecological coupling:** V2's current spawn path visibly creates rabbit, fox, wolf and horse. The preserved Long Run wildlife model includes deer, boar, bear, bird, fish and insect, as well as explicit species diets, habitat suitability, food-web and life-cycle state. These are candidates, not currently claimed as V2 runtime features.
4. **Population recovery rule:** V2's current animal tick contains a missing-species recovery path that can repopulate a species when its local count reaches zero. This is not equivalent to a closed, causal food web. Any replacement must decide whether recolonization is an explicit migration event from a wider region, not spontaneous local creation.
5. **Causal resource accounting:** Verify that plant/animal births, deaths, food, regrowth, harvest and NPC consumption are linked to actual resource stocks. The archive tests provide useful upstream contracts but do not prove V2 runtime behaviour.
6. **Deep-time validation:** Existing skip code executes 5-minute quanta, but this alone does not prove correct outcomes over 1/10/100/1000 years. Keep full-horizon state, infant energy, births/deaths, food, wildlife and performance telemetry.

## Safe integration plan

### E1 — Build V2 ecology contract tests first
- Capture deterministic seed, initial plants/animals, crop state, resources, NPC inventories and save/load state.
- Assert no local wildlife appears without a documented spawn/migration cause.
- Assert food and water consumption, mortality and births are tied to individual state.
- Assert plants cannot produce harvest without reaching a valid lifecycle stage.
- Assert save/load preserves ecological state and does not duplicate animals/plants.

### E2 — Soil and plants
- Adapt Long Run `sim.ts` and `ground.ts` as pure domain logic behind a V2 adapter.
- Use V2's seeded world functions as the one authoritative static geography.
- Store soil moisture/fertility in a versioned tile/chunk ecological layer; do not alter the existing terrain generator.
- Connect rain, water adjacency, plant uptake, death/nutrient return and seed spread.
- Connect crops to the same soil layer rather than maintaining a disconnected crop-only moisture variable.
- Add deterministic tests for dry/wet cycles, fertility depletion/recovery, plant stages, reproduction/spread and save/load.

### E3 — Wildlife
- Adapt Long Run `animals.ts` behind a V2 wildlife adapter.
- First map the V2 terrain, biome, temperature, plant and water interfaces to `AnimalWorld`.
- Migrate current rabbit/fox/wolf/horse records without losing IDs, health, position, age or saved state.
- Define explicit migration/colonization events before removing V2's missing-species recovery rule.
- Add deer/boar/bear/bird/fish/insect only when habitat, movement, diet, rendering, save migration and tests are complete.
- One wildlife owner and one daily/elapsed-time advancement path only.

### E4 — People, society and civilization
- Reconcile archived source APIs against V2 records and current NPC brain. Do not copy `People` or `Society` wholesale.
- Port missing algorithms as small pure functions/adapters.
- Maintain survival priority, causal knowledge acquisition, valid ancestry, no inbreeding and save compatibility.

### E5 — Deep time and performance
- Run real +1, +10, +100 and +1000-year horizons.
- Record state deltas, births, deaths, age distribution, infant energy/warmth, food/water, soil/plant/animal populations, discoveries, settlements, and runtime.
- Retain exact baseline and regression reports. Never lower correctness thresholds to pass performance.

## Test workflow

`.github/workflows/long-run-source-regression.yml` runs the 12 preserved Long Run tests in an isolated working directory. A passing result means the archived upstream source still passes its own regression tests. It does **not** mean those systems are integrated into V2.

## Completion criteria

A subsystem is only marked integrated after:
- adapter/port is used by the V2 runtime;
- V2 state is the sole authority;
- old saves migrate and new saves round-trip;
- deterministic and causal tests pass;
- browser smoke and full-world regression pass;
- performance is measured at normal and long-horizon workloads;
- build number and evidence are committed.

**Status at audit:** source archive complete; source regression workflow added; runtime integration remains staged, with ecology the first target.

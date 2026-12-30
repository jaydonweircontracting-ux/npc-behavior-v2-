# Preserved Long Run Source for NPC Behavior V2

This folder contains exact source copies from the Long Run development repository for evaluation and staged integration into NPC Behavior V2.

**Source repository:** https://github.com/jaydonweircontracting-ux/2d-game-  
**Target repository:** https://github.com/jaydonweircontracting-ux/npc-behavior-v2-  
**Source branch:** `main`  
**Copied:** 2026-12-29  
**Runtime status:** PRESERVED SOURCE ONLY — these TypeScript files are not imported by the current single-file V2 runtime yet.

## Imported modules and provenance

| File | Original Long Run blob SHA | Target path |
|---|---|---|
| `animals.ts` | `6c2a29781b3d35d478f05a3c68c4bfe544eb43a7` | `vendor/long-run/src/animals.ts` |
| `ground.ts` | `56c2e724839ba06c36d0738f011d50d8a0522cf4` | `vendor/long-run/src/ground.ts` |
| `plates.ts` | `63f29ad41779001a72e79bff6bc923da5fc5d9f9` | `vendor/long-run/src/plates.ts` |
| `elements.ts` | `deeba05c68cbfd1affb960a4dbe9848257975056` | `vendor/long-run/src/elements.ts` |
| `disasters.ts` | `ce735c0d7adda36e341b00146cdba175bc26af36` | `vendor/long-run/src/disasters.ts` |
| `social.ts` | `1a7916276f01e7cf09d35dd04e761bb95fd3f71d` | `vendor/long-run/src/social.ts` |
| `knowledge.ts` | `2cdd086976eeabcb0e78bfa5a6ef420e835bd3a0` | `vendor/long-run/src/knowledge.ts` |
| `civilization.ts` | `b74788abbccacc6956beb1b9ae229f14ffaa4f3a` | `vendor/long-run/src/civilization.ts` |
| `deeptime.ts` | `bb510b92b5965563dc0eaff19a58c2c1765f16d3` | `vendor/long-run/src/deeptime.ts` |
| `kingdom.ts` | `5647793acc2851bef2b5f935681a05522be60e15` | `vendor/long-run/src/kingdom.ts` |
| `society.ts` | `373c0e2ab392f0c270eee45961eb21e037cc18e8` | `vendor/long-run/src/society.ts` |
| `farm.ts` | `bbef3c614f35b4e07d3935388ff85b73ba58eefd` | `vendor/long-run/src/farm.ts` |

## Integration constraints

- Do not import these files directly into the V2 HTML until their imports, type contracts, state ownership and tick cadence are reconciled.
- Do not run a second authoritative copy of needs, people, world time, weather, farming, society or knowledge alongside the existing V2 functions.
- Port behaviour behind adapters, one system at a time, with deterministic tests and save/load coverage.
- Long Run remains the AI Development Studio / development control plane. This directory is a source preservation area, not a replacement for that Studio.
- The original Long Run repository remains intact and is the canonical source of truth for these modules.

## Next source modules to assess

`world.ts`, `sim.ts`, `people.ts`, `materials.ts`, `time.ts`, `wind.ts`, `specialTraits.ts`, `names.ts`, `sprites.ts`, `hex.ts`, `civic.ts`, `valdrin.ts`, and `main.ts`.

The V2 integration register is at [`development/LONG_RUN_INTEGRATION.md`](../../development/LONG_RUN_INTEGRATION.md).

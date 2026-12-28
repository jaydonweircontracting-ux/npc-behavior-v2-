# Master Directive — Complete Game Development, Reverse Engineering & World Simulation

Standing order from Jaydon, 2026-12-27. Applies to NPC Behavior V2
(intelligence laboratory) and The Long Run systems ported into it,
with Adventure as eventual player-facing integration.

## Core principle
Not 30 separate features: one connected simulation where NPCs,
families, roads, settlements, shops, economies, governments and
civilizations depend on one another. Everything built with
simulation, progressively, in verified vertical slices.

## Research targets
NPC/living world: Oblivion (schedules, AI packages), Skyrim, Sims
(motives/traits), Kingdom Come, RDR2, Mount & Blade.
Civilization: RimWorld, Dwarf Fortress, Songs of Syx, WorldBox,
Crusader Kings, Amazing Cultivation Simulator.
RPG: RuneScape/OSRS, Elder Scrolls, Stardew Valley, Project Zomboid.
Also Factorio, Anno, Banished, Manor Lords, Going Medieval, Kenshi,
Medieval Dynasty, Foundation, Cities Skylines, Victoria, EU, The
Guild, Fallout, Valheim, Minecraft, No Man's Sky.
Findings go in GAME_STUDY.md; own implementations, no copied
proprietary code/text/art; permissive open-source patterns only,
license recorded before any code adoption.

## System inventory (A-K)
A NPC brains/personality/memory/relationships/goals/dialogue/rumours
B Survival/daily life with intelligent action chains
C Flexible daily schedules (Oblivion packages), emergency override
D Paths/roads/bridges/trade routes emerging from movement
E Organic settlements camp->city, reason to exist, decline/split
F Economy: gold, wealth, supply/demand prices, production, taxes
G Barter/merchants: personality, haggling, reputation, polished UI
H Government/law/politics emerging from development
I Military: real people/resources/logistics, morale, veterans
J Family/generations/history/inheritance
K World/ecology/climate/disasters influencing everything

## Priorities
1 Core architecture/reliability 2 NPC intelligence/survival
3 Visible autonomy 4 Movement/paths/environment 5 Families
6 Settlements 7 Economy/barter 8 Government/military
9 Environmental/cultural depth 10 Visual polish.
Complete vertical slices over dozens of unfinished systems.

## Verification
No false completion. Implemented != tested != pushed != deployed !=
visible. Real scenarios, regression tests, performance numbers,
exact commit, play link, progress bars every report.

## Databases
Master vision (this file), GAME_STUDY.md research, feature inventory
in TASK_QUEUE.md/MASTER_LIST.md, TEST_EVIDENCE.md benchmarks.
Update on every discovery/system; nothing lives only in chat.

## Current state at adoption (2026-12-27)
BUILD #0517. Gate 1 death 9/9 accepted, P0 1/12. Drives,
personalities/conditions, thoughts/stress/focus/wants, learning/
books, preoccupation, fixed-step timing in. Next slices: schedules,
utility action chains (physical food/water), economy/barter vertical
slice, roads from wear, settlement growth.

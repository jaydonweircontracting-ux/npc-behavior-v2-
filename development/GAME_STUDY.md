# NPC Systems Study — what to take from other games

Own implementations inspired by mechanics; no copied code, text, or art.
Reusable-code note: permissive libraries exist (NPBehave MIT behavior
trees, sploreg GOAP MIT, CrashKonijn GOAP Apache-2.0, dogoap MIT) but
they are Unity/Rust; our single-file JS game gains more from porting
the *patterns* (utility scoring with response curves, GOAP action
chains with preconditions/effects, behavior-tree abort semantics)
than from vendoring code. Deterministic seeded traces from behavior
documents are worth copying as a testing pattern.

## The Sims — utility advertisements
Objects/interactions advertise motive offers; the Sim scores offers
against current needs with per-motive response curves (Maslow-shaped:
physical needs dominate when low, fun/social/comfort rise when happy),
personality and distance modify scores, and the pick is random among
top options so behaviour stays imperfect. Traits act as extra motives.
Taken: drive-pressure pastime bias (#0513), utility pastimes (#0511).
Next: response curves per need, distance in scoring, top-N random pick
(already weighted), objects advertising (fire/board/bed/library offers).

## Dwarf Fortress — thoughts, preferences, focus, facets
Events create thoughts with stress value + duration; preferences
(material/color/animal) amplify matching thoughts; personality facets
and beliefs create individual needs; unmet needs hurt focus
(productivity) before they hurt mood; memories can shift facets.
Taken: thoughts with expiry/stack caps, preferences, focus from drive
satisfaction (#0514). Next: preference-amplified thoughts everywhere,
facet drift from memories, dream goals with completion thought.

## RimWorld — need → thought → mood → break pipeline
Needs feed signed thoughts; mood chases a target (base + thought sum)
at a capped rate; thoughts stack to per-def caps; situational thoughts
persist while the condition holds; low mood risks breaks, high mood
inspirations; traits/backstories shape skills and thresholds.
Taken: mood target, situational thoughts, stack caps, stress (#0514).
Next: inspiration events at high mood, break/coping escalation tiers,
backstory skill/trait seeding for immigrants.

## Crusader Kings 3 — stress from acting against personality
Acting against traits builds stress; trait-aligned actions relieve it;
thresholds force coping traits. Taken: stress + archetype coping
pastimes (#0514). Next: stress when forced into disliked work,
coping traits gained at high stress, opinion modifiers from traits.

## Project Zomboid — skill books and character UI
Skill books multiply XP in a two-level band with partial page credit;
recipe magazines unlock crafts; autolearn at levels; character panel
tabs with level squares. Taken in #0512 (authored books + library).

## Behavior System 1 (our old game) — salvage details, not architecture
Taken: per-pair talk memory, tension decay, apology, kindness drift
(#0512). Not porting: 40-bar stack, evil impulses, caveman ladder,
intelligence-gated survival, drama monolith.

## Queue from this study
1. Unified elapsed-time survival timing (P0, ChatGPT-authorized).
2. Response curves + distance in utility scoring; object advertisements.
3. Inspiration/break tiers; coping traits.
4. Preference-amplified thoughts; facet/memory drift; dream goals.
5. Backstories for immigrants; opinion modifiers.
6. GOAP-style action chains for physical food/water/caregiving (P0).

## Master directive research round (2026-12-27)
- Oblivion/Skyrim packages: ordered stack first-valid-wins, schedule
  as condition, sandbox at anchor+radius, interrupt flags, scalars
  aggression/confidence/responsibility/energy. Shipped Oblivion had
  no real needs (schedule theatre) — our needs layer above schedule
  is better. KCD: anchors+occupation+daypart, regional crime news
  travelling by word of mouth (not psychic guards).
- Economy: Oblivion base price + Mercantile/disposition haggling,
  RimWorld 60/140 spread narrowed by Social, RuneScape GE supply/
  demand with floor/ceiling, Songs of Syx dynamic prices/tariffs,
  Anno population-tier demand/taxes. Slice: ITEM_VALUE, scarcity
  price smoothed daily, merchant job, margin by charm/kindness/
  ambition, conserved gold, wages+5% tax, NPC buying reasons.
- Roads/settlements: Foundation desire paths as input+output,
  Banished roads must win in pathfinder cost, Manor Lords physical
  logistics + reservation counts + housing-gated immigration,
  Bannerlord prosperity/loyalty/security/food pillars, CK3
  development spreading along roads. Slices: wear tiers in A*,
  housing-gated growth+pillars, reservation hauling+handcart,
  specialization+trade, government+militia, decline/ruins.

## Research round 2026-12-27 (RCT/AoE/Cossacks/M&B/Kenshi + open source)
- RCT: guest thoughts-as-inspector, price refusal, reputation->immigration,
  imperfect navigation. OpenRCT2 GPL-3 study only.
- AoE: gather-carry-dropsite, market rate decay/recovery, trade profit
  proportional to distance, era ladder by investment. 0 A.D. GPL-2 best
  settlement/militia reference; openage/OpenRA GPL-3 study only.
- Cossacks: upkeep economy (food/ammo/wages), formation-as-agent,
  capture-not-destroy. No OSS clone; Spring/Recoil GPL-2 reference.
- M&B Bannerlord: village->town->workshop->caravan chain, prosperity/
  loyalty/security/food pillars, influence currency.
- Kenshi: AI packages (weighted time-windowed inheritable goals),
  world-state flags on leader death, starvation->banditry.
- Open source: vendor nothing. Adapt GOAP planner pattern (goap-js ISC,
  crashkonijn Apache-2 reference) and IAUS response curves (Dave Mark).
  Mistreevous MIT fallback BT. PathFinding.js MIT reference only.
  Behavior3JS MIT stale reference.

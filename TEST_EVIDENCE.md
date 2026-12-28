# TEST_EVIDENCE — NPC Behavior V2

## BUILD #0511 — Complete Central Death Transition (Gate 1) + Preoccupation

- Parent: BUILD #0510 `66e4a83334d03df7b671ff01808ab02b75c4de42`
- Tested commit: the commit containing this file and BUILD #0511
  `index.html` (a file cannot contain its own commit SHA; the SHA is
  recorded in the relay report after push and must match this build).
- `index.html` md5 at test time: `fccf60584f1de59504bc7a0eb4948e45`
  (5,034 lines; diff vs #0510: 621 changed lines)
- Environment: headless Chromium (Playwright), viewport 390×844,
  local server `python3 -m http.server 8917`, fresh localStorage per
  scenario unless stated. Syntax: both script blocks `new Function` OK.
- Phone (Jaydon's iPhone): NOT RUN. GitHub Actions: no runs configured
  for this repo (0). Pages deployed SHA: UNVERIFIED until checked after
  push; phone cache may lag.

### What changed

One transition owns human death. `killPerson(person, cause, context)`
validates before any mutation and returns an explicit outcome:
`invalid` (no mutation), `already_recorded` (first valid event wins),
`reconciled` (legacy repair via `reconcileDeath`), `recorded`.

- Controlled causes: Starved / Died of thirst / Starved and dehydrated /
  Froze / Died of sickness / Combat / Old age / Killed by a wolf pack /
  Unknown / Unknown (recorded before death tracking). Cause inference in
  `recordDeath` removed; `recordDeath(p)` is now a reconcile shim.
- Route context schemas validated per source (needs / combat / lifespan /
  wolf / legacy), including victim identity match and cause↔lethal-need
  consistency. Context must be plain serializable data; cycles, functions
  and non-finite numbers are rejected.
- Record is a defensive deep copy, recursively frozen (record, context,
  nested context, moments); the caller's object is never frozen.
  Record holds eventId (`death-<seq>-<personId>`, seq persisted in save),
  personId, name, cause, context, age/ageExact, lifespan, year/day/
  minute/totalMins, final hp/food/water/warmth, last action/thought/
  speech, moments.
- Six lethal callsites supply meaningful context: needs ×3 via
  `needsDeath(p)` (lethalNeed, hp, food, water, warmth, sick, time),
  combat (attacker/victim id+name, damage, time; killer memory only on
  `recorded`), old age (age, lifespan, time), wolf (victim id+name,
  packSize, predatorKind, time). The #0502 duplicate combat chronicle
  removal and killer memory are preserved.
- Exactly-once side effects: one chronicle owner
  (`ensureDeathChronicle`, guarded by persisted `_deathChronicleDone`
  plus existing-entry check); family notification moved out of the
  periodic `griefTick` (deleted, function and call) into the transition
  (`notifyFamilyOfDeath`), with a persisted per-relative ledger
  `_deathNotifiedIds`. Parent/partner/child/sibling effects, mood,
  grief, memory, thought, speech and UI refresh preserved from
  `griefTick`; overlap (e.g. partner+sibling) notifies once; deceased
  and dead relatives excluded.
- Legacy reconciliation (`reconcileAllDeaths`) runs in `loadGame` after
  people/chronicle restore and before offline progression: assigns
  missing/duplicate person ids, restores `deathSeq` from save and
  existing eventIds, repairs dead-without-record (explicit
  `Unknown (recorded before death tracking)`, no invented cause),
  hp≤0-but-alive (explicit needs cause from final state),
  incomplete/malformed records (legacy cause strings mapped to the
  controlled vocabulary; pre-#0511 contexts upgraded from the record's
  own fields with `upgradedFromLegacy:true` and explicit unknowns),
  duplicate eventIds, and deep-copies + re-freezes loaded records
  (JSON drops frozen state). Idempotent across repeated loads.
- Dead guards: `walkTo` and `brainTick` now return immediately for the
  dead; existing dead filters across AI/social/family/combat/offline
  paths audited (106 `.dead` guard/filter sites). Animal prey/wildlife
  stays in the animal lifecycle; `killPerson` rejects animals.

### Source audit (exact counts at #0511)

- `killPerson(`: 8 = definition + 6 lethal callsites + 1 reconcile call.
- `.dead=true`: 2, both inside the lifecycle (`killPerson`,
  `reconcileDeath`). No direct assignment elsewhere.
- `recordDeath`: 1 (reconcile shim definition), 0 external callsites.
- `griefTick`: 0. Death chronicle text owner: 1
  (`ensureDeathChronicle`); the other `died at age` hit is the
  existing-entry check.
- `typeof killPerson` guards: 0. `&&true` dummy guards: 0.
- `hp<=0` sites classified: human needs ×3 (102, 2050, 2055), human
  combat (845), wolf→human (4408), reconcile hp≤0 (4318), animal hunt
  target (2410), animal skip (4380), wolf→animal prey (4414),
  fox→rabbit (4421), 1 comment (4083). No unclassified lethal path.

### Gate 1 A1–A9 — executed headless, 14/14 checks PASS, 0 page errors

Fixtures are synthetic people cloned from a founder and pushed into
`people`, driven through the same `needsDeath`/`killPerson` the
callsites use, plus one real +1 Day skip integration run.

- A1 starvation: PASS — outcome `recorded`, cause `Starved`,
  lethalNeed `food`, chronicle 1, repeat `already_recorded`, record
  deep-frozen, eventId `death-1-t1`.
- A2 dehydration: PASS — `Died of thirst`, lethalNeed `water`,
  chronicle 1, repeat `already_recorded`.
- A3 combined: PASS — `Starved and dehydrated`, lethalNeed
  `food+water`, chronicle 1.
- A4 freezing: PASS — food/water full, warmth 0 → `Froze`,
  lethalNeed `warmth`, context warmth 0, chronicle 1.
- A5 combat: PASS — cause `Combat`, attackerId/damage in context,
  chronicle exactly 1, killer memory exactly 1 (gated on `recorded`),
  repeat `already_recorded`. Wolf route also PASS (packSize 3,
  chronicle 1).
- A6 old age + family: PASS — parent/partner/child/sibling/overlap
  each exactly 1 memory, dead relative 0, unrelated 0; moods
  [-9,-8,-6,-6,-8] unchanged after repeat call; notified ledger 5 ids;
  grief relations child/partner/parent/sibling/partner; chronicle 1.
- A7 invalid/mutation: PASS — null, undefined, animal, bogus cause,
  empty cause, null context, cyclic context, function in context,
  cause↔lethal-need mismatch, combat victim mismatch: all `invalid`,
  person untouched (alive, hp unchanged, no record, chronicle
  unchanged). Valid kill: caller context mutated afterwards does not
  affect record (nested `[1,2]` preserved), caller object not frozen,
  record/context/nested/moments frozen, mutation attempts blocked,
  cause is a string (comma-expression regression covered).
- A8 save/load/legacy: PASS — save with dead-without-record,
  hp≤0-alive, malformed pre-#0511 record, valid-but-unfrozen record
  with colliding eventId; after reload: legacy cause explicit unknown
  + chronicle 1 + partner notified once, hp≤0 → dead `Starved`,
  malformed → `Starved` with lethalNeed `food` and
  `upgradedFromLegacy:true`, valid record preserved, all records
  deep-frozen, eventIds unique, deathSeq restored (4). Repeated load
  after persisting: chronicle/memory counts unchanged, new death gets
  `death-5-…` (sequence continues, no collision).
- A9 audit/guards: PASS (runtime part) — dead person `walkTo` returns
  without moving; animal passed to `killPerson` → `invalid`, no human
  record. Source classification above.

### Simulation / performance (headless only)

- Normal fresh +1 Day skip: 6/6 alive, wall 603 ms, 0 page errors.
- Integration lethal-needs +1 Day: victim died `Starved and
  dehydrated`, chronicle 1, 5/6 alive, wall 760 ms.
- Offline: savedAt backdated 960 real s (= 1,440 game mins), reload +
  Continue: offlineMins 1440, no offline error, 6/6 alive, world
  advanced one game day.
- Frame sample headless: 119 frames, avg 18.07 ms, p95 33.4 ms,
  max 50 ms, `__fps` 58. This is headless Chromium, NOT Jaydon's
  phone; 60 FPS on device remains UNVERIFIED.
- NOT RUN: 1-year / 10-year / 100-year skips, long-horizon population,
  pathfinding call cost, path-cache hit rate, path-wear cost, memory
  profile, 1% low frame time, tick avg/p95. No numbers claimed for
  these.

### Honest limits

- Gate 1 evidence is headless + source audit. Independent exact-SHA
  review by ChatGPT and on-phone visibility are still pending at push
  time; implemented ≠ deployed ≠ visible.
- Family notification for relatives who become family after the death
  (e.g. a child born later) does not occur; same behaviour as the old
  `deathHandled` flag.
- `Unknown` remains possible when hp reaches 0 with food, water and
  warmth all above 0 and no sickness (no current route produces this
  except legacy/disease edge cases); it is explicit, not inferred.

### Preoccupation system (Jaydon 2026-12-27 19:52–19:56 MST)

Jaydon reported NPCs on BUILD #0510 (Jan 6, Year 2) "aren't moving or
talking", then diagnosed it himself: they were content, and asked for a
system to keep them preoccupied — priorities/additional tasks to advance,
survive, discuss/philosophise, learn/study, explore, write books, craft,
help others. Reproduced headless: after +1 Year +6 days, most NPCs were
in `Resting at settle spot` (the old content-idle branch), one was
path-blocked (`pathBlockedUntil` in the future), speech stale, movement
~0 px in 5 s realtime while game time advanced.

Fix in this build:
- The settle-rest / seeking-company / Idle tail is replaced by
  `preoccupy(p, mins)`: utility-weighted pastime choice (personality,
  loneliness, curiosity, intelligence, kindness, energy, darkness, who
  is needy/unknowing nearby), committed for 45–120 game-minutes, no
  back-to-back repeat of the same kind.
- Pastimes: discuss/philosophise (walks to a person, topic grounded in
  what the NPC actually knows/believes — fire, pond, berries, home,
  children, origin/death beliefs, weather, future; familiarity gain,
  memory), study (walks to a known object, journal entry, learnXp),
  explore (walks 300–650 px to new ground, memory), write (journal/book
  entry from known topics + latest memory at home/fire/board,
  `booksWritten`, first-book chronicle), craft (consumes 1 wood, real
  carved figure/wooden spoon inventory item, Crafting XP), teach (walks
  to someone missing knowledge the NPC has, transfers it with
  `taught by <name>` provenance), help (walks to hungry/sick person,
  gives real berries or stays with them), tend settlement (fire/board,
  adds real wood to a dying fire).
- `walkTo` no-path fallback: steer directly with collision push-out and
  retry A* in 30 game-minutes instead of standing frozen for 120.

Verified headless 390×844, content-state fixture (fed, housed, industry
finished): pastimes chosen explore/study/craft within 10 s realtime,
movement 59–382 px per NPC in 10 s, 0 idle/resting; after +10 h skip:
discuss/study/explore active, 3 NPCs with journal entries, 3 with
`booksWritten=1`, fresh speech lines, 0 page errors. Gate 1 suite
re-run after all changes: 14/14 PASS.

Independent source audit (read-only subagent) findings were fixed before
push: per-relative ledger writes + `ensurePerson` before family
notification, chronicle dedupe no longer suppresses a new same-name
death, context bound to actual person state (needs bars, lifespan age,
real non-self attacker, integer packSize, no future timestamps),
inconsistent dead/record states repaired by `killPerson`, legacy records
flagged `legacy:true` and labelled approximate in the Death tab,
gender/age repair prevents unkillable legacy NPCs, record field
coercion, stricter `validDeathRecord`, null-entry guard in event dedupe.

## BUILD #0512 — Lethal-state validation + learning system + V1 salvage

Parent: BUILD #0511 53a1dbbafe004ec0600d32e716339484b48ec074.
ChatGPT exact-SHA review of #0511: Gate 1 8/9 provisional; A7 not
accepted because validDeathContext did not independently require an
actual lethal state. Fixed: non-legacy needs/combat/wolf require
p.hp<=0 (needs also ctx.hp<=0 matching p.hp), lifespan requires
context lifespan to match the person's actual lifespan and actual
age >= actual lifespan. Legacy/upgraded records remain exempt.
Negative tests executed: positive-HP needs/combat/wolf and fabricated
lifespan all return invalid with the person unchanged; A1-A9 suite
re-run 14/14 PASS, 0 page errors.

Learning system (Project Zomboid-inspired mechanics, own code):
skill books multiply XP inside a two-level band (vol I-V x3/x5/x8/
x12/x16, partial credit proportional to pages read, readable one
level early, no bonus outside band); reading takes game time
(~2 game-min/page scaled by intelligence and learner trait);
recipe notes unlock a craft outright; skill levels autolearn
unlocks with real effects (fire duration, harvest seed, bread
yield, etc.); books are physical items authored by NPCs from their
own best skill, carried, deposited at the town board library,
borrowed and read as a pastime. Skills tab redesigned by category
(Survival/Crafting/Food/Combat/Mind) with level pips, XP bars,
book multiplier badge, reading progress, library count, unlocks.
Verified headless: Farming II book authored at level 3, partial
read x1.82, finished x5, recipe note unlocked bed, out-of-band
bonus 1, UI categories/pips present, 0 errors.

Behavior System 1 salvage (audit first, improvement only): per-pair
talk memory (no double greeting within 8 game-hours, no exact line
repeated to same person within 12h), tension/grudge decay over
days, apology conversations, kindness trait drift from real acts.
Explicitly NOT ported: 40-bar stack, evil impulses, caveman
language ladder, intelligence-gated survival, drama monolith.
Conversation sample after change: 4 conversations, 68 lines, 46%
exact-unique (first-meeting fixed lines across different pairs
dominate; per-pair memory does not fix cross-pair repetition —
dialogue skeleton repair still open).

## BUILD #0513 — Motivation/drive brain + personalities/conditions

Parent: BUILD #0512 97f80c1ecc549fe23e2d1dea55583b09e880c6d8
(index.html md5 at #0512: f8277098ec8017a54dd8b4f866e61639, 5,220 lines;
A7 negative fixtures executed against that source: positive-HP
needs/combat/wolf and fabricated lifespan all invalid, person
unchanged; A1-A9 14/14 PASS, 0 page errors; learning fixtures
Farming II partial x1.82, full x5, recipe note bed, out-of-band x1).

Motivation/drive/priority brain: six weighted drives (mastery,
belonging, family, legacy, exploration, comfort) from traits/age/
life stage; satisfaction decays daily so unmet drives build
pressure; top pressure becomes current goal with commitment (only
yields to a clearly stronger drive); pastime choice biased by
matching drive pressure; real events satisfy drives (talk, study,
read, explore, write, craft, teach, level up). Brain tab shows
motivation, goal, drive weight/pressure/satisfaction; Priority tab
lists survival, family, then drives by pressure.

Random personalities and conditions: archetype from traits (Warm
Connector, Quiet Observer, Driven Builder, Curious Wanderer, Steady
Caretaker, Bold Risk-taker, Gentle Dreamer, Practical Realist,
Playful Spirit, Determined Loner), two quirks each. ~30% roll a
condition (vision, hearing, mobility, chronic pain, weak lungs,
anxiety, low spirits, poor sleeper, weak immunity, berry allergy),
mild or moderate, plus acquired conditions from serious fight
injury and ageing. Real effects: perceive ranges, walk speed,
emotion baselines, reading speed, allergy-safe helping.
Accommodations: craftable wooden cane and reading glasses restore
most function. Verified headless: varied archetypes/quirks/
conditions across founders, drive goal switches to mastery when
mastery satisfaction is emptied, mobility speed 0.75 -> 0.90 with
cane, poor vision cannot see at 250px where normal vision can,
0 page errors. A1-A9 and pastime suites re-run PASS.

## BUILD #0514 — Thoughts/mood/stress/focus/wants

Parent: BUILD #0513 61fe8c5. Gate 1 accepted 9/9 by ChatGPT review
of #0513 (P0 1/12, checklist 2/18, verified release 1%).
Study: Sims utility advertisements, Dwarf Fortress thoughts/
preferences/focus, RimWorld need->thought->mood pipeline, CK3
stress/coping, Project Zomboid books (development/GAME_STUDY.md).
Implemented own code: event thoughts with mood value, expiry and
per-label stack cap; situational thoughts (hungry/thirsty/sick/cold/
fed); mood target from thought sum + drive satisfaction; stress
0-100 from negative thoughts + unmet drive pressure (anxiety/low
spirits amplify); focus % from drive satisfaction; current want
from top drive + fear + preferences (food/activity/weather);
fulfilling a want or doing a loved activity gives stronger
thoughts and aspiration points; high stress biases pastimes toward
archetype coping behaviour. Feelings tab lists thoughts with
remaining hours, mood target, stress, focus, want, fear, loves.
Verified headless: want/fear/prefs present, mood target hungry
-3.7 vs fed +1.3, focus 104%, stress 23, pastime suite PASS,
0 page errors.

## BUILD #0515 — Unified elapsed-time survival engine

Parent: BUILD #0514 8efc274. One authoritative advanceTime(mins,mode)
entry for realtime clock, skips and offline catch-up, all into
drainNeeds with identical internal steps (<=30 game-minutes) and
LOD replenishment cadence by accumulated elapsed time (was caller
step size: 5 realtime vs 30 skip vs 60 offline). Psychology fixes:
stress moves by elapsed time (exponential rate), situational
thoughts feed stress, focus bounded 40-130.
Equivalence fixture (seed 424242, food/water set 6, +1440):
single 227ms, 24x60 243ms, 144x10 433ms; alive 6/6 all, HP equal
all, water max diff 0.97; food differs by discrete eating events
at decision boundaries (documented intentional difference, needs
drain itself is chunk-invariant). A1-A9 re-run 14/14 PASS.
NOT RUN: 1/10/100-year package, phone FPS.

## BUILD #0516 — Fixed-step simulation equivalence

Parent: BUILD #0515 455708e. Skip/offline time now runs through a
fixed-step accumulator: exact 5-game-minute quanta regardless of
external chunking, fractional remainder carried and persisted in
saves (simRemainder). Realtime stays fractional for smooth movement.
skipping/mode scheduling explicit by mode, not chunk size. Brain
cadence fixed 360 game-minutes in both modes (was 30 realtime /
1440 skipping). Shadowed mindTick renamed bodyTick and actually
called; energy/hormone/light/cold deltas elapsed-scaled to the
360-minute cadence. Equivalence +1440 seed fixture: single/hourly/
10-min chunks all alive 6/6, HP identical, energy/warmth within
behaviour-randomness tolerance, food/water discrete eating/drinking
events documented. Day skip ~300ms headless. A1-A9 14/14, pastime
PASS. NOT RUN: 1/10/100-year, phone FPS.

## BUILD #0517 — Remainder restore + body elapsed audit

Parent: BUILD #0516 5209d5c. simRemainder now restored and
validated on load (0<=r<5, legacy saves default 0). Warmth delta,
dark fear, cold mood and libido drift elapsed-scaled to the fixed
360-minute brain cadence. Realtime movement remains fractional by
design (smooth rendering); survival quanta, brain cadence, body
effects and mode scheduling are chunk-invariant. A1-A9 14/14,
pastime PASS.

## BUILD #0518 — Master directive + daily schedules

Parent: BUILD #0517 720edfc. development/MASTER_DIRECTIVE.md saved
as standing order. Oblivion-package daily schedules per NPC from
job/archetype/quirks (night owl/early riser shift wake/bed, social
archetypes evening discuss, others write/help): sleep, morning
routine, work, midday meal/talk, work, family/neighbours, wind-down.
Schedule biases pastime choice; survival needs interrupt schedule.
Priority tab shows current schedule block. Pastime + A1-A9 PASS.

## BUILD #0519 — Realtime accumulator + render interpolation

Parent: BUILD #0518 694af8a. Realtime now routes through the same
5-game-minute fixed-step accumulator as skip/offline (no bypass);
drawn positions ease toward authoritative positions each frame
(render interpolation, snap beyond 400px). A1-A9 14/14, pastime PASS.

## BUILD #0520 — Render/simulation separation guard

Parent: BUILD #0519 b0d88fd + REA docs 7f03e88. Interpolation swap
now guarded by _interp flag: authoritative coordinates restored
before any re-swap and after the people draw loop, so a missed
restore can never feed display coordinates into simulation.
Pastime PASS. REA run recorded in development/TOOLS.md.

## BUILD #0521 — Simulation boundary + utility plan chains

Parent #0520 5bca1e7. Authoritative p.x/p.y never overwritten:
draw loop uses a read-only display proxy (x/y from _rx/_ry, all
other reads/writes forwarded), furnace restore removed, _interp
gone. Utility plan chains in brainTick: food/water/rest scored,
explicit plan {goal,source,utility,steps,replans} on the mind,
urgent needs already interrupt schedules/pastimes. __plan hook.
Pastime PASS.

## BUILD #0522 — Utility plan chains

Parent #0521 fc31f98 (boundary proxy; utility patch initially
failed on anchor and was NOT in #0521 — corrected here).
brainTick scores food/water/rest utility, builds explicit plan
{goal,source,utility,steps,replans}, clears when satisfied.
__plan hook. Pastime PASS.

## BUILD #0523 — Boundary hardening + plan executor state

Parent #0522 3cd1206. Display proxy now blocks x/y writes with a
console warning. Plan executor state wired into existing physical
survival branches: travel to water -> drank -> plan cleared;
travel to berries -> picked berries (real bush depletion, +2
inventory, regrow timer). Pastime PASS.

## BUILD #0524 — Economy: chunks, coins, trading

Parent #0523 45ee180. Gold/silver veins minable into Gold chunk /
Silver chunk (metal-axe owners). ITEM_VALUE + scarcity marketPrice.
wealth/pay/tradeItem with conserved transfer, overpay+change,
tradeLog, money concept learned by trading (known.money, memory,
discovery). Hungry NPC with wealth buys berries from surplus
neighbour. Coins ONLY in coinEra (2+ settlements communicating):
mintCoins converts chunks to gold/silver coins, chronicle first
coins. Headless ECON PASS: silver chunk bought berries, seller
wealth 10, money known, mint blocked pre-coin-era, 0 errors.

## BUILD #0525 — Economy repair

Parent #0524 0016445. Gold/silver mining reachable (metal-axe
owners enter mining branch). pay() atomic-validated before
mutation; overpay chunk accepted as agreed price when seller has
no change. Mint value conserved (gold chunk -> 8 gold + 1 silver
coin = 25). coinEra requires 2+ settlements AND trade contact.
ECON PASS.

## BUILD #0526 — Connected economy

Parent #0525 6441eaf. coinEra requires trade between distinct
settlements. Prices smoothed max 20% move. Merchant role emerges
(richest adult, wealth>=10, chronicle). ECON PASS.

## BUILD #0527 — Merchant behaviour, daily prices

Parent #0526 ad7f5a6. Prices update once per game day (smoothed
20%), repeated reads stable. Merchant buys surplus berries/bread,
hungry neighbours buy from merchant stock. ECON PASS.

## BUILD #0528 — Road tiers in A*

Parent #0527 a76defa. Desire-path wear now wins in pathfinder:
trail x0.9, dirt x0.75, cobble x0.55 cost. roadTier/__roadTier.
REA second run recorded.

## BUILD #0529 — Insane overhaul polish

Parent #0528 32b146c. Merchant surplus-buying branch fixed
(unreachable). RCT price refusal with thought. GOAP-lite planner
(own code) __goap. IAUS needCurve in utility scoring. Settlement
pillars prosperity/food/loyalty/security. Road tier visuals
trail/dirt/cobble. Research RCT/AoE/Cossacks/M&B/Kenshi + OSS
inventory in GAME_STUDY. ECON + PASTIME PASS.

## BUILD #0530 — Horses

Parent #0529 d0afb2a. 6 wild horses spawn, drawn large brown.
Adults feed berries to build trust; trust>=3 tames (owner, chronicle,
memory). Riding speed x1.8. Pastime PASS.

## BUILD #0531 — Carts, tax, militia upkeep

Parent #0530 74852e2. Horse+10 wood builds cart (+40 carry).
Mayor collects daily silver-coin tax from wealthy. Guards/soldiers
eat upkeep bread daily (Cossacks lesson). REA third run exit 0.
ECON + PASTIME PASS.

## BUILD #0532 — Visual overhaul + stabilize

Parent #0531 2086411. Clock panel compact 3-col (was half screen),
animals scaled down, GOAP plan computed in brainTick, horse
approach task before feeding. Screenshot verified headless.
Pastime PASS.

## BUILD #0533 — Sim polish, growth, year-skip speed

Year skip timed out >180s headless (518k 1-min quanta). Coarse
30-min quanta for long skips, 240-min parts, 200ms slices.
Day advance measured 196ms, 6/6 alive. Housing/food growth gate
in settlement pillars.

## BUILD #0534 — Settlement scheduler + year benchmark

Year benchmark #0533: 74,952ms headless, 9/9 alive (6 founders +
3 births), actions eating/drinking/sleeping/planting/wood, 0 errors.
Was timeout >180s. settlementTick accumulates elapsed (was
mins<30 return disabling founding), founders migrate on foot
(no teleport).

## BUILD #0535 — Migration executor

migrateTo walked physically via walkTo in brainTick (survival
interrupts food/water<=3), arrival memory, goal cleared.

## BUILD #0537 — Migration pacing + arrival membership

walkTo uses actual elapsed mins capped 30 (was hard 360 =
16,200px/tick). Settlement membership pending until arrival.

## BUILD #0538 — Migration lifecycle

Settlement members empty until each founder independently arrives;
arrival adds member exactly once + history entry.

## BUILD #0539 — Migration invalid-target outcome

Non-finite migration target clears goal with memory, no false
arrival/membership.

## BUILD #0540 — World detail

Contact shadows under trees/rocks/bushes, stronger grass tufts.
Screenshot verified.

## BUILD #0541 — Strict migration validation

Number.isFinite (rejects null/string coercion).


## BUILD #0542 — Settlement scheduler persistence + transcript verdict

- Parent implementation baseline: BUILD #0541.
- Save schema advanced to v3. `settlementAcc` is serialized with each world save and restored on load. Restored values must be finite numbers and are clamped to the scheduler's valid sub-day range (0–1439.999 game minutes). Older v1/v2 saves without the field default to 0; their existing worlds remain loadable.
- Transcript verdict now includes both `sameSpeakerConsecutive` and `shortConversations` as FAIL conditions, in addition to the existing empty-line, non-participant, duplicate-consecutive, monologue and unique-line checks. Fewer than three conversations remains INSUFFICIENT DATA.
- Source-level verification: save payload contains `settlementAcc`; load restores finite values and applies the legacy default; verdict predicate references both counters. JavaScript syntax and runtime round-trip scenarios require independent headless verification by Muse before acceptance.
- Not claimed here: browser-executed save/reload tests, transcript fixture tests, phone testing, or Pages deployment verification.

## BUILD #0543 — Physical GOAP food executor

- GOAP food preconditions now distinguish a live berry source and an
  affordable food-holding seller. The planner chooses purchase before
  gathering when both are available because purchase has lower action cost.
- Adult hunger now runs through a physical executor: travel to seller or
  berry bush, transfer actual stock or deplete the bush, add inventory,
  consume a real carried serving, restore food, and clear the plan.
  A completed travel step alone never satisfies the food goal.
- Failed/missing seller, depleted bush, rejected trade, and stalled travel
  invalidate the current target and schedule a retry/replan. A failed
  purchase can select gathering on the next plan. Gathering targets use
  stable world coordinates so an in-progress plan can resume after JSON
  save/load; runtime object identity is not required.
- Deterministic isolated executor harness: PASS — 10 scenarios covering
  gather-plan selection, multi-tick movement, gather target save/load
  continuation, bush depletion, +2 inventory, eating/+5 food/plan clear,
  affordable purchase selection, seller stock transfer, purchase/eat,
  missing seller failure, non-finite seller target rejection, and
  failure-driven switch to gathering.
- Both embedded JavaScript script blocks compile using Function constructor.
- Verification boundary: these are isolated executor tests with mocked
  movement/trade/world helpers plus source syntax checks. Full browser
  integration, real pathfinding/obstacle scenarios, actual browser save
  round-trip, long-skip survival benchmark, device FPS, Pages deployment,
  and Muse acceptance are NOT claimed; require independent Muse run.

## BUILD #0544 — Physical merchant shop and succession

- Added a persistent Town Market with a fixed world position and separate
  food stock, sales count, gross profit ledger, owner identity, and restock
  history. Save schema advanced to v4; the shop object is included in save
  data and restored with malformed/negative food stock entries rejected.
- Merchant election opens the shop for an eligible adult with sufficient
  wealth. The shopkeeper returns to and remains at the storefront; the
  shopkeeper restocks Bread/Berries from communal stockpile surplus while
  preserving a three-unit reserve and capping each shop item at twelve.
- GOAP now sees stocked shops as buy sources. Customers travel to the fixed
  storefront, and a purchase is rejected unless both buyer and shopkeeper
  are physically within the shop radius. Payment uses the existing atomic
  currency path; stock decreases, customer inventory increases, sales and
  gross profit update, and buyer/seller memories record the transaction.
- The central validated death transition invokes merchant succession. An
  eligible adult family member is preferred; otherwise the strongest
  eligible adult inherits the shop. Ownership and remaining stock persist.
  If no adult exists, the shop is left vacant for later succession.
- Deterministic isolated harness: PASS — 9 cases covering merchant election,
  surplus restocking/reserve, physical sale and profit, remote-buyer denial,
  GOAP shop selection, multi-tick customer travel/purchase, consumption and
  plan clearing, adult-child succession, and JSON persistence of ownership,
  stock, sales, and profit.
- Both embedded JavaScript script blocks compile with Function constructor.
- Verification boundary: isolated harness uses mocked payment, movement,
  world stockpile, and chronicle helpers. Full browser storefront rendering,
  actual browser save/reload, pathfinding obstacles, offline progression,
  live Pages deployment, and Muse acceptance are NOT claimed.


## BUILD #0545 — Public treasury, tax revenue, and guard payroll

- Settlement leadership now appoints the elected leader as Mayor. A once-per-world-day government tick collects one actual Silver coin from each living non-Mayor citizen with wealth of at least 10 who physically holds a Silver coin. Tax coins transfer into the public treasury; no abstract balance is created.
- The treasury tracks its Silver coin balance, cumulative tax receipts, cumulative guard wages paid, shortage days, daily idempotency markers, rotation cursor, and a bounded 240-entry ledger. Each tax deposit, wage payment, and wage shortage records day, person, coin delta, resulting balance, and reason.
- Every living Guard/Soldier aged 13+ is owed one Silver coin per world day. Payroll transfers real Silver coins from the treasury into the guard's inventory. Unfunded wages become per-guard coin arrears; partial payments are recorded, arrears carry forward, and the next daily payroll rotates its starting guard to reduce fixed-order starvation. Treasury exhaustion never creates coins or drives the balance negative.
- Removed the former mayor-personal tax transfer and guard food/upkeep pseudo-wage branch. Taxes now belong to the settlement, not the Mayor; guard pay is a real inventory transfer. The Settlement panel displays treasury balance, receipts, wages, shortage days, and the latest ledger entries.
- Save schema advanced to v5. Treasury and ledger persist; load sanitizes balance/counters/day markers and filters malformed ledger rows. Older saves default to an empty treasury.
- Deterministic treasury harness: PASS — tax deposits transfer exactly one existing Silver coin per eligible citizen; no coin is minted for citizens with no Silver coin; full payroll transfers actual coins; exhausted treasury leaves zero balance and creates arrears; partial payroll preserves unpaid arrears; next-day payroll clears arrears when funded; daily idempotency prevents duplicate collection/pay; rotating order changes the first recipient; ledger balance arithmetic remains conserved.
- Source checks: build/menu labels #0545, updater build 545, save schema v5, treasury save/load/sanitation, government tick wired into simulation tick, legacy Mayor tax and Guard upkeep branches removed, and Settlement ledger UI present.
- Verification boundary: deterministic harness validates treasury accounting and payroll rules; JavaScript parse checks are reported separately. Full browser UI interaction, browser save/reload, multi-year economy balance, pathfinding, Pages deployment, and Muse acceptance are not claimed pending independent verification.

- Ordering refinement: government payroll/tax now runs immediately after the daily society tick, so the elected Mayor is established before tax eligibility is evaluated. It remains idempotent by world day and runs on realtime and day-boundary skip progression.


### BUILD #0545 start-fix deterministic verification — final corrective SHA 1d511389e6a7fbfe6e6aeabb79ff69ee45103a29

Executed against the exact index.html fetched at this SHA:

- Embedded JavaScript: PASS, both script blocks compile.
- Founder start layout: PASS, six founders arranged as three separated pairs; minimum pair distance 90px.
- Separation: PASS, exact coincident two-NPC fixture separates to 39px; minimum intended gap is 38px.
- Terrain generation: PASS, seeded actual generate() function produced zero trees, rocks, bushes, flowers, grass tufts, or ground patches in the protected starting clearing.
- Wolf spawn: PASS, all four deterministic wolves remain at least 950px from the starting fire. Test forced the random sampler to its worst-case spawn and exercised the far-side fallback.
- Movement: PASS, actual walkTo() function with a mocked empty path returns false and leaves coordinates unchanged; a valid one-waypoint route advances the NPC by 45px in the one-minute fixture.
- First introductions: PASS, actual socialTick() / socialTickOne() functions with six founder fixtures create three simultaneous independent conversations involving all six founders within three one-minute ticks. The movement helper is stubbed in this conversation-scheduling fixture; movement is tested separately above.
- UI/source invariants: PASS, collision-aware label candidates, collision-aware speech placement, compact scroll-safe menu card, initial fire/board coordinates, no duplicate generic prop shadow, softened ground patches, and reduced winter snow caps.
- Total deterministic checks: 15/15 PASS. Additional first-hour social fixture: 3 conversations / 6 unique participants.

Limitations remain explicit:
- No real browser screenshot was captured. Chromium exists in the execution environment, but external network access is unavailable and the GitHub source could not be transferred into a local browser session. No screenshot is fabricated.
- No live Pages deployment or Muse acceptance is claimed. The GitHub Actions push-run query and commit-status query returned no runs/statuses for the corrective SHA.
- This is a deterministic code-level start audit, not a substitute for Muse's deployed browser screenshot and first-hour visual inspection.

## BUILD #0548 — opening camera, camp perimeter and compact menu

Code commit: 21976b7d428f74bdacb49e0de66f73ff362fa64a

- Opening camera: PASS, camera is deliberately re-framed after save loading around world centre (1145,770), clears any follow-person camera lock, and selects a viewport-adaptive zoom in the 0.58–0.82 range. Simulation/save state is not reset.
- Responsive viewport fixture: PASS, all six existing founder coordinates plus campfire and message board remain inside simulated 320×568, 390×844, 768×1024, 1366×768 and 1920×1080 viewports.
- Founder layout: PASS, all six original founders and their coordinates remain unchanged.
- Camp perimeter: PASS, deterministic seeded detail adds 112 grass tufts, 24 small field stones and 9 fallen logs in a ring 350–555px from camp centre. The central 320px remains intentionally uncluttered. Decoration is drawn only; it does not add harvestable objects or new simulation systems.
- Menu: PASS, menu card width reduced from 420px to 300px maximum, title/buttons reduced, primary action renamed “Enter World”, and New Game / Save Game are under a native details element collapsed by default. Existing action IDs and handlers are preserved.
- Build marker and update checker: PASS, both report BUILD #0548.
- JavaScript syntax: PASS, both embedded script blocks compile.
- Deterministic source/viewport checks: 13/13 PASS.

Limitations:
- This is code-level and calculated viewport evidence, not an actual browser screenshot. Muse must verify the deployed #0548 build visually, especially the grass/stone/log density and menu proportions.
- GitHub Pages deployment and Muse acceptance are not claimed until their actual results are available.


## BUILD #0549 — founder framing, compact clock and green clearing

Parent HEAD: cd6c036802913f9764b7fb77cc690bb5f6a772fd
Code commit: cfc157a4bccedb8948ea754bf309c24914f6c6be

- Opening camera: after save loading, fits the first six living founder records plus campfire and message board to the actual viewport. It centres on their actual positions and derives zoom from viewport dimensions. No NPC coordinates or simulation/save state are changed.
- Phone viewport fixture: PASS — at 320×568, the original six founder positions, fire, and board remain within the calculated viewport with safety margins.
- Clock: PASS — native collapsed details panel. Date and Expand affordance remain visible; time, skips, and utility buttons are inside the disclosure. Removed old click-anywhere toggle and Hide control.
- Clearing: PASS — deterministic irregular green meadow ground plane; 230 grass/flower detail candidates, 34 edge-stone candidates, and 12 fallen-log candidates. Fire/board and founder footprints are protected. Visual only.
- Terrain patches: PASS — removed 18 broad distant meadow ellipses and replaced broad patch ellipses with low-opacity irregular polygons.
- Build marker/updater: BUILD #0549. JavaScript syntax: PASS (2 embedded script blocks). Deterministic source and 320×568 fit checks: PASS (13/13).

Limitations: source-level and calculated viewport verification only. No browser screenshot, Pages deployment, or Muse acceptance is claimed; Muse must visually verify the deployed opening frame and meadow.


## BUILD #0550 — campfire founder grouping, closer camera, no blob patches

Parent HEAD: d5e75192273cb91e26a4f12c0eb8e6e7b4b177a8
Code commit: a4ab40f19c77bca2fca1946593c2bde34b73b899

- Founder formation: fresh world starts the six founders in a compact ring around the campfire. A guarded one-time migration aligns only a pristine six-person, day-one, zero-elapsed-time save. Existing progressed saves and later NPC movement are not reset.
- Camera: camp-centred at (1080,770), zoom 0.78–0.92, substantially closer than #0549. The board remains in frame.
- Phone/responsive fixture: PASS at 320×568, 360×800, 390×844 and 768×1024. All six founder screen positions are within the centre third and all six plus fire and board remain in viewport.
- Ground: removed decorative patch generation and the entire broad patch renderer. Replaced the previous two-mark tile texture with nine deterministic tiny speckles per land cell at close zoom. No broad patch polygons remain in the terrain patch layer.
- Clock/menu: native collapsed clock and collapsed More options remain unchanged.
- Build marker/update checker: BUILD #0550.
- JavaScript syntax: PASS (2 embedded script blocks). Deterministic source and viewport checks: PASS (15/15).

Limitations: no live browser screenshot, Pages deployment, or Muse acceptance claimed. Muse must verify that deployed NPCs read at intended scale and that no remaining shadow/prop/path ellipses dominate the view.


## BUILD #0551 — first-hour camp introductions and snow-ellipse removal

Code commit: b436af6a3c6ce5647283a74f7e17de986ee17383

- First-hour founder behaviour: after the normal social/conversation scheduler runs, healthy adult founders who are not already in a conversation/group are held within a 175px campfire radius while `totalGameMins < 60`. Their old pastime is cleared so a previously selected exploration route cannot resume. Existing socialTick conversations remain in control and may approach one another naturally. The lock yields to urgent low food/thirst and exhaustion; after the first in-world hour, normal autonomy resumes.
- Ellipse source audit: removed the three white snow ellipses on winter tree branches, the pale canopy snow ellipse, and the winter pond-ice ellipse. Falling snow particles remain. Existing ground speckle texture remains unchanged. Other deliberate ellipse uses (tree canopies, pond water, contact shadows) are not blanket-disabled.
- Build marker and update checker: BUILD #0551 / MY_BUILD=551.
- Source checks: PASS — both embedded JavaScript blocks compile; first-hour gate is after socialTick and before normal sleep/task selection; active conversation/group participants remain exempt; camp radius and old-pastime clearing present; snow-cap/pond-ice ellipse sources absent; snowfall particles and ground speckle texture retained; UI and updater markers agree.
- Verification boundary: source-level checks only. No live browser screenshot, GitHub Pages deployment, or Muse acceptance is claimed. Muse must confirm the actual visual scene and that all six founders remain socially engaged around the fire during the first in-world hour.


## BUILD #0552 — terrain ellipse-patch removal and movement regression fixture

Code commit: 72ee610a18882ccf48a5bcfde5532116290c9706

- Terrain ellipse audit found three remaining broad/patch-like renderers: 70 large translucent snow-cover ellipses; worn-path tile stamps (17×13 ellipses); and 34 flat oval gravel/stone marks in the founder meadow. Removed those oval renderers. Snow now uses small sparse square flecks, worn paths use four tiny deterministic tread flecks per worn tile, and meadow gravel uses irregular six-point chips. The earlier broad patch array/renderer remains absent; nine seeded fine ground speckles per land cell remain.
- Movement regression fixture: six founders started at the #0550 clustered positions and moved toward six distinct destinations for 180 one-minute steps. A deterministic spatial-hash separation pass (same 48px cell, 38px minimum separation, 24+8 relaxation passes as current source) was applied each tick. Results: minimum observed post-movement pair gap 95.19px; zero frames below 24px; maximum displacement 45px/min; zero invalid coordinates; all six reached their assigned destinations by minute 15 and remained stable through minute 180. Sampled positions recorded at minutes 1, 15, 30, 60, 90, 120 and 180.
- Test boundary: this is a deterministic algorithm-level movement/separation fixture using the current movement speed and separation parameters; it is not a live browser run of the complete walkTo/pathfinding/obstacle stack. Muse must still visually verify post-hour movement and absence of stacking in the running game.
- Source checks: PASS — both embedded JavaScript blocks compile; build/updater markers agree at #0552; all three identified terrain oval renderers absent; replacement gravel/path/snow textures present; fine ground speckle retained; old broad patch generator remains absent.
- No live browser screenshot, Pages deployment, or Muse acceptance is claimed for #0552.


## BUILD #0554 — conversation turn-taking, introductions and landmark directions

Code commit: b883b134f7daf508a78643d0a6658ed83a26c199

- Conversation scheduler: replaced catch-up multi-line emission with a single dialogue turn per simulation tick. Each emitted turn clears both participants' speech bubbles, then publishes only the active speaker's line. This prevents a large elapsed-time tick from collapsing several alternating replies into one visible bubble.
- Dialogue plan repair: consecutive planned lines from the same NPC now receive a context-sensitive listener acknowledgement before the next line. This preserves alternating speaker ownership and supplies a relevant bridge for questions, apologies, directions, food needs, and weather/warmth.
- First meetings: the plan records whether the pair has met before; the transcript analyzer now checks that the first two recorded lines introduce the two actual participants in order.
- Landmark directions: when one NPC knows a location the other does not, the learner asks how to reach it and requests a landmark. The knowledgeable NPC describes a known landmark, compass direction, approximate distance band, and target. The learner repeats the route for confirmation. On successful knowledge transfer, the route is retained in the learner's memories. Raw world coordinates are no longer spoken as directions.
- Deterministic helper fixture: PASS — alternating turn repair; first-meeting introduction order fixture; known campfire-to-pond route resolves to east; exactly one dialogue line is emitted per eligible tick; all five fixture turns are delivered in order.
- Fixture transcript (synthetic helper test, not a live NPC/browser transcript):
  - Avery Reed: "Hello, I am Avery."
  - Morgan Vale: "I understand. I had not considered it that way."
  - Avery Reed: "Do you know where the pond is?"
  - Morgan Vale: "I can help you find it."
  - Avery Reed: "Thank you."
- Exact-source checks: PASS — both embedded JavaScript blocks compile; build display/menu and updater markers agree at #0554; single-turn scheduler wired into socialTickOne; landmark directions wired into buildPlan; same-speaker alternation normalization wired into buildPlan; transcript analyzer includes first-meeting and direction failure counters.
- Verification boundary: the deterministic fixture exercises the conversation helper functions, not the full running NPC world. No real in-game conversation transcript, live browser screenshot, Pages deployment, or Muse acceptance is claimed for #0554. Muse must verify first introductions, contextual replies, and a genuine ask/give landmark exchange in the deployed game.


## BUILD #0555 — real campfire landmark fallback and direction-request audit

Code commit: 7864d90de33c94f026cf7f23cd56e8cdfcc34f92

- Defect found during #0554 review: landmark direction calculation only searched an NPC's personal `known` map. A guide could know a destination but lack a separately recorded landmark, even when the world had a real shared campfire.
- Fix: direction calculation now includes actual campfire coordinates as candidate landmarks, while excluding any landmark coincident with the requested destination. It still prefers the closest known landmark to the listener and uses the existing eight-way compass and approximate distance band.
- Audit correction: every knowledge-sharing direction request is now tagged as a direction exchange, even when the route calculation fails. The transcript analyzer therefore flags missing landmark instructions instead of silently omitting those attempts.
- Regression fixture: PASS — eight compass directions (E, SE, S, SW, W, NW, N, NE); campfire fallback chosen as origin; eastward campfire-to-pond route; alternating speakers; first-meeting fixture order; one emitted line per eligible conversation tick; all planned fixture lines delivered.
- Exact source: both embedded JavaScript blocks compile. The fixture is executed against the helper source extracted from the exact #0555 HTML, with a campfire fixture at (100,100).
- Synthetic fixture transcript:
  - Avery Reed: "Hello, I am Avery."
  - Morgan Vale: "I understand. I had not considered it that way."
  - Avery Reed: "Do you know where the pond is?"
  - Morgan Vale: "I can help you find it."
  - Avery Reed: "Thank you."
- Verification boundary: this is deterministic helper-level regression evidence. It does not prove a real NPC has yet initiated and completed a direction exchange in the live browser. Muse screenshot/transcript verification remains required. No Pages deployment is claimed.


- Build-marker follow-up: the first #0555 code commit retained the prior #0554 visible/updater labels. Corrected immediately in marker-only commit 2642910f3478abc0dc76a4dd75f7375e56925d27. Both visible labels and `MY_BUILD` now report #0555; both embedded scripts compile after the marker correction.


## BUILD #0556 — floating action emojis and animated resource feedback

Code commits:
- bc09a7f90afd8f6275c391b4e8af8de08639b5e7 — first renderer integration
- 908d007bd5967d43959e3e42744a75113791b1dd — actual action coverage, meeting precedence, all-NPC display
- 5b6350d1140a3aaa8afa93ccc197bc229fe9b2d2 — visible and update-checker markers set to #0556

Implemented in the existing canvas renderer; this is presentation only and does not create a new action/AI system:
- Floating emoji medallion above each visible, non-dead, non-inside NPC, with a gentle vertical bob.
- Action mapping: 🪓 woodcutting/tree strikes; ⛏️ mining/stone gathering; 🫐 berry gathering; 🔍 inspecting/exploring; 🎣 fishing; 🔥 fire tending/relighting; 💬 talking/introductions; 😴 sleeping/resting; 🍞 eating/cooking; 💧 drinking; 🏠 building/construction.
- Tool/arm swing is animated for tree, rock and bush harvesting actions.
- The corresponding nearby tree, rock or berry bush receives a small temporary shake while a matching worker is close enough. Resource state and authoritative coordinates are not modified by the visual effect.
- First-hour “Meeting the others at the campfire” maps to 💬 (conversation precedence over fire).
- Idle walking has no action icon. Icons are drawn for all NPCs, not only the selected person.

Regression fixture run against the exact #0556 action-emote helper source:
- PASS: chopping wood, walking to harvest wood, hitting tree, mining, gathering stone, gathering berries, inspecting, fishing, tending fire, meeting at campfire, talking, sleeping, eating, drinking, building, and idle walking.
- 15 expected icon mappings matched; idle walking correctly returns no icon.
- Both embedded JavaScript blocks compile.
- Build labels and updater marker all report #0556.
- Resource shake is visual-only and limited to nearby workers whose action category matches the resource category.

Screenshot description for Muse (design description, NOT a captured screenshot): in the normal world view, a small dark circular badge with the relevant emoji floats roughly 49 world-pixels above each NPC and bobs gently. During chopping/mining/berry harvesting, a short tool-arm swing is visible and the nearby matching tree/rock/bush trembles subtly. The icon changes when the NPC's action changes; idle NPCs show no badge. At the campfire introduction, founders show 💬 rather than 🔥.

Verification boundary: no live browser screenshot or Pages deployment was captured in this run. Muse must inspect the deployed #0556 build for icon readability, positioning, animation smoothness, action-to-icon correctness, and whether shaking is visible without making resources look unstable.


### BUILD #0556 action coverage follow-up

Code follow-up: b94fb2d954cc5d4ff6872ad1d00420480fa9256d

- Audited 87 distinct literal NPC action assignments in the current source.
- Expanded mapping for wood collection/tool crafting, looking around new ground, discussing/teaching, and furnace construction-site work.
- Exact-source action audit now maps these additional action strings: "Collecting wood from camp" → 🪓; "Crafting a stone axe" and "Making a wood axe" → 🪓; "Looking around new ground" → 🔍; "Discussing" and "Teaching" → 💬; "Walking to the furnace site" → 🏠.
- Remaining unmapped actions are intentional neutral/travel/support/medical/reading/planting/idle or non-user-facing status strings; no fabricated category icon is assigned to them.
- This follow-up retains the original 16-case regression mapping and both embedded scripts compile.


## BUILD #0557 — Muse feedback: action icon collision correction

Code commit: f2725a8ca8f5e7d306d4f7442d545acdda5d1c28

Muse screenshot #0556 reported that floating action icons obscured speech bubbles and labels. Corrective changes:
- Reduced badge radius from 17px to 11.5px and emoji font from 23px to 16px.
- Moved the badge laterally beside the NPC (25 world-pixels from its centre), with deterministic side selection per NPC.
- Reduced bob amplitude while preserving the gentle floating motion.
- Calculate the speech-bubble visibility window before drawing the icon. When that NPC's speech bubble is active and speech display is enabled, suppress its action badge for the same frame; render the speech bubble normally.
- Kept harvesting arm/tool swing and nearby matching resource shake unchanged.

Source verification:
- Both embedded JavaScript blocks compile.
- Badge-size, lateral-offset, and speech-visibility gate checks pass.
- Speech bubble render path remains active.
- Harvest swing and resource-shake render paths remain present.
- Both visible build labels and update marker identify BUILD #0557.

Screenshot description for Muse (design description, NOT a captured screenshot): the action emoji appears in a smaller dark circular badge just to one side of the NPC, rather than directly over the head/name label. While the NPC's speech bubble is visible, the icon disappears; when speech ends, it returns. During harvesting, the tool swing and matching resource shake remain visible.

Verification boundary: no live browser screenshot or Pages deployment captured in this run. Muse must verify actual deployed appearance, including side placement around dense groups, no label/bubble overlap, speech hide/restore timing, and unchanged harvesting animation.


## BUILD #0558 — settlement formation, campfire-centred placement and first-month housing gate

Parent HEAD: 85cd32d7202bc0f7351f410c8b08b917aa29baa1
Code commit: c25b0a536979838d969c54dceed4373bd4417ab2

- Muse acceptance: #0557 PASS — action icons readable and speech clear.
- First-month gate: PASS at source level. The main hut construction branch, family-hut branch, and secondary settlement founding/outpost branch all require `totalGameMins >= 30 * 1440`. Day 1 through day 30 therefore cannot create or advance a hut, create a family hut, or found a secondary settlement with its outpost hut. Existing progressed saves are not reset.
- Main hut placement: replaced the fixed offset near the campfire with a deterministic candidate search around the campfire. Candidate sites remain outside the fire apron, message-board approach corridor, pond exclusion area, world-edge margin, and 260px clearance from existing structures.
- Family hut placement: uses the same placement rules around the established main hut, with a wider ring and structure-clearance checks. It no longer relies on repeated random offsets that can keep landing in obstructed locations.
- Existing NPC construction/material/progress rules and visual structure stages are unchanged. This build does not introduce roads or new settlement systems; existing path wear continues to emerge from NPC movement.
- Exact-source invariant checks: PASS — all three first-month gates, campfire ring placement, family-hut spacing, board-corridor avoidance, pond avoidance, existing-building clearance, and visible/updater build markers (#0558) verified.
- Verification boundary: source/invariant checks only. No live browser simulation, browser screenshot, Pages deployment, or Muse #0558 acceptance is claimed. Muse should inspect the first month (no houses), then advance beyond day 30 and verify that the first hut sits near the campfire without blocking the fire-to-board approach, and that later family huts are sensibly spaced.

- Deterministic placement fixture: PASS — with the actual campfire (1080,770), board (1160,650), and pond geometry, the first hut candidate resolves to (889.1,898.3). It clears the fire apron (230px), board (380px), fire-to-board approach corridor, pond exclusion, and world bounds. A family-hut candidate resolves 390px from the first hut and also clears the fire and board approach.
- JavaScript syntax: PASS — both embedded script blocks compile from the committed #0558 source.

## BUILD #0559 — day-one survival and LOD skip mortality correction

Parent HEAD: 982e14c325948fc740bcfa12d78b59b20d07a615

Code commits:
- a981063f60911d011cc0cdba7dd0266e9a30dc70 — remove the inspection/knowledge prerequisite from LOD access to nearby real pond and berry-bush resources; use actual pond proximity and deplete a real available berry bush.
- 450eae1a55a2d6ea4324d3fc8aba94554e6050f6 — correct the LOD reach calculation to use the accumulated 30-minute LOD interval rather than the final caller step; this is essential because the actual +1 Day UI sends 30-minute slices through advanceTime, which expands into one-minute drainNeeds quanta.

Root cause:
- The +1 Day UI advances in 30-minute slices. advanceTime(30, 'skip') selects one-minute quanta because the coarse-quantum threshold is 60 minutes.
- drainNeeds therefore receives 30 calls of one minute for each 30-minute LOD interval. The old LOD code calculated reach from the final one-minute step (40px), despite having accumulated 30 elapsed minutes. The pond and food bushes around the camp were consequently treated as unreachable; founders exhausted food/water and died.
- The LOD system also incorrectly required a founder to have inspected/recorded the pond or berry bush before it could consume a nearby resource during time skipping.

Fix:
- Capture `lodElapsed = p._lodAcc` before resetting the accumulator, then calculate reach as `lodElapsed * 45`, matching the established 45px/min travel budget.
- LOD water replenishment now checks the actual world pond and distance, not the NPC's prior inspection record.
- LOD food replenishment first consumes carried food as before; otherwise it selects the nearest available real berry bush within the accumulated travel radius, marks that bush depleted, sets its 12-hour regrowth time, and restores food. No free food is created and resource depletion remains real.
- Existing HP depletion and centralized `needsDeath` / `killPerson` death handling remain intact. No invulnerability or blanket HP refill was added.
- Build display labels and update checker: BUILD #0559 / MY_BUILD=559.

Regression test:
- PASS — 108 fresh-world seeds (1–100 plus 42, 99, 73421, 123456, 20261227, 0xDEADBEEF, 0xABCDEF01, 987654321).
- Each test starts six fresh founders at the actual six opening spawn coordinates, with empty inventories and empty prior knowledge, and runs 48 calls of `advanceTime(30, 'skip')`, matching the actual +1 Day skip's 48 half-hour slices.
- Test executes the exact committed `drainNeeds` and `advanceTime` source extracted from this HEAD, with the exact seeded RNG and generation call sequence for grass, trees, rocks and 240 berry bushes. The minimal `npcTick` test stub advances only `totalGameMins`; it does not run the full browser AI/brain/pathfinding stack.
- Result: 108/108 seeds PASS; all six founders alive after 1,440 simulated minutes in every seed (648/648 founder outcomes alive). At least 69 berry bushes remained available in the tested seeds; maximum consumed was 171 of the generated 240.
- Source checks PASS — both embedded JavaScript blocks compile; accumulated LOD interval used for reach; no inspection gate remains inside drainNeeds; pond and bush access use actual world resources; berry depletion/regrowth remains; lethal HP/death path remains; both build labels and updater marker match #0559.

Verification boundary:
- This is a deterministic source-level simulation of the exact skip/survival functions and actual seeded resource-generation sequence. It is not a live browser run and does not execute npcTick's full brainTick/pathfinding behavior. No live screenshot, Pages deployment, or Muse #0559 acceptance is claimed. Muse must verify the deployed #0559 +1 Day skip across fresh worlds and confirm all six founders survive while needs decrease and real bushes deplete.

## BUILD #0560 — one-year survival depth, fixed skip cadence, and responsive batching

Parent HEAD: 904d5bc7a79106ae2ab378a7d499a4f316e2de9f

Code commits:
- 64f44249518c58d4d74e77ed1783c581fded6cda — bound year-skip work per browser slice and reduce the long-skip batch from 240 to 60 game-minutes (two 30-minute simulation quanta).
- df18a8574c93f7b0de504c533bce8af8274369a4 — use one fixed 30-minute quantum for every skip/offline duration, independent of the outer UI chunk size; real-time remains one-minute.
- c99ddeebe351c6ce51a1c4a53390bb5d8404de28 — widen the persisted simulation-remainder clamp to 29.999 minutes to match the new 30-minute skip quantum.

Muse input:
- Muse #0559: three fresh live worlds completed +1 Day with 6/6 founders alive in each. This is recorded as live Muse acceptance, separate from the source-level tests below.

Defects found and corrected:
1. Caller-dependent simulation cadence: before this build, advanceTime selected 30-minute quanta only when an individual call was >=60 minutes. The +1 Day/+7 Day/+30 Day UI sends 30-minute outer chunks, so those durations ran one-minute npcTick/survival steps, while +1 Year used 30-minute steps. The same elapsed time could therefore execute a different number of AI decisions based solely on outer batching.
2. Browser responsiveness: the previous long-skip branch allowed a 200ms main-thread loop despite the comment promising approximately 12ms. It also submitted 240-minute batches (eight 30-minute NPC ticks) before checking for a yield.
3. Remainder persistence: with a 30-minute fixed skip quantum, valid accumulated remainders range up to 29.999 minutes. Save loading previously clamped this value to 4.999, which could discard elapsed partial skip time after reload.

Fixes:
- Skip and offline modes now always accumulate against a 30-minute fixed quantum; realtime mode remains one-minute. The fractional remainder carries across outer calls.
- Year/long skips now submit 60-minute outer parts (at most two internal 30-minute quanta per part) and use a 12ms browser-work budget before yielding to requestAnimationFrame. Other duration chunk sizes remain 30 minutes for day/month skips and 5 minutes for shorter async skips.
- Save loading accepts the full 0–29.999 minute remainder range. Save serialization already includes simRemainder.
- Visible build labels and updater marker identify #0560.

Regression and performance evidence (exact committed drainNeeds and advanceTime functions):
- Standard benchmark matrix: three fresh runs each at 1 day, 7 days, 30 days, and 1 year; identical seed 73421, six founders at the actual opening coordinates, actual seeded resource-generation sequence, and 30-minute skip quantum.
- All 12 runs: 6/6 founders alive, zero deaths, exact requested elapsed minutes, no leftover accumulator remainder.
- V8 survival-kernel compute-only timings (not full browser/world runtime): 1 day 1–2ms per run; 7 days 8ms; 30 days 32–33ms; 1 year 404–433ms. The year kernel runs 17,280 30-minute survival quanta.
- One-year outcome each run: all six founders HP 10, food 6, water 5.92; 10,776 berry regrowth events; 100 berry bushes available at the end.
- Fresh-world +1 Day regression: 108 seeds (1–108), six founders each, all 108/108 seeds pass (648/648 founders alive).
- Chunk invariance: the same one-year world was advanced in outer chunks of 5, 30, 60, 120, and 240 minutes. All five runs produced identical six-founder survival, final HP/food/water, 10,776 regrowth events, 100 available berry bushes, and zero fractional remainder.
- Negative control: one year with no berry bushes and no accessible water resulted in 0/6 alive with six recorded deaths. Survival is not made immortal by the fix.
- Remainder persistence fixture: five 5-minute skip calls produce a 25-minute saved remainder; the 29.999 load clamp preserves 25; one further 5-minute call executes exactly one 30-minute quantum and returns remainder to zero.
- Source checks PASS: both embedded JavaScript blocks compile; fixed quantum, 60-minute year batch, 12ms frame budget, save/load remainder clamp, two #0560 labels, and MY_BUILD=560 verified.

Verification boundary:
- The benchmark executes the exact committed drainNeeds and advanceTime code, actual seeded world resource generation, and actual berry-depletion/regrowth schedule. Its npcTick test stub only advances totalGameMins and regrows depleted bushes. It does NOT execute the full npcTick/brainTick/pathfinding/conversation/family/government/event systems, browser rendering, requestAnimationFrame scheduling, or actual localStorage save cost. The compute timings above are survival-kernel timings, not claimed live game +1 Year wall-clock timings.
- No live browser +1 Year run, Pages deployment confirmation, screenshot, or Muse #0560 acceptance is claimed. Muse must test #0560 live with fresh worlds and report population/deaths, in-game elapsed time, wall-clock time, save size/save completion, and whether the page remains responsive throughout the year skip.


## BUILD #0561 — year-skip hot-path optimization and live profiling

Parent HEAD: 83d034e112095ab6983783c4eaa0282e10843303

Code commits:
- 13a21009d2881b924f4601038a7620c192337be3 — optimize the 32-pass NPC separation solver without changing its 24 + obstacle-collision + 8 pass sequence; visit spatial-hash buckets directly, avoiding per-NPC neighbour-array allocations and the duplicate distance calculation. Move the existing six-hour brain-decision throttle ahead of repeated mind/personality initialization while preserving migration, merchant, and age-triggered condition checks. Add a dedicated separation profiler sample.
- 80eda55b52b299212782bc1707c4400eb9e785d6 — add a dedicated diseaseTick profiler sample inside familyTick so Muse can distinguish the disease/needs/society subsystem bundle from the rest of family simulation.

Muse live baseline supplied by Jaydon:
- #0560 +1 Year: 8/8 alive, two births, approximately 40 seconds headless. Survival is accepted; performance is the outstanding defect.
- Target: under 10 seconds for the same one-year simulation, with no systems, elapsed-time quanta, life events, survival processing, or simulation outcomes removed or skipped.

Optimization details:
1. Separation keeps all 24 relaxation passes, obstacle collision for every living NPC, and all 8 final relaxation passes. The spatial grid is still rebuilt each pass because positions change. Only the query path changed: direct cell-bucket traversal preserves cell order, bucket insertion order, pair order, the strict 38px collision threshold, and the same displacement/clamping math. It avoids constructing a temporary neighbour array and avoids the extra Math.hypot in spatialHash.near() before the solver computes the same distance again.
2. Brain decisions still execute on the original six-hour cadence. Migration travel and merchant behavior remain before the throttle. Age-triggered condition checks still run when an NPC crosses an age-year boundary. For ordinary NPCs, the code now checks the existing brain.lastBrain before repeatedly calling ensureMind and ensurePersonality on every 30-minute skip quantum.
3. Added separation and diseaseTick profiler buckets to the existing in-game developer profiler. Existing brainTick, familyTick, socialTick, groupTick, runEvents, weather, animal, civ, and farm measurements remain available. This provides the next live bottleneck breakdown rather than guessing at a single dominant system.

Source-level microbenchmark:
- Compared the exact old and new separation solver logic in V8 with 8 clustered NPCs, 2,000 consecutive separation calls, and obstacle collision stubbed identically in both runs.
- Old solver: 1,332ms. New direct-bucket solver: 1,086ms. Measured improvement: 18.5% less time (1.23x throughput).
- Final NPC coordinates were exactly identical between old and new solvers for this fixture. The full 24 + obstacle + 8 pass count was retained.
- JavaScript syntax: PASS — both embedded script blocks compile after the changes.
- Source checks: PASS — separation pass counts remain 24 and 8; obstacle collision remains between the two passes; direct bucket traversal is present; brain six-hour cadence remains 360 minutes; migration/merchant branches remain before the throttle; age-condition roll remains; separation and diseaseTick profiler buckets present; two visible #0561 labels and updater MY_BUILD=561 verified.

Verification boundary / next live measurement:
- The 1,332ms → 1,086ms result is a focused separation microbenchmark, not a full one-year world benchmark. The brain-throttle change has not yet been measured in a live world. No claim is made that #0561 has reached the under-10-second target, preserved the exact #0560 births/deaths under a live year, or passed Muse.
- Muse must run the same three fresh-world +1 Year workload and report wall-clock time, final population/deaths/births, in-game year elapsed, save completion/size, and profiler totals (especially separation, diseaseTick, brainTick, familyTick, socialTick, and groupTick). Reset profiler before each year run. Compare against the #0560 ~40s baseline. If still above 10s, use the measured hottest subsystem for the next narrow optimization.


## BUILD #0562 — finite three-wood tree harvesting

Parent HEAD: a6d24760c8bc5277b64ce509c6468b012d72fb2a
Code commit: 094f59d1ad06a54fd3e3d3fe110bc12a4fdf8b8a

Jaydon directive: every tree yields exactly 3 wood total. After it is felled, the harvestable tree disappears. No repeat harvest from the same tree. A stump or future seedling regrowth is acceptable; this build removes the tree and preserves the existing sapling-drop/planting path.

Implementation:
- Added one shared `fellTree(p, tr)` gate. It rejects null trees, saplings, already-depleted trees, and stale tree references no longer present in the world array. It marks the tree depleted, removes it from `trees`, invalidates `blockedGrid`, and credits exactly +3 Wood.
- Routed all four tree-felling paths through the shared gate: ordinary woodcutting, first hut construction, family hut construction, and the normal NPC harvest-wood behavior.
- Removed tool/job bonuses that previously gave 5 or 8 wood for a tree. Tools and jobs no longer multiply a tree's finite yield.
- Preserved the 12-minute chopping action, existing action/speech/memory feedback, woodcutting XP, and 40% sapling-drop behavior where those paths already supported it. Saplings remain non-harvestable.
- Repeated calls against the same stale tree object cannot grant additional wood. Each newly harvested tree is a separate three-wood resource.

Source-level fixture executed against the exact committed helper:
1. First harvest of a live tree: returns true, inventory increases from 0 to exactly 3, tree array becomes empty, and blocked-grid cache is invalidated.
2. Second and third harvest attempts against the same stale tree reference: both return false; inventory remains 3.
3. Sapling harvest attempt: rejected; sapling remains in the tree array.
4. A distinct second tree can be felled once and adds exactly another 3 wood (total 6); it is then removed.
5. JavaScript syntax: PASS — both embedded script blocks compile.
6. Source audit: all four harvest callers use the shared helper; no direct tree-array removal remains outside the helper; former 5/8 tree-yield expressions are absent.

Verification boundary: this is an exact helper-level/source audit, not a full live browser or Muse acceptance test. Muse should verify that a founder chops one tree, receives +3 total, sees the tree disappear, and cannot obtain more wood from that same tree after further ticks; also check the hut-construction and woodcutter paths. No Pages deployment or Muse screenshot is claimed here.


## BUILD #0564 — finite rock and berry-bush resource cycles

Parent HEAD: 148eed874b6129424d11b1312166ac617965a80d
Code and evidence are included in this build commit.

Jaydon directive: make all harvestable resource types finite, including rocks and berry bushes; depleted resources must disappear and later regrow. Preserve the accepted #0562 tree-depletion behavior and the intervening #0563 conversation-approach fix.

Implementation:
- Added one shared `gatherRock(p, rock)` gate for both stone-gathering paths (stone-axe crafting and furnace construction). Each rock yields exactly +2 Stone once, then is hidden and unavailable for 30 in-game days. Duplicate/stale harvests are rejected. Regrowth restores the same rock at its original position and invalidates the obstacle grid so pathfinding sees it again.
- Added one shared `consumeBush(bush)` gate across normal foraging, child-care gathering, stored-food gathering, group gathering, GOAP food gathering, and LOD survival. A bush gives three harvests per growth cycle. The first two harvests restore berries after 12 in-game hours; the third harvest hides the whole bush for three in-game days, then restores it with berries and resets its harvest count.
- Depleted rocks and bushes are excluded from rendering, inspection/target selection, nearest-resource selection, and obstacle collision. Rock state and bush lifecycle state are serialized and restored, including timers and bush harvest count, so reload cannot reset depletion.
- Existing tree `fellTree` behavior remains unchanged. Build labels and updater marker advanced to #0564.

Source-level fixtures executed against the exact edited helpers and regrowth loop:
1. Rock: first harvest grants exactly +2 Stone, marks the rock depleted for 30 days, and invalidates the obstacle grid; repeated harvest is rejected with no extra Stone; regrowth restores the rock.
2. Bush: first and second harvests schedule 12-hour regrowth; third harvest marks the bush depleted for three days; a fourth harvest attempt is rejected; the regrowth loop restores berries, clears depletion, and resets harvest count.
3. JavaScript syntax: PASS — both embedded script blocks compile.
4. Source audit: all six bush-consumption paths use the shared gate; only the shared helper mutates `berries=false` and awards rock Stone; rock state and bush lifecycle fields are included in save/load; depleted resources are filtered from rendering and pathfinding.

Verification boundary: these are source/helper-level tests, not a full live browser simulation. No Pages deployment, screenshot, or Muse #0564 acceptance is claimed. Muse should verify both stone-gathering routes, every berry-gathering route, visible disappearance, no duplicate yields, exact regrowth timing, and save/reload while each resource is depleted.


## BUILD #0565 — close remaining depleted-resource lookup paths

Parent HEAD: 11918a50b6017ef24463825184eb99958823aaad
Code and evidence are included in this build commit.

Post-commit audit of #0564 found two selection-path gaps before Muse verification: the stone-axe crafting branch still sorted the raw rock array (so it could repeatedly choose a depleted rock even when another live outcrop existed), and a saved GOAP food plan could resolve its remembered bush coordinate to a depleted bush. Corrected both lookups to select only active resources. No resource yield, timing, or lifecycle rule changed.

Verification:
- Both stone gathering routes now select only `!depleted` rocks.
- GOAP resolves its remembered bush only when it is both non-depleted and currently bearing berries; stale targets fail cleanly and can be replanned.
- Source audit: no unfiltered `rocks.slice().sort` lookup remains; two active-rock filters are present; all six bush-consumption paths still use the shared gate; only the shared helpers mutate berry depletion / grant Stone.
- Both embedded JavaScript blocks compile. #0564 helper fixtures remain applicable because this follow-up changes only resource selection guards.

Verification boundary: source audit only; no live browser, Pages, or Muse #0565 acceptance is claimed. Muse should verify depleted rocks are skipped in both stone-gathering jobs and that GOAP selects another ripe bush rather than repeatedly targeting a depleted one.


## BUILD #0566 — movement stability and crossing-path verification

Parent HEAD: 6f1d43b0963583548559a4807255d320a52f07a7
Code and evidence are included in this build commit.

Jaydon directive: deep-verify movement, crossing paths, jitter, stuck actors, and position stability over more than seven in-game days. Scope is movement only; workforce/approach deadlock observations on #0563 and unknown #0564 are recorded separately and are not silently treated as resolved.

Changes:
- Moved the existing separation pass from the beginning of `npcTick` to the end, after every living NPC has completed movement for the simulation quantum. This resolves overlaps created by sequential walkers in the same tick instead of leaving crossings intersecting until the next tick, while keeping one separation pass per tick rather than doubling the hot-path cost.
- Depleted rocks are ignored by physical collision as well as pathfinding, so a resource that has disappeared cannot continue acting as an invisible wall.
- `separatePeople` accepts an optional actor list for deterministic isolated fixtures; normal simulation still defaults to the live `people` array.
- Added read-only `window.__movementSnapshot()` for Muse to capture game-minute timestamp, all living NPC positions, minimum pair spacing, overlaps, path length/target, and recent movement telemetry before and after a seven-day run.
- No speed, pathfinding-cost, survival, workforce, or settlement behavior was intentionally changed.

Deterministic source harness, using the exact extracted `walkTo` and `separatePeople` functions with controlled open terrain and a direct route provider:
- Two NPCs repeatedly cross the same 1,200px corridor in opposite directions for 10,080 one-minute ticks (7 full in-game days).
- 746 completed trips; minimum observed separation 39px against the 38px collision target; zero overlap ticks; zero stalled checks; zero zero-movement ticks while en route; maximum movement step 45px; all positions remained finite and within world bounds.
- Six coincident synthetic actors were separated to a 38.255px minimum gap; 40 additional separation passes caused 0px jitter after the first resolution.
- Both embedded JavaScript blocks compile. Source audit confirms one post-movement separation pass, depleted-rock collision filtering, optional fixture input, and the live position snapshot hook.

Verification boundary: this deterministic harness validates movement/separation logic in controlled open terrain; it is not a full browser run or live Muse verification and does not exercise actual A* obstacle detours. Muse must capture `window.__movementSnapshot()` at start and after +7 days (preferably +8 days), inspect every NPC position, minGap/overlaps, and repeat crossing routes around real pond/tree/rock/hut obstacles. Also inspect #0563 workforce approach deadlock and identify what #0564 contains before claiming those issues resolved.


## BUILD #0567 — renewable seedlings and permanent strategic resource nodes

Parent HEAD: d9dedcf21ed68f993d29c15b64c11b9c2db9c1a1
Code and evidence are included in this build commit.

Implementation:
- Every felled tree yields exactly 3 Wood + 1 Sapling across all four callers; removed the old 40% random drop and duplicate awards.
- NPCs plant seedlings only on valid ground away from water, trees, rocks/boulders, bushes, huts, and map edges. Seedlings grow deterministically from size 0.18 to 0.68 over 30 in-game days; growth is capped and persisted with the tree object.
- Added 24 seeded major boulders. Each permanently yields +2 Stone per gather and never depletes; ordinary small outcrops retain their existing finite 30-day cycle.
- Removed the three-unit ore-tile exhaustion cap. First extraction establishes a persistent mine at that deposit. Level 1 yields 1 ore per 120 work-minutes; level 2 yields 2 ore per 60 minutes; level 3 yields 3 ore per 40 minutes. The deposit remains inexhaustible.
- Mine upgrades trigger at 10 extracted ore (level 1→2) and 30 (level 2→3), if the miner has resources: level 2 costs 8 Wood + 4 Stone; level 3 costs 12 Wood + 8 Stone. Inventory is spent before stockpile. Mine structures and levels render visibly and persist in save/load. Save schema v6.
- Added helper hooks for planting, seedling growth, mine creation, upgrade, and extraction.

Verification boundary: both embedded scripts compile and source audit confirms the resource caps, save/load, and all tree-felling call sites. Deterministic helper fixtures are still required before marking tests passed; no live browser, Pages deployment, or Muse acceptance is claimed.

Muse: verify a fresh seed's large boulders; repeatedly gather one beyond three harvests and confirm it never disappears; mine one ore tile beyond 30 units, upgrade twice and confirm the same deposit remains; fell trees through normal and hut paths for exactly 3 Wood + 1 Sapling; plant on valid/invalid ground; advance 30 days to maturity; save/reload during seedling growth and mine upgrade.


## BUILD #0568 — seedling maturity precision and resource diagnostics

Parent HEAD: 61099a442dd709fa03fa235f53a4fc507d75a8c6
Code and evidence are included in this build commit.

Post-fixture correction: the exact 30-day seedling growth test exposed a floating-point boundary (`0.18 + 0.5` evaluated as `0.6799999999999999`), leaving the seedling technically immature. Maturity now uses a 1e-9 comparison tolerance and clamps to exactly 0.68. Added read-only `window.__resourceSnapshot()` for live Muse verification of mature trees, seedlings, finite/depleted rocks, permanent boulders, and mine levels/extraction.

Deterministic helper fixtures against the exact #0567 source:
- Tree felling: first attempt true, exactly +3 Wood and +1 Sapling, tree removed; duplicate/stale attempt false with no additional yield.
- Planting: all 12 candidate sites blocked → false, seedling inventory unchanged; open site → true, seedling planted and inventory consumed.
- Growth: after 15 days size 0.43 and still a seedling; after 30 days exactly size 0.68 and mature. The original fixture exposed and motivated this precision fix; rerun after correction is required.
- Permanent boulder: 50 repeated harvests yielded exactly 100 Stone; boulder remained present and never depleted.
- Ordinary small rock control: first harvest true, second false, +2 Stone total, depleted with 30-day regrowth timer.
- Ore mine: 45 total ore extracted from one tile; mine automatically upgraded at 10 and 30 units to level 2 and 3; final level 3, 45 extracted, two upgrades, same single mine/deposit still present. Upgrade costs consumed 8 Wood + 4 Stone, then 12 Wood + 8 Stone.
- Both embedded JS blocks compile; save payload includes trees, rocks (including infinite flags), and mines; load restores mine records and trees/rocks.

Verification boundary: these are deterministic helper/source tests, not a full live browser simulation. Muse must verify fresh-seed boulder placement, repeated boulder harvesting, ore extraction and mine upgrade in the live world, NPC planting, 30-day maturation, and save/load during growth and mining. No Pages deployment or Muse acceptance is claimed.


## BUILD #0569 — final deterministic resource fixtures

Parent HEAD: e48bd160f507e57c0fee819de2e621d12c9204bb
Evidence-only verification commit; no runtime source changes.

Reran the exact helper fixtures against #0568 after the floating-point maturity correction:
- Tree felling: PASS — +3 Wood/+1 Sapling exactly once; duplicate rejected.
- Seedling planting: PASS — valid ground accepted; invalid/blocked ground rejected without consuming Sapling.
- Growth: PASS — day 15 size 0.43 and immature; day 30 size exactly 0.68 and mature.
- Permanent boulder: PASS — 50 harvests, +100 Stone, still present, not depleted.
- Finite small-rock negative control: PASS — one +2 Stone harvest, duplicate rejected, depleted with 30-day timer.
- Ore mine: PASS — one tile yielded 45 ore; level 1→2 at 10 extracted and 2→3 at 30; final level 3, 45 extracted, two upgrades, one unchanged mine record. Upgrade costs matched 8 Wood + 4 Stone, then 12 Wood + 8 Stone.
- Seeded placement: PASS — ran the exact major-boulder placement loop across 100 distinct seeds; every seed generated exactly 24 permanent boulders.
- Both embedded JavaScript blocks compile. Build marker #0568 and SAVE_SCHEMA 6 verified. Save payload contains trees, rocks (including `infinite`), and mines; load restores mine records and tree/rock arrays.

All helper and seeded-generation fixtures pass. Remaining verification is live browser/Muse coverage, including visual placement, NPC behavior, real mining routes, and save/load through the UI. No Pages deployment or Muse acceptance is claimed.

## BUILD #0570 — physical settlement construction and timber hauling

Parent HEAD: ce2a6c65be112d61d663dad6355a3b38bc943663

Implementation:
- Unified first-hut and family-hut construction through `constructionStep`.
- Each foundation/wall/roof stage requires 6/8/8 Wood delivered to the actual site before work can start.
- NPCs fell a mature tree for 3 Wood + 1 Sapling, carry timber to the project, unload it into `site.deliveredWood`, then return to work. No remote inventory deduction magically completes a building.
- Site tracks delivered timber, delivery time and work progress; these fields persist through existing hut/extraHuts save serialization. Save schema advanced to v7.
- Visible foundation stakes and delivered log piles show construction material at the actual site; family-hut floors now appear at stage 1.
- Guarded the family-hut worker branch when no site is available.
- Construction progress thresholds remain 1,500 work-minutes for first hut and 600 work-minutes at 2x rate for family huts.

Verification: both embedded JavaScript blocks compile; source audit confirms both hut paths use the shared hauling helper, delivered materials are required before work, project state is already included in save/load payload, and old instant inventory-spend branches are gone. Deterministic logistics fixtures and full browser/Muse verification remain to be run. No deployment or Muse acceptance claimed.


## BUILD #0571 — settlement hauling fixtures

Parent HEAD: cf2eda9dbf74623b5073e11630fbd9cac01263d6
Evidence-only test commit; no runtime source changes.

Deterministic tests executed against the exact #0570 `constructionStep` helper:
- Timber harvesting: PASS — felling removes one mature tree and adds exactly 3 Wood + 1 Sapling to the worker; no material is delivered automatically.
- Hauling: PASS — worker travels to the site without losing inventory, then unloads at the site; the site material count increases and the worker inventory decreases only on arrival.
- Multi-trip stage supply: PASS — two separate tree harvests and deliveries accumulate exactly 6 Wood for the foundation. Construction progress remains zero until the full 6 Wood is present.
- Construction: PASS — 100 work-minutes completes the test foundation, increments stage 0→1, consumes exactly 6 delivered Wood, and resets stage progress.
- No-resource negative control: PASS — with no mature trees and no carried wood, helper waits for timber; it neither fabricates materials nor advances construction.
- Save/load data round-trip: PASS — JSON round-trip preserves first-hut delivered materials/stage and family-hut delivered materials/work progress.
- Both embedded JavaScript blocks compile; source audit confirms first and family huts share the helper, material delivery precedes work, and old instant-inventory-deduction branches are absent.

Remaining: live browser/Muse verification of NPC pathing, hauling, visible piles, cooperation, and save/load. No deployment or Muse acceptance claimed.


## BUILD #0572 — reciprocal conversation memory and follow-up

Parent HEAD: daebd05373689ed4f6240b6607111fc560f668f5

Implementation:
- Each completed or interrupted conversation stores, on both participants' relationship records, the last line each person actually heard the other say, each person's own last line, topic, timestamp, and interruption status.
- Planner can select a continuity follow-up on every third conversation when the previous exchange is within three in-game days. Each participant recalls the other's actual recorded words rather than inventing a prior statement, then asks a follow-up question.
- Follow-up response varies with listener curiosity, kindness, and confidence; relationship outcome is modest (+2 friendship/+2 trust, no tension).
- Conversation log marks continuity callbacks with `recall`, allowing transcript analysis to measure them.
- Relationship data already persists through existing save/load; save schema advanced to v8.

Verification: both embedded JavaScript blocks compile; source audit confirms reciprocal actual-line storage, three-conversation cadence, three-day expiry, planner integration, transcript logging, and relationship save serialization. Deterministic callback and save/load fixtures still to run. No live browser/Muse acceptance claimed.


## BUILD #0573 — conversation callback cadence and transcript polish

Parent HEAD: 4b12e026f87fe58a920c0a1fc1e86a9880e82d0c

- Corrected continuity cadence: callback is eligible on conversation 3, then every third conversation thereafter (3, 6, 9...), not immediately on conversation 2.
- Polished quote punctuation while preserving exact previously recorded statements.
- No other conversation behavior changed.

Deterministic fixture verification against #0573:
- Reciprocal memory: PASS — each participant stores their own last line and the other person's last actually spoken line, topic, timestamp and interruption flag.
- Recall: PASS — generated follow-up quotes both recorded lines exactly and asks a new question; response selection follows the listener's traits.
- Cadence: PASS — rejected after 1 completed conversation; eligible after 2 (third conversation); next eligible after 5 (sixth conversation).
- Expiry: PASS — no callback after three in-game days.
- Save/load: PASS — JSON round-trip preserves both relationship records and their lastExchange fields.
- Both embedded JavaScript blocks compile; save schema v8 and conversation log recall flag verified.

Still requires live transcript verification. No Pages deployment or Muse acceptance claimed.


## BUILD #0574 — conversation continuity fixture results

Parent HEAD: aaadd4c1e7a17aa509c0bb9e02fb39bf92713829
Evidence-only test commit; no runtime source changes.

Reran deterministic fixtures against the exact #0573 source:
- Reciprocal last-line memory: PASS — each side stores the last actual line spoken by the other participant and its own last line, with topic and timestamp.
- Exact callback: PASS — Anna recalled Thomas's recorded “I can bring a branch.”; Thomas recalled Anna's recorded “We should mark the edge.”; the callback asks whether anything changed and returns a trait-shaped response.
- Cadence: PASS — no recall after one completed conversation; eligible on conversation 3 (two prior completed); next eligible on conversation 6 (five prior completed).
- Expiry: PASS — callback is rejected after three in-game days.
- Save/load: PASS — relationship `lastExchange` fields survive JSON round-trip.
- Both embedded JavaScript blocks compile; build marker #0573, save schema v8 and conversation-log recall flag verified.

Helper-level/source fixtures only; actual in-world dialogue and transcript quality still need Muse live verification. No deployment or Muse acceptance claimed.


## BUILD #0575 — spatially indexed social-pair selection

Parent HEAD: 8b701250966d1f36fae186f4823cf3d1de8a517d

Implementation:
- Added allocation-light `spatialHash.eachNear(x,y,r,visit)` while preserving existing `near()` API and behavior.
- Replaced all-adult O(n²) conversation candidate distance checks with local 220px spatial queries.
- Candidate pairs are sorted back into original `(i,j)` order before relationship eligibility and random scoring. This preserves candidate order and RNG consumption for the same world state; strict `<220px` eligibility is retained.
- Added `socialPairBuild` profiler bucket and expanded developer benchmark to report 100 social-pair scans and candidate count alongside biome/spatial benchmarks.

Verification: both embedded JavaScript blocks compile; source audit confirms old nested all-pairs loop is removed, local query retains strict distance boundary and candidate ordering, and benchmark/profiler output is wired. Exact candidate equivalence and microbenchmark fixtures still to run. No live browser/deployment claim.


## BUILD #0576 — preserve small-population performance

Parent HEAD: 525978fc4adfac38ee4af526f69ffc9936dfec89

The #0575 microbenchmark showed the spatial candidate builder is not worthwhile for very small populations: helper overhead dominated at 6–30 actors, while indexed search improved at 100+ and scaled better beyond that. Added a 64-adult threshold:
- Fewer than 64 adults: retain the original nested loop exactly, avoiding spatial-index allocation/ordering overhead for the founding camp and small settlements.
- 64+ adults: use #0575 spatial candidates, restored to original pair order before random scoring.
- Developer benchmark now measures the production threshold/fallback path, not the indexed helper unconditionally.

Verification: both embedded JavaScript blocks compile; threshold and profiler wiring audited. Equivalence and threshold benchmark rerun required. No live browser/deployment claim.


## BUILD #0577 — social-pair equivalence and performance results

Parent HEAD: f310f100ed67163b3ce3a4d1209f19be44e7c8e8
Evidence-only test commit; no runtime source changes.

Exact candidate equivalence:
- Compared old all-pairs scan with production-threshold scan across 12 deterministic 500-adult layouts.
- All 12/12 produced identical ordered candidate pairs and exact distances (about 1,310–1,402 pairs per layout).
- Strict 220px boundary and original `(i,j)` ordering retained; random scoring therefore consumes candidates in the same order.
- Both embedded JavaScript blocks compile.

V8 synthetic microbenchmark (old scan vs production path, deterministic 4,400×3,040 world layouts; 180 scans for 6–300 actors, 60 scans for 600–1,000):
| Adults | Candidate pairs | Old ms | New ms | Relative |
|---:|---:|---:|---:|---:|
| 6 | 0 | <1 | <1 | timing resolution |
| 30 | 9 | 9 | 8 | 1.13× |
| 64 | 19 | 39 | 36 | 1.08× |
| 100 | 52 | 92 | 65 | 1.42× |
| 300 | 483 | 799 | 262 | 3.05× |
| 600 | 1,896 | 1,078 | 242 | 4.45× |
| 1,000 | 5,322 | 3,034 | 492 | 6.17× |

The benchmark motivated and includes the 64-adult threshold: small founder/small-village populations retain the original nested loop, while larger communities use spatial queries. These are isolated social-pair microbenchmarks, not whole-world 1d/7d/30d/1y browser timings. Live profiling and long-run browser measurements remain pending. No Pages deployment or Muse acceptance claimed.


## BUILD #0579 — physical currency and trade integrity

Parent HEAD: 9e1dee787af8380ebaed65ec1d734034dc7a9856

Rebased on concurrent #0578 biome collision/workforce fix; that fix is preserved.

Foundation defects fixed:
- Legacy numeric `p.gold` was counted as spendable wealth but `pay()` could not debit it. Migrated old balances into carried Silver coins, removed the phantom wallet from wealth calculations, and changed combat rewards to physical Silver coins. Skills UI displays total carried wealth.
- Replaced permissive chunk overpay with bounded denomination selection. Trades prefer exact payment; chunk overpay is accepted only when seller can return exact difference in Gold/Silver coins. Payment/change validates before either inventory mutates.
- Person-to-person trade requires valid positions and both actors within 100 world-pixels.
- Market supply pricing counts merchant stock and settlement storage as well as communal stockpile and carried goods.
- Replaced fake `p.gold`-only market transfers with actual carried Silver coin gifts; no longer labels a currency-only transfer as a market trade.
- Legacy wallet migration runs for newly normalized people and old saves. Save schema unchanged; migrated balances persist in inventory.

Verification: both embedded JavaScript blocks compile; source audit confirms migration, physical combat reward, proximity gate, exact bounded change and pricing supply coverage. Deterministic currency fixtures still to run. No live browser/Muse/deployment claim.


## BUILD #0580 — #0579 physical currency/trade fixture results

Parent HEAD: 897ef3042707281f319dafe5ab22f93ea7dd1308
Evidence-only test commit; no runtime source changes.

Deterministic fixtures extracted from the exact #0579 runtime source:
- Legacy wallet migration: PASS — `p.gold=7` becomes 7 carried Silver coins, old numeric wallet becomes zero, and wealth remains 7.
- Exact denomination trade: PASS — buyer pays one Gold coin + one Silver coin for value 4; goods transfer once; both currency inventories reconcile.
- Chunk overpay/change: PASS — buyer pays one Gold chunk (25) for a value-12 item; seller returns 13 Silver coins; combined wealth is conserved.
- No-change rejection: PASS — buyer's chunk remains untouched and seller's goods remain untouched when exact change cannot be made.
- Remote trade rejection: PASS — actors 250px apart cannot trade; neither inventory mutates.
- Insufficient-funds rejection: PASS — no partial debit or inventory mutation.
- Both embedded JavaScript blocks compile; source audit confirms the concurrent #0578 biome/workforce fixes remain present.

These are deterministic helper fixtures, not live-browser or Muse verification. Shop stock still restocks from communal stockpile without a physical hauler; that is the next economy foundation gap. No deployment claim.


## BUILD #0581 — core movement path-cache endpoint integrity

Parent HEAD: d487b87c8b6312a3b8ca1b4b176b60ebdcaf0dbf

Defect: `findPath` keyed cache entries by start/goal grid cell and obstacle signature, but cached the smoothed path's exact world-space endpoint. Two different destinations inside the same goal cell could therefore reuse a route ending at the first destination. `walkTo` would repeatedly recompute the same stale cached route and fail to reach the requested target.

Fix: a cached route is reused only when its final point matches the exact requested target (within 1px), and the current start has a clear line to its first waypoint. Otherwise A* recomputes and replaces the cache entry. No economy code changed.

Verification: both embedded JavaScript blocks compile. Deterministic extracted-function fixture with two targets (100,20) and (110,20) in the same 40px goal cell confirms the second route ends at its own requested target; this fixture fails under the prior cache-hit behavior. Live browser movement, obstacle courses, and Muse acceptance remain pending.


## BUILD #0582 — core recipe/save persistence repair

Parent HEAD: b6c25d969a9f90709f90ca81d3e195daed5655eb

Defect: `ensurePerson()` initialized `p.recipes` as an array, while the actual game treats recipes as a keyed object (`axe`, `bed`, and book-taught recipe names). JavaScript allows named properties on arrays at runtime, but `JSON.stringify()` omits those properties. Learned axe/bed recipes therefore vanished on save/reload and could be repeatedly re-researched.

Fix: normalize missing, invalid, or array-valued recipe collections to a plain object before any game systems use them. Existing valid object-based recipe knowledge remains intact. No save schema bump required; the next save stores recipes as ordinary object properties.

Verification: both embedded JavaScript blocks compile. Extracted `ensurePerson()` fixture confirms legacy array conversion, axe and bed recipe persistence through JSON save/load, and preservation of existing object recipes. Live browser crafting/save/load and Muse acceptance pending.


## BUILD #0583 — unify core partner/family state

Parent HEAD: f8edefbd3092876b1395a0f1c28d77d671463c8d

Defect: the LOD family scheduler used legacy `p.partner` name strings and a separate `p.pregnant` countdown, while conversations, relationship logic, birth, family UI and save diagnostics use `partnerId` and `pregnantUntil`. This allowed two competing spouse/pregnancy systems, split relationship state, and family goals/affection/happiness/settlement logic to disagree with canonical relationships.

Fix:
- Added `normalizeLegacyFamily`: migrate legacy spouse-name links into reciprocal `partnerId` links where safe, remove duplicate legacy spouse strings, and migrate old remaining pregnancy minutes to the authoritative `pregnantUntil` timestamp.
- LOD romance now creates reciprocal `partnerId` links, rejects kin, and initializes reciprocal relationship records. It no longer runs a second pregnancy countdown; the main birth system is the single pregnancy authority.
- Affection, happiness, settlement founding/mate lookup, mind goals, feeling thoughts and diagnostics now read `partnerId` consistently.
- Existing canonical partner IDs are preserved. No economy changes.

Verification: both embedded JavaScript blocks compile; source audit confirms remaining legacy spouse-field references are confined to the migration helper, and LOD family logic no longer reads/writes legacy spouse/pregnancy fields. Deterministic legacy-save/pairing/pregnancy fixtures and live browser/Muse verification remain pending.


## BUILD #0584 — family state regression fixture results

Parent HEAD: b1fe274e728289557718acacb17d7afec7b70c7b
Evidence-only commit; no runtime source changes.

Deterministic fixtures extracted from exact #0583 runtime source:
- Reciprocal legacy spouse-name migration: PASS — two old `partner` names become reciprocal IDs and old fields are removed.
- Legacy pregnancy migration: PASS — 1,000 remaining minutes at world minute 400,000 becomes `pregnantUntil=401000` and elapsed `pregnantSince=12200`; old countdown removed.
- Canonical ID precedence: PASS — existing partnerId is preserved, missing reciprocal link repaired, conflicting legacy name field discarded.
- LOD pairing: PASS — eligible unrelated adults form reciprocal partnerId links and reciprocal relationship records; no legacy spouse field is created.
- Both embedded JavaScript blocks compile; source audit shows LOD has no separate pregnancy countdown and all remaining `p.partner` references are migration-only.

Helper fixtures do not replace full simulation/browser testing. Long-run relationship, pregnancy, birth, death and save/load tests remain pending. No economy changes.


## BUILD #0585 — remove duplicate civilization simulation tick

Parent HEAD: efa16df550376023452c2a1adc4a37dee2cf4591

Defect: `familyTick()` already runs the civilization system once under the `civTick` profiler, but `diseaseTick()` also called `civTick()` at its entry. Every simulation quantum therefore ran the civilization population/decline logic twice. The duplicate could double the probability of low-population knowledge-loss events and duplicated memory/chronicle effects.

Fix: removed the nested `civTick()` call from `diseaseTick()`; the profiled call in `familyTick()` is now the single owner. No other cadence or system calls changed.

Verification: both embedded JavaScript blocks compile; extracted `diseaseTick()` fixture confirms it no longer invokes civTick while each other contained system tick is called once; source audit confirms exactly one `civTick(mins)` invocation remains, in `familyTick()`. Long-run world-history probability regression and live browser/Muse verification pending.


## BUILD #0586 — happiness reads authoritative body needs

Parent HEAD: 61e5eddc90c1d23e999c158dd6457503a0979f12

Defect: `happinessTick()` read `p.energy` and `p.warmth`, but current energy and warmth live in `p.brain.body.energy` and `warmthOf(p)`. As a result, actual exhaustion was treated as zero energy and actual warmth was replaced with a constant fallback of 5. Happiness/loyalty/immigration decisions could ignore real body conditions.

Fix: read energy from `ensureMind(p).body.energy` (safe fallback 10) and warmth from `warmthOf(p)`, then use those authoritative values in the fulfilment score. Partner happiness already uses canonical partnerId from #0583.

Verification: both embedded JavaScript blocks compile. Extracted happinessTick fixture confirms a fully cold/exhausted NPC scores lower than a fully rested/warm NPC using actual body values. Live long-run happiness/loyalty and immigration tests remain pending. No economy changes.


## BUILD #0587 — use authoritative warmth in feelings and society

Parent HEAD: 62deec3b0a5f5a23e0d63e702692e2be1fc9eb30

Defect: two remaining consumers (`feelingTick()` and the settlement message selector) read legacy `p.warmth`, although live warmth is stored in `p.brain.body.warmth` and exposed by `warmthOf(p)`. Cold/warm NPCs therefore failed to generate the correct thoughts or settlement warnings.

Fix: route both consumers through `warmthOf(p)`, keeping one authoritative body-temperature/warmth source.

Verification: both embedded JavaScript blocks compile. Extracted `feelingTick()` fixture confirms a warm NPC in freezing weather recognizes being warm while a cold NPC thinks about freezing; source audit confirms no remaining `p.warmth` gameplay reads outside the compatibility fallback in `warmthOf()`. Live weather/needs/Muse verification pending. No economy changes.


## BUILD #0588 — preserve zero happiness in mind state

Parent HEAD: 4006b56768e292dc2013805b65e8db619479053e

Defect: `mindTick()` used `(p.happiness||0.5)`. JavaScript treats a valid happiness score of exactly zero as missing, so the most unhappy NPCs were given a false 0.5 baseline when calculating internal mood. This softened severe unhappiness and distorted later emotional decisions.

Fix: use `Number.isFinite(p.happiness)` to distinguish a real zero from a missing legacy value; only missing/non-finite values receive the neutral 0.5 fallback.

Verification: both embedded JavaScript blocks compile. Extracted `mindTick()` fixtures confirm happiness 0 produces mood 0.3 with zero loneliness, happiness 1 produces mood 1, and missing happiness retains the 0.5 fallback. Live emotional progression and Muse verification pending. No economy changes.


## BUILD #0589 — restore shadowed technology and industry tick

Parent HEAD: d73cd3bf8a64c7637ca83e9e3fb1df4cdd1abcd2

Defect: the source declared `civTick(mins)` twice. The later declaration replaced the earlier one at runtime, so the earlier Long Run civilization technology ladder and its industry/smelting logic were dead code. Only the later population/knowledge-loss tick actually ran.

Fix: renamed the earlier function to `technologyTick(mins)` and wired it into `familyTick()` under its own profiler bucket. The later `civTick(mins)` remains the single population/knowledge-loss owner. Both now execute once per family simulation quantum; the previous duplicate-call repair remains intact.

Verification: both embedded JavaScript blocks compile. Extracted technologyTick fixture with 2 Iron + 1 Coal confirms it consumes inputs, creates an Iron sword, awards 20 Smithing XP and records technology/stage. Source audit confirms one definition/call for each system and one technologyTick call in familyTick. Full long-run tech progression, save/load and Muse/browser verification pending.


## BUILD #0590 — urgent thirst outranks GOAP food work

Parent HEAD: bb792e2642a2b2819386ace02997d3d130b46edb

Defect: adult `goapFoodTick()` ran before the normal water-vs-food priority branch and claimed every hungry NPC with food <=5. It could keep a person gathering/buying/eating while thirst was already the more urgent need. The subsequent carried-berry shortcut also ran before water priority, so even a queued food plan could prevent drinking.

Fix: when water <=5 and water <= food, GOAP clears its food plan and yields to the existing water survival branch. The carried-berry shortcut uses the same comparison and defers too. When hunger is more urgent, the physical GOAP food chain remains unchanged.

Verification: both embedded JavaScript blocks compile. Extracted GOAP fixtures confirm a thirsty/hungry NPC preserves carried food and yields to water, while a hungry/well-watered NPC still consumes carried berries. Source audit confirms both food entry points use the same urgency comparison. Full multi-day survival and live browser/Muse verification pending. No economy work added.


## BUILD #0591 — persist deterministic RNG stream positions

Parent HEAD: 4ad230ea18753c26288bf0036b7700c4d6dd36bd

Defect: seeded `simRandom()` streams were closures (`mulberry32`) whose internal counters were not serialized. Reloading a save restarted each named stream from its original seed, repeating earlier weather/reproduction/society draws and changing the future sequence relative to uninterrupted play. The state fingerprint also omitted random-stream positions.

Fix: replace opaque closures with explicit per-stream Mulberry32 state, preserving the exact existing algorithm/seed derivation. Save `rngStates`, restore only finite bounded stream values on load, bump save schema to v9, and include sorted RNG positions in `__stateHash`. Old saves without the optional field initialize streams from their world seed.

Verification: both embedded JavaScript blocks compile. Extracted RNG fixture confirms the next 12 draws after restoring a saved stream exactly match uninterrupted execution. Source audit confirms save/load and state hash include stream positions. This repairs the 8 named `simRandom` call sites; the wider simulation still has many direct `Math.random()` call sites and is not yet fully deterministic. Live save/reload/Muse verification pending. No economy changes.


## BUILD #0592 — move simulation randomness onto persisted seeded streams

Parent HEAD: c3391dc50610b6cb480e97ee6ce4ecc9e4207f5b

Defect: after #0591, only the eight explicitly named `simRandom` call sites were seeded/persisted; 134 gameplay decisions still used ambient `Math.random()`. NPC creation/birth, relationships, needs/behaviour, social choices, jobs, animals, disease, world events, books and settlement decisions could therefore diverge for the same seed and save history.

Fix: moved all 134 non-rendering random decisions to named, per-function `simRandom('<function>')` streams. #0591 already persists those stream states across save/load and includes them in the state fingerprint. Left four `Math.random()` calls in `drawConstructionPile` (presentation-only) and one in the explicit random-seed UI button; none consume simulation RNG.

Verification: both embedded JavaScript blocks compile. Static audit confirms 134 simulation random calls now use persisted named streams; the only remaining ambient random calls are four visual calls and the random-seed UI button. Full seed/replay, save/reload state-hash equivalence, long-run multi-seed population and Muse/browser tests still required. No economy features added.


## BUILD #0593 — restore RNG before save migrations

Parent HEAD: a2e792e65e1002e5b1cf51b6ed6df7b094a58a9e

Defect: `loadGame()` restored saved RNG stream positions only after `ensureSocial()` ran. Since NPC normalization can make seeded choices, loading a save could consume fresh initial-seed draws during migration and then rewind the streams to the saved positions. That made migration decisions inconsistent with the saved world and future random sequence.

Fix: extracted a validated `restoreRngStates(saved)` helper and invoke it immediately after assigning the saved people array, before any `ensureSocial()`/legacy migration calls. It clears stale stream state, restores finite bounded values, and safely defaults old saves with no RNG data to an empty stream map.

Verification: both embedded JavaScript blocks compile. Extracted helper fixtures confirm exact restore, clearing on legacy saves, and rejection of non-finite/overlong entries. Source audit confirms RNG restoration precedes `ensureSocial`. Full browser save/reload state-hash equivalence remains pending. No economy changes.


## BUILD #0594 — make rain puddle visuals deterministic

Parent HEAD: 5ce4f07a3e8bc4a67b9f164b5989727cbeb50a52

Defect: `draw()` created 45 rain puddles with `Math.random()` the first time wet weather was rendered. This made the ground layout depend on when/how often the render loop first ran, produced different screenshots for the same seeded world, and left a non-seeded random source inside the rendering path. Puddles are presentation-only and must not consume simulation RNG.

Fix: derive each puddle's x/y/radius from the existing stateless world-seed hash `hash2(index, channel, seed)`. The same world seed now produces the same puddle layout regardless of render cadence; no simulation RNG stream is consumed and no save schema change is required.

Verification: both embedded JavaScript blocks compile. A deterministic fixture generates all 45 puddles twice and confirms byte-identical layouts, in-world bounds, radius bounds and 45 distinct positions. Static audit confirms the only remaining `Math.random()` call is the explicit random-seed UI button. Browser visual/Muse verification pending. No economy or feature expansion.


## BUILD #0595 — route-aware physical movement during LOD survival

Parent HEAD: 40756836efc61b649a396c3d10fbdd28e4a7d0f5

Defect: `drainNeeds()` let long-skip NPCs replenish thirst/food using Euclidean distance alone. A pond or berry bush within the nominal 30-minute reach could be consumed through trees, rocks, huts or impassable terrain, and the NPC was not physically moved to the source. This contradicted the pathfinding and resource-access rules used by normal gameplay.

Fix: LOD thirst now resolves the pond through `nearestObj()` and calls the same `walkTo()`/A* route used by normal NPCs; water is restored only when that movement reports arrival. LOD food similarly resolves a live berry bush through `nearestObj()`, physically walks there, and calls `consumeBush()` only after arrival. Carried food remains handled first. Long skips still use the same 30-minute quanta and normal movement speed/carry penalties.

Verification: both embedded JavaScript blocks compile. Extracted `drainNeeds()` fixture confirms (1) failed/incomplete travel does not teleport or refill water, (2) water restores only after `walkTo` reports arrival, (3) a bush behind an incomplete route is not harvested, and (4) bush consumption occurs only after arrival. Source audit confirms the Euclidean `reach` shortcut is removed and both resource types use `nearestObj` + `walkTo`. Full browser obstacle-crossing and 1-day/30-day/1-year live tests remain pending. No economy/features added.


## BUILD #0596 — close path-smoothing collision gaps

Parent HEAD: c4fe49dfe67683f25c61f7af05f1c31215478360

Defect found during integration testing of #0595: A* used `lineClear()` to smooth grid paths, but it sampled only every 20 world-pixels while `walkTo()` physically advanced in 10-pixel increments. A diagonal smoothed segment could clip the corner of a blocked terrain/obstacle cell between samples. A constructed wall-corner fixture showed an NPC entering the blocked region even though the pathfinder reported a route around it; the NPC could then be pushed/stalled and incorrectly complete a resource approach.

Fix: sample `lineClear()` at intervals no larger than 10 world-pixels, matching the movement substep granularity. The A* grid, diagonal corner-cut prevention and route smoothing remain otherwise unchanged.

Verification: both embedded JavaScript blocks compile. Re-ran the actual extracted `nearestFreeCell`, `lineClear`, `findPath`, `walkTo` and `drainNeeds` functions against a wall-corner fixture. The path now detours via the free lower corridor, reaches the pond, restores water only on arrival, and records zero positions inside the blocked wall. Browser stress tests across varied obstacle layouts and Muse verification pending. No economy/features added.


## BUILD #0597 — multi-layout path collision regression evidence

Evidence-only follow-up to #0596. Ran the actual extracted `nearestFreeCell`, `lineClear`, `findPath` and `walkTo` implementations against 12 deterministic vertical-wall layouts with different positions and end heights. Each test began on one side of the wall and targeted the other side; each route had to detour through the open lower corridor and complete within the 60-minute movement allowance.

Results: 12/12 reached the destination; 12/12 recorded zero movement samples inside the blocked wall; all 12 ended within 30px of the target. Two layouts required three smoothed waypoints, the remaining ten required two. The original wall-corner case from #0596 also passed end-to-end through `drainNeeds()`, with water restored only after arrival and zero blocked movement samples.

Scope: deterministic source-level pathfinding integration fixtures, not live browser/Muse tests. The 10px line-clear sampling costs up to roughly twice the point checks on a given segment compared with the former 20px spacing; no full-world performance benchmark has yet been run.


## BUILD #0598 — LOD survival accepts reachable pond shoreline

Parent code commit: dc52324b2b450fe1e747fdb791ed1f99b306789f

Defect: normal survival accepts arrival within the pond's reachable shoreline band (normalized ellipse distance <1.35), but the long-skip/LOD thirst branch only accepted `walkTo()` returning true. The pond approach target is deliberately placed at the water edge, while pathfinding keeps NPCs outside the blocked-water margin. A valid shore cell can therefore be reachable and safe but more than the 30px `walkTo` completion radius from the exact target. In that case normal play drinks, but LOD skips can leave thirst unreplenished and eventually kill an NPC.

Fix: LOD thirst now accepts either successful physical `walkTo()` arrival or the same normalized pond-shore distance <1.35 already used by the normal survival branch. The NPC must still physically be at the pond shore; no teleport or Euclidean reach-from-a-distance shortcut was added.

Verification: executed the actual extracted `drainNeeds()` implementation in a deterministic V8 harness. Reachable shoreline case: NPC moved to (1220,440), normalized pond distance 1.265, thirst restored to 8 — PASS. Far-away control: NPC remained at (1000,440), normalized distance 2.163, thirst remained 3.383 after drain — PASS. Both embedded JavaScript blocks compile. Only one ambient `Math.random()` remains, in the explicit random-seed UI action. Browser long-skip, save/reload and Muse verification remain pending. No economy or feature expansion.


## BUILD #0599 — movement arrival requires a clear physical approach

Parent code commit: 5813c8bbdf150784b74b08898b60c4743bda0b7d

Defect: `walkTo()` returned success whenever the actor was within 30px of the target, before checking whether a wall/obstacle blocked the direct approach. The final return used the same distance-only test. This allowed close targets on the opposite side of a wall or obstacle to be reported as reached without traversing a route. Pond target points also sat exactly on the water ellipse, inside the pathfinder's 1.08 blocked-water margin.

Fix: both early and final arrival checks now require distance <30px AND a clear `lineClear()` segment to the target. Pond approach points are placed at normalized ellipse distance 1.12, outside the blocked-water margin, while remaining within the existing 1.35 shoreline drinking band.

Verification: extracted actual `walkTo()` and `targetPoint()` implementations in a deterministic V8 harness. Actor 20px from target with a vertical wall between them: first call correctly returns false; with an available detour, actor follows the route and eventually reports arrival — PASS. Same fixture with no route: remains in place and returns false — PASS. Pond target normalized distance 1.12, outside 1.08 blocked margin — PASS. Both embedded JS blocks compile. These are source-level integration fixtures; varied live browser obstacle layouts and Muse verification remain pending.

## BUILD #0600 — restore empty tree arrays from saves

Parent code commit: c979708914db71b9cfadf13c3fd6e5fc1455e2c5

Defect: save data persisted the complete tree array, but `loadGame()` restored it only when `s.trees.length` was nonzero. If the player/world had depleted every tree and saved an empty array, reload left the newly generated starting-world trees in place. The world silently regrew its entire tree population on reload, violating resource depletion and save/reload consistency.

Fix: restore whenever `s.trees` is an array, including an intentionally empty array. Legacy saves with no `trees` field continue to retain generated defaults.

Verification: restore-guard fixture confirms empty saved array restores to zero trees; non-empty saved array restores exactly; legacy missing field retains generated defaults. Re-ran movement wall fixtures and pond approach fixture from #0599 against the updated source. Both embedded JS blocks compile.

Extended survival-kernel regression: executed the actual extracted `drainNeeds()` over 1, 7, 30 and 365 in-game days, two identical runs per duration, with a physical shoreline arrival stub and carried food. All 8 runs remained alive at HP 10; state outputs were identical for each same-duration pair. Water stayed positive and food stayed at 6 in the sampled final states. This is the extracted needs/LOD kernel with `npcTick()` stubbed, not a full world simulation: it does not validate movement/brain/social/family/settlement/environment behaviour over a year. Full browser long-run and save/load round-trip remain pending. No economy/features added.


## BUILD #0601 — prevent NPCs joining overlapping conversations

Parent code commit: 139ef240dcc5e48d68c6c04564b3eae8236b48a5

Defect: `socialTick()` built a `busy` set from participants in all active conversations, but did not pass that set into the new-pair selection call. `socialTickOne()` therefore considered all eligible adults, including NPCs already speaking to another person. With up to three simultaneous conversations, one NPC could be assigned to multiple conversations in the same tick, causing overlapping speech/action state and inconsistent relationship/transcript updates.

Fix: pass the active participant set to the new-conversation selection call. `socialTickOne(mins,busyActors)` excludes those actors when building the candidate adult list. Existing conversations continue to advance without filtering out their own participants. This preserves the three-conversation concurrency limit while enforcing one active conversation per NPC.

Verification: extracted and executed the actual `socialTick()` scheduler. With A/B already in an active conversation, scheduler passed busy set [A,B] and started the next conversation with C/D — PASS. Extracted and executed actual `socialTickOne()`: (1) busy A/B plus free C/D started C/D with no overlap; (2) busy A/B plus only one free adult started no new conversation; (3) empty busy set retained normal pair creation — PASS. Both embedded JS blocks compile. Muse live verification of visible speech bubbles, action states, relationship changes, interruptions and transcript integrity remains pending. No economy or feature expansion.



## BUILD #0601 — biome grid alignment and animal terrain-step safety

Parent code commit: 02ea71fa5f055e503157df96fc416025c5eaabcb

Core audit found two gaps in the #0578 terrain collision integration:

1. Biome classification is cached on 32px world tiles, while A* collision cells are 40px. #0578 classified each 40px cell using only its centre. A water or mountain biome tile could therefore occupy part of a path cell without its centre being water/mountain; A* and lineClear could treat that cell as open.
2. Both animal movement branches capped terrain substeps at 32 while allowing up to 40px per substep. During 30-minute skip quanta, fast animal movement could exceed 32px per substep and skip a narrow 32px water/mountain biome tile. This contradicted the #0578 comment that long skips could not hop across terrain.

Fix (index.html only):
- Build each 40px path cell by inspecting every 32px biome-tile intersection it overlaps. If any overlap is classified water or mountain, the path cell is blocked. This intentionally keeps A* cell edges conservative and aligned with the biome classification. Rivers remain fordable; sand, forest, hills and grass remain traversable.
- Both animal movement branches now use substeps no larger than 16px, with no 32-step cap, so a 30-minute movement step cannot jump across a 32px biome tile.

Verification run in a deterministic V8 fixture harness against the revised collision/substep rules:
- Water tile crossing a 32px/40px grid boundary: blocked — PASS.
- Mountain tile: blocked — PASS.
- Forest: traversable — PASS.
- Sand: traversable — PASS.
- Hills: traversable — PASS.
- Grass: traversable — PASS.
- Long-step rabbit movement (30 game-minutes at 58px/min) across a narrow water tile: stopped before water; 109 substeps, no blocked-biome position — PASS.
- Long-step animal movement across a narrow mountain tile: stopped before mountain; 109 substeps, no blocked-biome position — PASS.
- Total: 8/8 deterministic fixtures PASS.

Existing collision regression retained: #0597 reports 12/12 deterministic wall layouts reached their destination with zero blocked-wall movement samples. #0596's 10px lineClear sampling and #0599's clear-approach arrival guard remain unchanged.

Scope and limits: one runtime file changed; no economy or feature work. The new fixtures exercise synthetic biome tiles and the exact tile/grid geometry and movement step rules; they are not a full generated-world/browser sweep. The 12-layout #0597 evidence covers obstacle walls, not every real biome coastline or mountain boundary. Live browser/mobile verification, multiple real seeds, animal long-skip performance, and Muse's independent acceptance remain pending. REA evidence ev_fc52e8dc was supplied by Muse and is treated as completed; it was not rerun.


## BUILD #0602 — urgent conversation interruption respects survival and relationship outcomes

Parent code commit: 49480fc725163054c51121b02b43226513663ce8

Defects found in the conversation audit:
1. A participant at critical hunger/thirst (food or water <=2) only triggered the urgent exit after at least two dialogue turns. During approach or early dialogue, the conversation could continue despite the survival need.
2. `endConvo(true)` still applied the plan's full friendship, trust, tension, promise, romance and group outcome even though the conversation had been cut short. This rewarded unfinished exchanges as completed social events.

Fix:
- Critical hunger/thirst now triggers the existing two-line apology/farewell interruption at any conversation stage; it no longer waits for `convo.idx>1`.
- On interrupted completion, neutralize friendship/trust/tension changes and suppress promise, romance progression and follow-on group activity. Preserve the actual transcript, interruption flag, reciprocal last-exchange memory, and the factual memory that the conversation was cut short.
- No economy or new feature work.

Verification:
- Fetched the committed source from main and compiled both embedded JavaScript blocks with the V8 Function parser — 2/2 PASS.
- Source assertions against the committed functions: BUILD #0602 marker present; urgent interruption has no dialogue-index gate; survival apology/farewell text retained; interrupted outcome neutralization present; romance/group suppressed; interruption flag retained in conversation log — 6/6 PASS.
- These are source/compile checks, not a full runtime simulation. Live browser behaviour, death interruption, urgent needs during approach/first turn, transcript/memory accuracy, relationship deltas and Muse acceptance require independent in-world verification.


## BUILD #0603 — interrupted conversations do not corrupt completed relationship history

Parent code commit: 196596cd66b6e576913b6b96e00c76876573a63d

Defect: BUILD #0602 neutralized friendship/trust/romance outcomes on interruption, but `endConvo(true)` still incremented the completed-conversation counter, granted +2 familiarity, added interest facts and a mood reward, and overwrote each participant's last completed reciprocal exchange. This caused unfinished conversations to inflate relationship progress and could erase the actual memory used for future recall.

Fix:
- Interrupted conversations remain visible in each participant's transcript and receive an explicit cut-short memory.
- They do not increment completed conversation count, familiarity, friendship, trust, tension, facts, mood, promises, romance or group activity.
- They do not overwrite the last completed reciprocal exchange. The previous recall anchor remains intact.
- Normal completed conversations retain their prior progression and memory behaviour.
- The encounter still records that the NPCs met and updates last-talk/topic metadata; no new feature or economy work.

Verification against the actual extracted `endConvo` function in a deterministic V8 fixture harness:
- Interrupted path: 8/8 PASS — completed count unchanged, familiarity unchanged, relationship values unchanged, prior recall preserved, no unverified interest facts, no mood reward, transcript retained, cut-short memory retained.
- Normal completion path: 6/6 PASS — conversation count, familiarity, friendship/trust, reciprocal memory, facts and mood progression all preserved.
- Both embedded JavaScript blocks compile — 2/2 PASS.
- Total: 16/16 behavioural/source checks PASS.

Limits: this is an extracted-function fixture, not a full browser/world simulation. Live dialogue quality, real NPC memory UI, relationship decay over multi-day play, death interruption, save/load persistence and Muse acceptance remain for independent in-world verification.

## BUILD #0604 — defer rumour belief effects until a conversation completes

Parent: BUILD #0603 main HEAD `a37a49bbf7b4425f044d164029211b15c9ed2312`.

Defect: `buildPlan()` transferred a rumour into the listener's memory immediately while constructing dialogue. It also changed the listener's tree association and fear emotion before the conversation had actually completed. If an urgent survival need interrupted the conversation during approach or dialogue, the listener retained a rumour and emotional/belief changes from an unfinished exchange.

Fix:
- `buildPlan()` now stores a pending rumour payload on the conversation plan instead of mutating the listener's memory, associations or emotions.
- New `applyConversationRumour(plan, interrupted)` applies the rumour, tree association and fear response only when the conversation is completed.
- `endConvo()` invokes the helper through the same interruption guard. Interrupted conversations retain their transcript/cut-short memory but do not transfer rumour effects.
- The menu build label and HUD build marker both show #0604.
- No economy or new feature work.

Verification against the committed source:
- Both embedded JavaScript blocks compile with the V8 Function parser — 2/2 PASS.
- Source contract checks: build labels aligned; planning stores pending rumour without transferring it; plan returns pending rumour; helper rejects interrupted plans; helper guards duplicate rumour insertion; endConvo applies the helper before other completion-only sharing — 6/6 PASS.
- Executed the actual extracted `applyConversationRumour()` helper in a deterministic V8 fixture. Interrupted case: no rumour, no association change, no fear change, no associate call — PASS. Completed case: rumour added, tree association changed by -0.5, fear increased by 1.5, one association call — PASS.
- Total: 10/10 source/compile/behaviour checks PASS.

Limits: helper-level deterministic fixture, not a full browser/world simulation. Live interruption timing, memory UI, save/load persistence, personality-specific dialogue quality, recall accuracy and multi-day relationship consistency still require Muse in-world verification. No CI or Muse acceptance is claimed.

## BUILD #0606 — defer apology personality change until completed conversation

Parent main HEAD: `6af53416df3d199cfa983449cd1d2a81a206e29b`.

Confirmed defect: when an NPC initiated an apology, `buildPlan()` immediately called `driftKindness(a, 0.05)`. Planning happens before the exchange finishes. An interruption could therefore change the apologizing NPC's kindness even though the apology was never completed, contradicting the interrupted-conversation no-progression rule.

Fix:
- `buildPlan()` now stores `kindnessDrift: 0.05` as pending plan data rather than mutating the NPC trait.
- `endConvo()` applies the pending personality delta only when `interrupted === false`.
- Completed apologies retain the original +0.05 kindness adjustment; interrupted apologies apply no trait or relationship progression.
- HUD, menu and update-check build identity advanced to #0606.
- No economy or new feature work.

Verification against committed source:
- Both embedded JavaScript blocks compile — 2/2 PASS.
- Source contract: build identity aligned, plan contains no kindness mutation, pending delta returned, completion guard present — 4/4 PASS.
- Executed the actual extracted `endConvo()` function with deterministic stubs. Interrupted apology: kindness remains 6.00, no completed-conversation relationship reward — PASS. Completed apology: kindness becomes 6.05 exactly once, both reciprocal conversation records and +2 friendship outcomes preserved — PASS.
- Total: 8/8 source/compile/behaviour checks PASS.

Limits: extracted actual-function fixture, not a full browser/world simulation. Personality dialogue quality, memory recall fidelity, save/load and multi-day relationship consistency still need Muse in-world verification. No CI or Muse acceptance is claimed.

## BUILD #0607 — validate reciprocal memories before dialogue recall

Parent main HEAD: `94e9105a57d9bf1fda13758e95bc5e28f8d97312` (river-survival changes retained).

Confirmed defect: `conversationRecall()` validated only the A→B memory timestamp and quote. It did not verify that B→A's reciprocal record came from the same exchange, same topic and same two speaker lines. If the directional records diverged (for example through partial/legacy save data), the dialogue could confidently attribute stale or mismatched words to the other NPC and claim both remembered the same conversation.

Fix:
- Recall now requires both directional records, both speaker lines, matching timestamps, matching topics and exact reciprocal speaker-line agreement.
- Any missing, stale, mismatched or expired reciprocal anchor suppresses the recall dialogue rather than inventing certainty.
- Personality-conditioned follow-up response selection remains unchanged.
- Build identity remains #0607. No economy or feature expansion.

Verification against committed source:
- Both embedded JavaScript blocks compile — 2/2 PASS.
- Actual extracted `conversationRecall()` fixture: valid reciprocal exchange recalls correctly — PASS.
- Stale timestamp, mismatched topic, misattributed quote, missing reciprocal line and expired memory are all rejected — 5/5 PASS.
- High-kindness and high-curiosity listeners produce their existing distinct responses — 2/2 PASS.
- HUD/menu/runtime build identity and guard source assertions — PASS.
- Total: 10/10 compile/source/behaviour checks PASS.

Limits: actual helper fixture and embedded-script compilation, not full browser/save-load simulation. In-world recall frequency, real legacy saves, personality dialogue variety and relationship effects still need Muse verification. No CI or Muse acceptance claimed.

## BUILD #0608 — correct shared-grief relationship wording

Parent main HEAD: `35428c9f3faa19cc9f7f8c2fdae546a858766a60`.

Confirmed defect: shared-grief dialogue always told the second NPC, "Our child should still be here with us." The death system explicitly marks grief for a deceased child, partner, parent or sibling. When two NPCs shared grief over a partner, parent or sibling (or had different family relationships to the same deceased person), the dialogue falsely called the deceased their child. This was a concrete relationship/family-memory contradiction.

Fix: replaced the false specific relationship claim with "We should still have them here with us." The shared loss is still acknowledged; grief topic, four-turn exchange and existing friend/trust outcomes are unchanged. Build identity advanced to #0608. No new system or economy work.

Verification:
- Both embedded JavaScript blocks compile — 2/2 PASS.
- Extracted actual grief branch exercised for child/child, partner/partner, parent/parent, sibling/sibling and mixed child/sibling grief — 5/5 PASS.
- All cases retain the grief topic and existing +3 friendship / +3 trust / 0 tension plan — PASS.
- No incorrect child assertion remains in the branch — PASS.
- HUD/menu/runtime build markers checked — PASS.

Limits: deterministic extracted-branch fixtures and script compilation, not full browser simulation. Muse must verify actual family deaths, grief memory, relationship-specific conversations and save/load in-world. CI and Muse acceptance not claimed.

## BUILD #0609 — reciprocal personality-driven disagreement

Parent main HEAD: `7fcba3a0d5de62e43e4d8230ac226b5e0798ea49`.

Confirmed defect: disagreement dialogue was largely generic. The responder's reply ignored their own patience, confidence, sensitivity and curiosity; the initiator's follow-up used patience alone. Relationship tension was also calculated only from the initiator's patience. A patient/curious NPC could receive the same dismissive reply as an impatient NPC, and the responder's temperament did not affect the social consequence.

Fix: both speakers' dialogue now reflects their own traits. Curiosity invites explanation; sensitivity protects the relationship; confidence states a firm position; patience changes the response to friction. Tension now considers both participants' patience and both participants' curiosity. Disagreement still grants no friendship or trust reward. Build identity #0609; no new features or economy work.

Verification:
- Both embedded JavaScript blocks compile — 2/2 PASS.
- Extracted actual disagreement branch tested with 10 deterministic personality combinations — PASS.
- Responder curiosity, sensitivity, confidence and patience each change the responder's actual reply — PASS.
- Initiator curiosity, sensitivity, confidence and patience each change the initiator's follow-up — PASS.
- Patience changes tension; two impatient speakers create more tension than two curious speakers — PASS.
- Disagreement grants no friendship/trust reward across all fixtures — PASS.
- HUD, menu and runtime build markers all report #0609 — PASS.

Limits: deterministic extracted-branch tests and JavaScript compilation only. Not a full live-world/browser or save/load test. Muse must verify real in-world conversations and relationship effects. CI and Muse acceptance are not claimed.


## BUILD #0610 — use the recipient's reciprocal relationship record in dialogue

Parent main HEAD: `49971f45459724ff7b5ff35780d03a0fd9a1e96e`.

Confirmed defect: several lines spoken by NPC B were derived from NPC A's relationship record (`ra`) rather than B's own reciprocal record (`rb`). Specifically, B could claim they remembered A's last topic when B's own memory recorded a different topic or none; B's invitation acceptance was scored using A's friendship/trust/tension; and B's closing hostile response was triggered by A's tension. Divergent/legacy relationship records could therefore make B's dialogue contradict B's own relationship state.

Fix:
- Added `relationshipReplyContext(rb)` to derive B's remembered topic, hostility and invitation acceptance from B's own record.
- B's repeat-meeting line now recalls only B's own recorded last topic; if B has no topic, it uses a neutral greeting.
- B's invitation decision uses B's friendship, trust and tension plus B's own sociability/kindness.
- B's closing response checks B's own tension.
- A's dialogue continues to use A's record; completed-conversation symmetric progression remains unchanged.
- HUD, menu and runtime build identity advanced to #0610.
- No economy or feature expansion.

Verification against committed source:
- Both embedded JavaScript blocks compile — 2/2 PASS.
- Extracted actual `relationshipReplyContext()` helper: recipient's remembered topic is selected independently from initiator's topic — PASS.
- Recipient hostility follows recipient's own tension, not initiator's — PASS.
- Recipient invitation acceptance changes with recipient's own friendship/trust/tension — PASS.
- Dialogue call sites verified to use reciprocal response context — PASS.
- HUD, menu, `MY_BUILD` and `window.__AG_BUILD` aligned to #0610 — PASS.
- Total: 6/6 source/compile/helper checks PASS.

Limits: deterministic helper fixtures and source/compile checks, not a full browser/world simulation. Muse must verify live asymmetric/legacy relationship states, reciprocal topic recall, invitation acceptance, hostile responses, save/load and normal symmetric relationships. CI and Muse acceptance are not claimed.


## BUILD #0611 — migrate legacy relationship tension-decay timestamps safely

Parent main HEAD: `25995b3e99ad0130f988dceaf788230a1339bf59`.

Confirmed defect: `relOf()` treated a missing legacy `_decayAt` as game minute zero via `(r._decayAt||0)`. Older saved relationships with positive tension could therefore lose years' worth of tension on first access after loading, regardless of when the saved relationship was last active.

Fix:
- When a relationship has no finite `_decayAt`, initialize it to the current `totalGameMins` before calculating decay.
- Do not erase or reduce its existing tension during migration.
- Subsequent accesses resume the existing 0.7 tension-per-day decay.
- Existing records with valid timestamps retain their elapsed-time decay behaviour.
- HUD, menu and runtime identity advanced to #0611.
- No new feature/economy work.

Verification against committed source:
- Extracted actual `relOf()` with a legacy record at game minute 1,000,000 and tension 8: first access preserves tension 8 and initializes timestamp to 1,000,000 — PASS.
- One game day later, tension decays gradually from 8 to 7.3 — PASS.
- Existing timestamped record two days later decays from 8 to 6.6 — PASS.
- Fresh record at its own timestamp remains at tension 8 — PASS.
- Both embedded JavaScript blocks compile — 2/2 PASS.
- HUD, menu and `MY_BUILD` identity aligned to #0611 — PASS.
- Total: 5/5 deterministic helper/source/compile checks PASS.

Limits: extracted real helper and script compilation; not a full browser save/load simulation. Muse must verify old save import, preserved tension, subsequent daily decay, current-save behaviour and repeated apologies/disagreements. CI and Muse acceptance are not claimed.


## BUILD #0613 — preserve completed apology progression

Parent main HEAD: `2a12bd57eaf186e8385ca99e7251c2c4edff1191`.

Confirmed defect: `buildPlan()` assigned the apology outcome (`+2 friendship, +2 trust, -3 tension`) inside the greeting branch. The planner then continued through topic selection and invitation scoring, where ordinary conversation outcomes could overwrite the apology outcome before `endConvo()` applied it. The transcript could therefore contain an apology and accepting reply while the relationship received only the unrelated topic's reward (or a disagreement outcome).

Fix: track whether the plan contains an apology and reapply the apology's relationship repair outcome after all topic and invitation scoring. The invitation/group decision is retained; only the relationship reward is restored. The existing interrupted-conversation guard in `endConvo()` still zeroes all relationship progression, so an interrupted apology cannot earn the repair reward. HUD, menu and runtime identity advanced to #0613. No new features or economy work.

Verification against committed source:
- apology flag initialized — PASS
- apology eligibility uses initiator tension/kindness and cooldown — PASS
- apology reward is applied after all topic and invitation outcome assignments — PASS
- repair outcome values preserved exactly — PASS
- HUD/menu/runtime build identity aligned — PASS
- interrupted conversations still zero out relationship outcome — PASS
- Outcome precedence fixture: ordinary topic outcomes (friendship/trust positive, neutral, and disagreement/tension) are overwritten by the apology repair outcome — PASS.
- Invitation/group field remains present because the final override spreads the existing outcome before replacing only friend/trust/tension — PASS.
- Interrupted apology remains unrewarded because `endConvo()` clears friend/trust/tension before applying relationship progression — PASS.

Limits: source-contract and deterministic outcome-precedence checks; not a full browser/world simulation or save/reload test. Muse must verify in-world completed and interrupted apologies, reciprocal relationship values, repeated conversations and persistence. CI and Muse acceptance are not claimed.


## BUILD #0614 — sleeping NPCs wake for survival needs

Parent main HEAD: `efd1f323169ffb012020f8bf6852f8feb948c038`.

Confirmed defect: the sleeping-state wake condition only interrupted sleep when food or water fell to `<=2`, while the active survival planner begins food/water intervention at `<=5`. A sleeper could therefore remain asleep through the normal survival intervention band and only wake at a more dangerous level.

Fix: align the sleeping-state food/water wake thresholds to `<=5`. The existing wake path clears `sleeping` and `sleepSpot`, records sleep duration and dreams, then falls through into the same tick's child/survival/work logic. Energy and morning wake conditions are unchanged. No new routine, economy or feature systems added. HUD/menu/runtime identity advanced to #0614.

Verification:
- sleep wake condition uses food<=5 and water<=5 — PASS
- old late-only food/water threshold absent from sleeping branch — PASS
- normal survival branch uses matching <=5 threshold — PASS
- wake clears sleeping state and sleep spot — PASS
- woken NPC continues into same-tick survival planner — PASS
- build identity advanced consistently — PASS
- food at intervention threshold: food=5, water=8, energy=4, morning=false → wake=true — PASS
- water at intervention threshold: food=8, water=5, energy=4, morning=false → wake=true — PASS
- just above both needs thresholds: food=5.01, water=5.01, energy=4, morning=false → wake=false — PASS
- fully rested wake: food=8, water=8, energy=9.5, morning=false → wake=true — PASS
- morning recovery wake: food=8, water=8, energy=7, morning=true → wake=true — PASS
- healthy night sleep continues: food=8, water=8, energy=4, morning=false → wake=false — PASS
- Six deterministic threshold fixtures passed; includes food and water at threshold, just above threshold, full-energy wake, morning wake, and healthy night sleep continuation.

Limits: source-contract and isolated threshold fixtures. No full browser day/night simulation, no real save/reload test, and no live NPC movement observation. CI and Muse acceptance are not claimed.


## BUILD #0615 — hut occupant collision exemption

Parent main HEAD: `7bf4ee2bab24c76240bb6bf062ec8618c9ad416f`.

Confirmed defect: sleep/home entry stores `insideHut` as a coordinate snapshot (`{x,y,by}`), but `obstacleCollision()` exempted an occupant only when `p.insideHut===hh` (object identity). The snapshot is not the live hut object, so collision resolution could treat the NPC's own hut as a solid obstacle during movement/separation and push the occupant out of the structure.

Fix: retain the existing live-reference exemption and additionally exempt a person who is explicitly `inside` when their stored hut coordinates match the hut being checked. This does not exempt a person outside, nor an occupant record pointing at a different hut. The existing door approach and all other obstacle collision remain unchanged. The build marker is #0615. No gathering, economy or new systems added.

Verification:
- reference exemption retained — PASS
- coordinate snapshot exemption requires inside flag — PASS
- sleep stores coordinate snapshot — PASS
- build identity #0615 — PASS
- solid collision still pushes outsiders — PASS
- snapshot occupant exempt — PASS (collision=false)
- live-reference occupant exempt — PASS (collision=false)
- outsider in hut footprint blocked — PASS (collision=true)
- occupant record for another hut blocked — PASS (collision=true)
- south door approach clear — PASS (collision=false)
- Five deterministic collision-condition fixtures passed: snapshot occupant, live-reference occupant, outsider in footprint, wrong-hut occupant, and south door approach.

Limits: source-contract checks and isolated collision-condition fixtures. No live browser movement/separation run, no visual inspection of campfire/board gathering, and no save/reload simulation. CI and Muse acceptance are not claimed.


### BUILD #0616 continuity note

A subsequent independent BUILD #0616 commit advanced the HUD/menu/runtime identity after the #0615 hut-collision patch. The #0615 coordinate-based occupant exemption remains present in the current #0616 `main` source. Current identity verified: HUD `BUILD #0616`, menu `BUILD #0616`, `MY_BUILD=616`. The latest #0616 changes are outside the scope of the hut collision fix; no claim is made here about their verification.


## BUILD #0617 — collision-aware animal wandering

Parent main HEAD: `070edcb68878e9d21f00397a2666b7e47076f1dd`.

Confirmed defect: animals using `wander()` checked only biome transitions (water/mountain). Unlike animal pursuit/drinking movement, the wander step did not consult `blockedAt()`, the shared obstacle grid used by pathfinding. As a result, wandering animals could walk through tree/rock/hut collision cells rather than turning or selecting another route.

Fix: each wandering step now checks `blockedAt(nx,ny)`. When blocked, the animal abandons the stale wander target and tries a clear horizontal or vertical slide; if neither axis is clear it stops for this tick and selects a new target on a later tick. Water/mountain avoidance and world bounds remain intact. No ecology systems or features added. HUD/menu/runtime identity advanced to #0617.

Verification:
- wander uses shared obstacle grid for forward step — PASS
- blocked route resets stale wander target — PASS
- axis slide checks obstacle grid — PASS
- water/mountain avoidance retained — PASS
- world bounds retained — PASS
- build identity #0617 — PASS
- tree/structure obstacle blocks forward movement and clears target — PASS
- blocked diagonal can slide along clear axis — PASS
- water boundary remains impassable — PASS
- clear terrain preserves normal movement — PASS
- Embedded script syntax compilation: 2/2 passed.
- Four deterministic movement-condition fixtures passed: obstacle blocks forward movement, diagonal axis-slide, water boundary rejection, and unobstructed movement.

Limits: compile/source-contract checks and isolated deterministic movement-condition fixtures. No live browser animal simulation, no measured wolf-to-camp distances, no saved-world ecology run, and no Muse acceptance claimed. Spawn fallback and resource target/reachability audits remain unverified and are not changed in this build.


## BUILD #0619 — validated animal spawn fallback

Parent main HEAD: `40f860a44ce2ec1966b57d50d85127409aca5d17`.

Confirmed defect: `spawnAnimals().wildPoint(minRadius)` tried 200 random locations, then unconditionally returned the hard-coded point `{x:900+tries*3,y:1100}`. That fallback bypassed the minimum camp-distance check, water/mountain rejection and collision/obstacle placement checks. It could therefore put wolves inside their 950-unit exclusion radius or any animal on blocked terrain after random attempts failed.

Fix: define one placement predicate covering requested distance from camp centre (1100,770), non-water/non-mountain biome and `blockedAt()`. Random attempts and a deterministic expanding-ring/full-world fallback use that same predicate. If no valid tile exists, return null and skip that animal rather than violate placement constraints. Existing radii and species counts remain unchanged when valid locations exist. No animal AI or ecology features added. Build identity advanced to #0619.

Verification:
- spawn fallback no longer uses hard-coded unvalidated coordinate — PASS
- all random attempts validate distance, biome and obstacles — PASS
- deterministic fallback also uses the same valid predicate — PASS
- wolf exclusion radius remains 950 — PASS
- small-animal exclusion radius remains 620 — PASS
- failed placement is skipped rather than violating constraints — PASS
- build identity #0619 — PASS
- 200 failed random attempts fall back outside wolf radius — PASS
- fallback rejects water and finds valid ground — PASS
- fallback rejects blocked obstacle cells — PASS
- no valid tile returns null instead of unsafe spawn — PASS
- Embedded script syntax compilation: 2/2 passed.
- Four deterministic fallback fixtures passed, including failed random attempts, water rejection, obstacle rejection, and no-valid-location handling.

Limits: source-contract, script compilation and isolated placement-predicate fixtures. No live-world animal spawn sampling, no measured live wolf/camp distances, no depleted-resource target test, and no seedling/boulder/mine reachability simulation. CI and Muse acceptance are not claimed.


### BUILD #0620 continuity note

A subsequent independent BUILD #0620 commit advanced the runtime identity after the #0619 spawn-fallback patch. The validated animal spawn predicate and deterministic fallback remain present in current `main`; current runtime identity is `MY_BUILD=620`. This note does not claim that the separate #0620 changes were audited as part of the spawn fix.


## BUILD #0621 — exclude seedlings from harvestable tree targets

Parent main HEAD: `51bedc6790fffc6268d49299fd304aff13c3bacf`.

Confirmed defect: `objsOf('tree')` returned every tree record, including `sapling:true` seedlings. The wood-harvest task calls `nearestObj(p,'tree')`, walks to the selected target, and only then checks `!n.t.sapling`. If a seedling is nearest, it can be selected repeatedly even though `fellTree()` explicitly rejects saplings. This can strand the worker on a non-harvestable target while a mature tree is available farther away.

Fix: the shared tree resource selector now returns only mature trees (`!o.sapling`). Seedlings remain in the world and continue growing; they are simply not offered as harvestable tree targets. Existing depleted bush and rock filters are unchanged. No new features or systems added. Runtime identity advanced to #0621.

Verification:
- tree harvest selector excludes all saplings — PASS
- sapling-only world yields no harvestable tree target — PASS
- depleted berry bushes remain excluded — PASS
- depleted rocks remain excluded — PASS
- non-berry bushes remain distinct from berry bushes — PASS
- build identity #0621 — PASS
- Embedded script syntax compilation: 2/2 passed.
- Five deterministic resource-selector fixtures passed: mature tree selection, seedling-only no-target result, depleted berry exclusion, depleted rock exclusion, and berry/non-berry bush separation.

Limits: source-contract, syntax compilation and isolated selector fixtures. No live NPC task simulation, no actual seedling pathfinding observation, no boulder/mineshaft path reachability test, and no save/reload run. CI and Muse acceptance are not claimed.

 
## BUILD #0622 — reject inaccessible mountain ore targets

Parent main HEAD: `577bbf0870a1fe237c4270f62bb8dccb61060561`.

Confirmed defect: `nearestOreTile()` accepted any tile where `oreAtTile()` found the requested ore, including mountain-biome tiles. The movement/pathfinding system treats mountains as impassable. The function also returned a cached ore tile after checking only that the ore kind still matched, so an inaccessible cached mountain deposit could keep being selected. The mining planner then repeatedly attempted to approach that location rather than choosing an accessible deposit.

Fix: a shared local predicate now requires both the requested ore and a walkable biome at the tile's world-space centre; water and mountain tiles are rejected. The same predicate validates cached results and every new search candidate. If no walkable deposit is found within the existing search radius, the selector returns null rather than sending an NPC to an inaccessible tile. Search radius, ore generation, mine yields, and mining progression are unchanged. No new systems added. Runtime identity #0622.

Verification:
- fresh search skips mountain ore and chooses walkable ore — PASS
- cached mountain ore invalidated and replaced — PASS
- no walkable ore returns null — PASS
- valid cached walkable ore retained — PASS
- Embedded JavaScript syntax compilation: 2/2 passed.
- Isolated selector fixtures cover fresh search, invalid cached mountain deposit, no walkable deposit, and valid cached deposit.
- Source review confirms major boulders remain infinite stone deposits and the shared rock target path is unchanged.

Limits: no live-world mining simulation, no measured route to a generated deposit, no boulder obstacle/approach test, no mine save/reload test. CI and Muse acceptance are not claimed.


## BUILD #0624 — reachable permanent-boulder approaches

Parent main HEAD: `bbc71d69a09cceb0ac38d4bf5fef38638236c3fa` (BUILD #0623 town-resource placement). That preceding independent change is retained; this boulder correction preserves its larger shared resource-clearance rule.

Confirmed defect: major permanent boulders can reach size 38, while the shared resource selector used a fixed 36-unit approach and the two direct stone-gathering paths used a fixed 40-unit offset. The obstacle grid blocks each rock out to its size plus 10, so these approach points can lie inside the boulder's own collision footprint. The old selector also fell back to an unchecked point when all candidate approaches were blocked. Stone-gathering branches selected the nearest rock by centre distance without checking whether a route existed, allowing an enclosed boulder to be retried indefinitely.

Fix:
- Compute the ordinary resource approach using the existing shared clearance rule, and for rocks enforce at least `rock.s + 16` world units from the centre (outside the rock collision radius).
- Check 24 angular approach candidates; reject blocked cells and water/mountain terrain. Return no target rather than an unchecked fallback when none is clear.
- For rock targets, sort candidates nearest-first and run A* until the first reachable approach is found. This avoids repeated selection of enclosed deposits and avoids running A* against every boulder on every tick.
- Route both stone-gathering branches (starter stone and furnace stone) through this same reachable-target selector.
- Preserve infinite-boulder behaviour and the existing harvest yield of exactly +2 stone. Existing save serialization and restore continue to include the full `rocks` array, including `infinite`/size state.
- Build identity #0624. No new features or economy changes.

Verification against committed source:
- 11/11 source-contract checks passed: build identity; upstream resource-clearance preservation; boulder collision clearance; expanded approach scan; blocked/terrain rejection; no unsafe fallback; nearest-first route checks; both stone-gathering call sites; +2 yield; infinite-deposit preservation; and save/restore coverage.
- Five isolated deterministic fixtures passed: large boulder approach clears the 48-unit collision radius; fully blocked approaches return no target; mountain approach is rejected; unreachable route is rejected; infinite boulder yields exactly two stone and remains undepleted.
- Existing save builder serializes `rocks`; save restore assigns `s.rocks` back to the world. This is source-level persistence verification only.

Limits: no embedded-script compilation run in this cycle, no full live browser/NPC movement simulation, no generated-seed sampling of all 24 permanent boulders, and no actual save/reload playtest. The deterministic route fixture isolates candidate rejection; it does not execute the game's full A* against a generated enclosed-boulder map. CI status returned no reported checks. Muse acceptance is not claimed.


## BUILD #0625 — persist active NPC conversations

Parent main HEAD: `6cb010625f35a8c198d6fcb99230c99fea32409e` (BUILD #0624 boulder audit evidence). Runtime change: `b5cca83f624b9677e2b9871b20f54679b925db94`; build-identity change: `6f78eef6194e59de7c3d19a4346d2812e37ef571`.

Confirmed defect: the active conversation was held only in the runtime `convo` object. Save data included completed conversation logs and each NPC's completed conversation history, but omitted the active participants, planned turns, current turn index/timer, and partial transcript. Reload therefore discarded an exchange mid-conversation, even though the participants' saved NPC records could still say they were talking.

Fix:
- Add a JSON-safe active-conversation snapshot to the existing save, storing participant and line-speaker IDs rather than live NPC object references.
- Preserve the conversation plan, dialogue turn index/timer, approach timestamp, interruption state, partial transcript, and pending share/rumour references.
- On load, reconnect IDs to the restored NPC objects and rebuild the live conversation state. Reject malformed snapshots, missing participants/references, and conversations involving dead participants instead of restoring broken references.
- Preserve completed conversation handling and relationship rewards; no new dialogue or social mechanics. Runtime identity is BUILD #0625.

Verification:
- 8/8 source-contract checks passed: build identity; snapshot inclusion; restore call; ID-based participant/speaker references; turn-state preservation; pending plan effects; and invalid/dead participant rejection.
- 5/5 deterministic serialization/restore fixtures passed: JSON-safe snapshot; participant object reconnection; turn index/timer/approach progress; partial transcript retention; and teacher/learner/rumour listener reconnection.
- The full source file was re-fetched from `main` after the runtime and build-identity commits; the committed source contains the snapshot and restore paths.

Limits: no browser reload with an actual live conversation, no Muse in-world verification, no save-quota stress run, and no end-to-end save/load matrix for all other world state in this cycle. No CI status checks or Muse acceptance are claimed. This is a focused fix for the confirmed active-conversation omission, not certification that all save/load state is consistent.


## BUILD #0628 — persist active group outings

Parent main HEAD: `933ef09253e4136106dd3ed00d2c17199c2ed2b4` (BUILD #0627). Runtime fix: `14862930dd9b510fa1ce20fc8c0622eafa9b0c96`; build identity: `5e2c418c0c3435ac9c901ef61706b233c112456b`.

Confirmed defect: active two-NPC group outings are held only in the runtime `group` object. The save persisted active conversations but did not persist the group outing. Reload therefore discarded the current trip/activity, its target, activity phase, timer, and speaking turn; participants could retain stale action/thought text while the coordinated task vanished.

Fix:
- Serialize active group outing participants and speaker by NPC ID, plus activity, label, target coordinates, travel/do phase, activity timer, and talk timer.
- Restore after NPC records load, reconnecting IDs to live objects.
- Validate distinct living participants, speaker, allowed existing activity types, and in-world finite target coordinates; reject malformed snapshots.
- Keep existing groupTick/endGroup behaviour and rewards unchanged. No new activity types or mechanics. Runtime identity BUILD #0628.

Verification:
- 8/8 source-contract checks passed: build identity, save/load integration, ID-based references, task progress/target serialization, reference reconnection, and validation guards.
- 8/8 deterministic JSON/restore fixtures passed: JSON safety, participant/speaker reconnection, activity/phase/timer preservation, target preservation, invalid activity/target rejection, dead participant rejection, and missing speaker rejection.
- Source re-fetched from main after runtime/build-identity commits; save and load hooks verified in committed source.

Limits: no actual browser reload during a live group trip, no full simulation of resumed gather/pond/explore/rest tasks, no save-quota stress test, and no Muse verification. CI status checks were not run/returned. This fixes the confirmed omission of active group task state only; it does not certify the full save/load matrix for positions, needs, inventory, relationships, resources, settlement, or time.


## BUILD #0629 — preserve relationships during legacy social migration

Parent main HEAD: `f56647f1ea0ece72fe57216d64a435ede4ea1955`. Runtime fix: `46a032ee44abe46fed408e5b491c17c9b39f2b1c`.

Confirmed defect: `loadGame()` invokes `ensureSocial()` for every restored NPC. When an older NPC record lacked `traits`, the migration initialized the new social profile and unconditionally assigned `p.rels={}`, discarding any saved relationship records. The loader therefore could erase friendship, trust, tension, familiarity and relationship facts for legacy NPCs.

Fix:
- Before social-profile migration, retain a valid existing `p.rels` map; if absent/invalid, recover a valid legacy `p.relationships` map.
- Initialize missing traits and personality defaults without resetting the relationship map.
- Reconnect `p.relationships` to the canonical `p.rels` object after migration.
- Existing dialogue, relationship scoring, decay and save format remain unchanged. Runtime identity BUILD #0629. No new systems/features.

Verification:
- 3/3 executable fixtures passed against the extracted committed `ensureSocial()` function:
  - Missing traits with existing `rels`: friendship/trust/tension/facts retained.
  - Legacy `relationships` alias without `rels`: records migrated and retained.
  - Modern traits plus existing `rels`: records retained and alias reconnected.
- Re-fetched `index.html` from `main`: build marker #0629, `MY_BUILD=629`, and `loadGame()` still invokes `ensureSocial()` for restored NPCs.
- Runtime function syntax/execution passed through the isolated fixture harness.

Limits: no real browser localStorage save/reload using an old-world fixture, no end-to-end position/needs/inventory/relationship matrix, no quota-pressure run, and no Muse verification. CI status and live Pages deployment are not claimed.


## BUILD #0630 — prevent opening formation from overwriting saved positions

Parent main HEAD: `2ba398b1599cde8f52ac52a8d9c99b2f762550a3`. Runtime fix: `732765eb3c4b966e454c271bbbb3470de3d4d512`.

Confirmed defect: after `generate();loadGame();`, the opening formation migration ran whenever the world had six living founders, day 1 and zero elapsed game minutes. It did not distinguish a fresh world from a loaded save. Therefore, a saved six-founder day-one world could have every saved NPC position overwritten with the default camp formation on reload.

Fix:
- Set `window.__loadedExistingSave=true` only after a valid saved world is accepted by `loadGame()`.
- Gate the one-time opening formation with `!window.__loadedExistingSave`.
- Fresh-world opening placement is unchanged. Loaded NPC coordinates are left as restored.
- No movement, needs, inventory or gameplay mechanics changed. Runtime identity BUILD #0630.

Verification:
- 3/3 executable predicate fixtures passed:
  - Fresh six-founder day-one world still receives opening formation.
  - Loaded six-founder day-one world does not receive formation override.
  - Non-pristine world does not receive formation override.
- Re-fetched `index.html` from main and verified the load flag is set after valid-save validation, the formation guard checks it, and `MY_BUILD=630`.
- Save payload continues serializing the full NPC records (`people:savePeople`); ordinary NPC fields including position, needs and inventory are retained in the person object by the existing serializer. No changes to those fields were made.

Limits: no live browser save/reload with a moved six-founder day-one world, no full position/needs/inventory round-trip matrix, no quota stress test, and no Muse verification. CI status and live Pages deployment are not claimed.


## BUILD #0631 — restore the accepted save seed before deterministic resource regeneration

Parent main HEAD: `0d0195dca9d402963fb7085d5671063f11ee3e2c`. Runtime fix: `ccfd66a744055485f22e9b76b6d0cbaf14cbff85`.

Confirmed defect: the startup seed is read from the primary localStorage save before `generate()`. If the primary JSON is corrupt, `loadGame()` falls back to the backup, but previously never changed the already-selected seed to the backup's `s.seed`. Generated bushes therefore belonged to the wrong seeded world; saved bush depletion/regrowth was then applied by array index to those mismatched bushes. The loader already restores saved trees and rocks as complete arrays, but bush state is intentionally overlaid on deterministic generated bushes.

Fix:
- After validating the selected primary or backup save, compare its saved seed with the startup seed.
- If different and finite, restore the saved seed and rerun deterministic `generate()` before applying saved people, trees, rocks and bush depletion/regrowth state.
- Matching seeds do not regenerate; saves without a seed remain backward-compatible.
- No resource quantities, depletion rules, regrowth timing, settlement rules, time progression or NPC task mechanics changed. Runtime identity BUILD #0631.

Verification:
- 6/6 checks passed:
  - Seed mismatch triggers exactly one regeneration.
  - Matching seed does not regenerate.
  - Missing seed remains compatible and does not regenerate.
  - Source branch exists after save validation.
  - Regeneration occurs before saved people/resource state is restored.
  - Runtime build identity is `MY_BUILD=631`.
- Re-fetched committed `index.html` from main and verified resource restoration order.
- Isolated executable fixtures validated the seed selection branch.

Limits: no live browser test corrupting primary storage and recovering from backup; no visual resource-by-resource depletion/regrowth round-trip; no live settlement/hut, seasonal clock or individual task persistence matrix; no CI status checks or Muse acceptance claimed.


## BUILD #0632 — reconnect restored settlement records to the live scheduler

Parent main HEAD: `cef42a1dfd21c14a724e801525070bdb1dfcfe3f`. Runtime fix: `b6411f04160e2617afc0a0aa0b9b426d10f8c37d`.

Confirmed defect: `loadGame()` restored saved settlement records into `window.__settlements`, but `settlementTick()` and `haulTick()` operate on the separate lexical `settlements` array created before loading. The restored records therefore were not the scheduler's live array. Subsequent settlement processing could see stale/empty records, losing settlement membership-based work and allowing incorrect settlement-cap/founding decisions after reload.

Fix: when a saved settlements array exists, assign it to the lexical `settlements` variable and publish that same array as `window.__settlements`. Legacy saves without the field retain the empty default. No settlement rules, membership rules, construction mechanics, ownership rules or scheduling cadence changed. Runtime identity BUILD #0632.

Verification:
- 9/9 executable/source-contract checks passed:
  - Loader reconnects lexical scheduler state.
  - Restored array identity is shared by local and window references.
  - Member list and storage data remain present in the restored object.
  - Legacy missing-settlement field defaults to empty.
  - Scheduler publishes the same live array.
  - Save serializes the published settlement records.
  - Settlement accumulator remains serialized/restored.
  - Hut and extra-hut arrays remain serialized/restored.
  - Construction progress and delivered material fields remain on the saved site objects.
- Re-fetched committed runtime source from main; confirmed BUILD #0632 and the restore assignment.

Limits: no browser save/reload test with populated settlements; no live migration arrival/membership/ownership validation; no in-world construction/material-pile progress round-trip; no accumulator boundary timing test; no CI status checks or Muse acceptance claimed.


## BUILD #0633 — offline progression uses the timestamp of the save actually recovered

Parent main HEAD: `2ac224e245e5deb66e7169be81a6eb4077a13849`. Runtime fix: `065c601cd3e2398521f4744dbe0ad55dfa827c1b`.

Confirmed defect: when the primary save JSON was corrupt, `loadGame()` recovered the backup successfully. However, the later offline-progression startup block independently re-read and parsed only the primary save key. Parsing the same corrupt primary threw into its catch block, silently skipping offline progression even though a valid backup world had loaded. This also meant the elapsed-time baseline was not tied to the save that was actually restored.

Fix:
- Capture `savedAt` from the validated save object selected by `loadGame()` (primary or backup) as `window.__loadedSaveAt`.
- Offline progression uses that timestamp directly instead of reparsing the primary localStorage entry.
- Preserve the existing 60-minute minimum, 1.5 game-minutes/real-second rate, 30-game-day cap, responsive 60-minute simulation slices, and same simulation engine.
- No clock, season, weather, simulation quantum or gameplay rules changed. Runtime identity BUILD #0633.

Verification:
- 11/11 checks passed:
  - Selected-save timestamp is captured only after save validation.
  - Offline progression reads the captured timestamp.
  - Offline startup no longer reparses primary storage.
  - Capture occurs before the offline runner.
  - Existing 30-day cap remains.
  - Weather is serialized/restored.
  - Day, clock and simulation remainder are serialized/restored.
  - Season remains derived from restored game day.
  - Timestamp fixture calculates expected offline elapsed minutes.
  - Equal timestamps produce zero elapsed progression.
  - Future timestamps do not produce positive offline progression.
- Re-fetched committed runtime source from main and confirmed BUILD #0633.

Limits: no browser test with a deliberately corrupted primary and valid backup; no wall-clock wait or offline catch-up end-to-end; no day/season boundary visual check; no weather transition round-trip; no fractional remainder drift measurement; no CI status checks or Muse acceptance claimed.


## BUILD #0634 — preserve NPC travel destinations and progress timers

Parent main HEAD: `15d44538ae1f887f39ce18a3ce72ac415cfc32cf`. Runtime fix: `fe15eea96d0d20faf63ee436ca93e456e09bb64b`.

Confirmed defect: the save JSON replacer deliberately omitted `pathTarget`, `pathAt`, `lastPos`, and `lastPosAt` from every NPC record, in addition to the transient `path` array. The active task data (reading, sleeping, migration, and GOAP food plan) was retained, but travelling NPCs lost their persisted movement destination and stuck-detection progress baseline on reload. This reset travel-progress diagnostics/timers and could make the next movement tick choose/re-evaluate a destination without the previous route target context.

Fix:
- Continue omitting `path` itself so routes are recalculated safely from the restored position against current obstacles.
- Preserve `pathTarget`, `pathAt`, `lastPos`, and `lastPosAt` as ordinary NPC save data.
- Existing reading progress, sleep state/spot/start, migration destination, gathering plan, retry deadlines and task timers remain serialized through the NPC record.
- No task selection, movement speed, reward, crafting, hauling, or survival rules changed. Runtime identity BUILD #0634.

Verification:
- 11/11 executable/source checks passed:
  - Partial book and reading progress survive JSON save serialization.
  - Sleep state, destination and start timer survive.
  - Migration destination survives.
  - GOAP gathering phase, source coordinates and progress timer survive.
  - Travel destination and route age survive.
  - Blocked-route retry deadline survives.
  - Stuck-detection position and timer survive.
  - Transient path array remains omitted for safe repathing.
  - BUILD #0634 identity present.
  - Save replacer no longer excludes the four progress markers.
  - Loader restores saved NPC records directly.
- Re-fetched committed runtime source from main.

Limits: no browser save/reload test with live NPCs performing each task; no live crafting/hauling completion test; no reward ledger instrumentation or exactly-once reward stress test; no collision/path reroute visual check; no CI status checks or Muse acceptance claimed. Reading reward completion is performed synchronously with clearing `p.reading`, but live reload-at-completion-boundary remains unverified.


## BUILD #0635 — sleep completion handles a valid zero-time start

Parent main HEAD: `246cf30386fcd75b07b42d68e887f1c8e15e050b`. Runtime fix: `c56af58278ff855fe079b6c2946a5c17b27a9b64`.

Confirmed edge defect: wake-up duration used `p.sleepStart||totalGameMins`. A legitimate numeric start time of zero was treated as missing, recording zero sleep duration even when the NPC had slept for a measurable interval. The completion state and dream were still applied; the defect was specifically the persisted/reportable sleep-duration result.

Fix:
- Use `Number.isFinite(p.sleepStart)` to distinguish a valid zero timestamp from an absent/invalid legacy timestamp.
- Preserve the existing fallback for legacy saves with no valid start time.
- No sleep thresholds, energy rates, wake-up rules, reading progress, book rewards, or task selection changed.
- Runtime identity BUILD #0635.

Verification:
- 10/10 source-contract checks passed:
  - BUILD #0635 identity.
  - Zero-valued sleep start is accepted as a real timestamp.
  - Sleep state is cleared before the wake-up dream is applied.
  - Dream remains within the active-sleep completion branch.
  - Reading completion clears `p.reading` before reward application.
  - Book count increment is attached to the one active reading completion.
  - Learned recipe books are no longer eligible.
  - Fully completed skill volumes are no longer eligible.
  - Reading/sleep fields are not excluded by the save JSON replacer.
  - Save serializer includes NPC records.
- 3 deterministic sleep-duration fixtures passed: zero start (90 minutes => 1.5 hours), nonzero start (same), and missing legacy start (zero inferred duration).
- Re-fetched committed runtime source from main.

Limits: these are source-contract and arithmetic fixtures, not a live browser save/reload run. No injected crash at a JavaScript instruction boundary; normal browser save and task-completion handlers are synchronous, so a periodic save cannot interleave halfway through the reward sequence. No live book completion/reward duplication test or live sleep wake-up/dream count test. CI/Muse acceptance not claimed.


## BUILD #0636 — prevent repeated settlement founding while a founder is migrating

Parent main HEAD: `45f9600673f3d61106ef315a06352af109d9b680`. Runtime commit: `79324b3fc31ccac20a9a2e1529c35d29fd965e45`.

Confirmed defect: `settlementTick()` selected an ambitious adult whenever `!p.settlement`. Founding sets `pendingSettlement` and `migrateTo`, but `p.settlement` is intentionally assigned only on arrival. Since the scheduler retries daily, a founder still travelling remained eligible and could found another settlement, overwrite the original pending destination, and leave the first settlement orphaned.

Fix:
- Exclude founders with an existing `pendingSettlement` or `migrateTo` from new settlement selection.
- Preserve the existing `!p.settlement` check and all founding, travel, arrival, membership, history, and settlement-cap rules.
- No crafting recipe, resource cost, furnace timing, or reward logic changed. Runtime identity BUILD #0636.

Verification:
- 5/5 source/build-contract checks passed: build header, menu build label, runtime identity, and the migration eligibility guard.
- 5/5 deterministic eligibility fixtures passed: fresh eligible founder remains eligible; pending founder, travelling founder, and already-settled founder are excluded; unrelated eligible founder remains eligible.
- The regression is specifically that a pending/travelling founder can no longer be selected for a second founding before arrival.

Limits: no live browser save/reload while a founder is migrating; no end-to-end settlement arrival/membership/history round-trip; no furnace or crafting crash/reload fault injection; no CI status checks or Muse acceptance claimed.


## BUILD #0637 — preserve due pregnancy when birth spawn fails

Parent main HEAD: `ce5291078475f5c6c04b60ce4d6c90ef85dd2ffe`. Runtime commit: `6abc65db5ba9976dcf3933120059d0569693e3fe`.

Confirmed defect: the due-pregnancy branch cleared `pregnantUntil` before calling `birth()`. `birth()` can return null when `findWorldSpawn()` cannot find a valid position. That permanently discarded the due pregnancy without creating a child.

Fix:
- Attempt birth first. If no valid spawn is available, return without clearing pregnancy or recording labour.
- Once a valid spawn exists, clear the due pregnancy and normalize `babyCount` inside `birth()`, before child/family state is saved.
- The child, parent IDs, reciprocal child IDs, parent memories and cleared pregnancy are committed by the existing `saveGame()` call as one successful birth state.
- The due branch records birth presentation only after a child is returned. No teleporting, feeding, caregiving, gestation duration, or relationship rules changed.
- Runtime identity BUILD #0637.

Tests:
- 9/9 source-contract checks passed.
- 3/3 deterministic boundary fixtures passed: invalid spawn retains pregnancy; valid spawn clears pregnancy and commits one child/labour record; reloaded successful birth is no longer due.

Limits: no live browser save/reload at the due boundary; no injected blocked-spawn browser test; no live child feeding/carrying/caregiving round-trip; no CI status checks or Muse acceptance claimed.


## BUILD #0639 — retain death chronicle across compact saves

Parent main HEAD: `bef4326abfb0dc2b85f8eb1cf0b74df50397bda2`. Runtime commit: `83ca15e0e19de3fca1db4a55f21bde6041b6abf6`.

Confirmed defect: death records and `_deathChronicleDone` persisted on each dead NPC, but save fallback level 2 kept only the latest 80 chronicle entries. If an older death entry fell outside that window, reconciliation trusted the persisted completion flag and did not restore the missing history entry.

Fix:
- Save all death-record chronicle entries alongside the bounded ordinary chronicle window, deduplicated by exact death text.
- Reconciliation now checks whether the death event actually exists before trusting `_deathChronicleDone`; missing legacy entries are restored once.
- Death records remain the durable source of event text/year/age/cause. Ordinary non-death chronicle retention remains bounded as before.
- No death cause, grief intensity, notification eligibility, task cleanup, merchant succession, or survival rules changed.
- Runtime identity BUILD #0639.

Tests:
- 9/9 source-contract checks passed.
- 3/3 deterministic fixtures passed: restore a missing old death entry once; do not duplicate an existing entry; a stale completion flag does not suppress repair.

Limits: no browser reload stress test across compact-save fallback; no live grief/participant cleanup/succession scenario; no CI status checks or Muse acceptance claimed.


## BUILD #0640 — release stale participant and task references when an NPC dies

Parent main HEAD: `1d297705099d35eb393aec6faec4d173c08a7f7b`. Runtime commit: `e3269d40fe3b1b9e5f151b861fbf72a3e9a7a325`. Runtime blob SHA: `85be469e301fda25a68656700f262496c179de71`.

Confirmed defect: `killPerson()` marked the deceased dead and cancelled an active group/conversation, but did not clear other live NPCs' direct references to that person. A baby could retain `carriedBy` pointing to the dead carrier, and a survivor's `pastime.targetId` could continue pointing to the deceased until a later AI tick. The deceased's own carrying, pastime and migration task fields also remained set. An immediate save/reload could therefore preserve stale task/participant state.

Fix:
- Clear the deceased NPC's outgoing carrying, pastime, migration destination and pending-settlement task state at the death boundary.
- Scan living NPCs immediately: release any child carried by the deceased without changing the child's current coordinates; cancel targeted discuss/help/teach pastime work and its travel state.
- Preserve unrelated survivor tasks, existing group cancellation, interrupted-conversation handling, death chronicle, family grief and succession logic.
- No construction/hauling completion reward is granted by this cleanup; dead NPCs remain excluded from subsequent task ticks. No resource or construction progress rules changed. Runtime identity BUILD #0640.

Verification:
- 7/7 source-contract checks passed.
- 6 executable fixture assertions passed: carried child released; child position unchanged; survivor's targeted help task cleared; unrelated survivor task retained; deceased outgoing task/migration references cleared; duplicate death remains blocked.
- Re-fetched runtime from `main` and confirmed BUILD #0640 and the committed source blob.

Limits: fixtures execute the extracted `killPerson()` function with controlled state, not a live browser session. No browser save/reload test with death injected during a live conversation, outing, haul, caregiving, migration or construction sequence; no full world integration run; no CI/Muse acceptance claimed.


## BUILD #0642 — world mayor succession survives death and reload

Parent main HEAD: `8d14ae9b2c0c64992ab3751ee5984d23f3682a7b`. Runtime commit: `408fe413c4f0eecb919182f54eed9127aed83ed7`. Runtime blob SHA: `de31e74ba94213909f6524ee4602f336d410a6b9`.

Confirmed defect: the world-level mayor was tracked only in `window._leader` by name. That value was not serialized. During a live session, a mayor's death left the stale name set, preventing another leader from being appointed. After reload, the in-memory name was lost, so a surviving existing mayor could be unnecessarily reappointed and receive duplicate leadership history.

Fix:
- Add `ensureWorldLeader()`, retaining a living leader by stable NPC ID and migrating legacy saves through a living Mayor/name fallback.
- If the current world leader dies, elect the successor immediately at the death boundary using the existing highest-int adult selection; record the appointment once.
- Persist and restore `worldLeaderId`; the society scheduler reconciles leadership without repeating an existing appointment.
- Preserve existing settlement-specific mayor selection, merchant succession, family notification, shop ownership, membership and hut rules. No economy or unrelated features changed. Runtime identity BUILD #0642.

Verification:
- 10/10 source-contract checks passed.
- 5 executable leadership fixtures passed: living incumbent retained; dead incumbent replaced; exactly one succession event; repeated reload/reconciliation does not reappoint; legacy save with a living Mayor remains stable.
- Re-fetched source from `main` and verified committed runtime identity/blob.

Limits: deterministic helper fixtures, not live browser save/reload integration. No live settlement migration, merchant transfer, hut occupancy, partner/family-role, or settlement-mayor scenario was run. No CI/Muse acceptance claimed.


## BUILD #0643 — remove dead settlement members and reconcile mayor exactly once

Parent main HEAD: `3c93e4045344380aeac81f4a2a0a391511266d9c`. Runtime commit: `114400243d3d590a1849071e537751b47e940334`. Runtime blob SHA: `fcb6cd5e20a1d2728b60f75a56877903f582f382`.

Confirmed defect: settlement rosters stored member names and the settlement mayor name independently of NPC death. Death marked the NPC dead, but did not remove its name from `st.members` or reconcile `st.mayor`. The normal job scheduler only replaced a mayor when at least one living member existed; an empty settlement could therefore retain a dead mayor indefinitely. The same stale state survived reload because death reconciliation did not repair settlement records.

Fix:
- At the death boundary, remove the deceased from active settlement membership when no living same-name member remains.
- If the deceased was settlement mayor, immediately elect the highest-ranked living adult member using the existing jobTick ordering, or clear the mayor when no eligible member remains.
- Record successor/vacancy history once; repeated death reconciliation does not repeat appointment or vacancy events.
- Run the same idempotent settlement cleanup after all saved death records are reconciled on load.
- Preserve the deceased NPC's historical `settlement` field, settlement history, merchant ownership/succession, world leadership, hut and family rules. No unrelated systems changed. Runtime identity BUILD #0643.

Verification:
- 10/10 source-contract checks passed.
- 6 executable helper fixture assertions passed: living successor elected; dead roster entry removed; repeated reconciliation does not duplicate appointment; empty settlement mayor cleared; vacancy recorded once; living same-name member retained.
- Re-fetched runtime and evidence from `main` after commits.

Limits: deterministic helper fixtures and source-contract checks, not live browser integration. Merchant, hut occupancy/ownership, partner/family, active participant and repeated browser save/reload cases still require Muse verification. No CI/Muse acceptance claimed.


## BUILD #0647 — merchant ownership succession reconciles after death and reload

Parent main HEAD before this task: `bdc5170e988bc4e8e3f8742e87f135ab1e410c60`. Runtime commits: `b7bd4714f6df50f0ca56df279ff19b5bffd92962`, `c0aa0009f971666d6a904be287b15fce50653670`. Build/menu synchronization commit: `b0c6f6ad6eab80cdcc98ee02812f6988ebc454ca`. Runtime blob SHA: `2f8176b5d79989c977074533243d40ec36222943`.

Confirmed defect: load-time shop validation cleared a dead owner's `ownerId` before death reconciliation. The later `ensureMerchant()` fallback selected a successor using wealth alone, rather than the live-death succession rule (family preference, then wealth + existing merchant role + charm). Thus a save/reload around a dead merchant could produce a different successor than the live death path; reconciliation did not itself complete the transfer. Legacy saves with an already-cleared `ownerId` had the same gap.

Fix:
- Keep a dead owner's ID through load validation so death reconciliation can run the canonical succession function.
- Recover legacy saves where `ownerId` is null but `formerOwnerId` identifies the dead owner.
- Route dead former-owner recovery in `ensureMerchant()` through the same succession logic rather than its wealth-only fallback.
- Persist succession source/time/destination metadata and a vacancy event guard; an empty shop can remain vacant and retry when a successor becomes eligible without duplicating vacancy history.
- Leave stock, sales, profit, ledger and customer inventory/tasks untouched during transfer. No economy feature changes.

Verification:
- 12/12 source-contract checks passed.
- 6 executable extracted-function fixture assertions passed: family preference/ranking select successor; stock/sales/profit/ledger preserved; repeated transfer exactly once; legacy null-owner save recovers; repeated legacy reconciliation does not duplicate; no-successor vacancy recorded once.
- Re-fetched runtime from `main` after code and build identity changes.

Limits: deterministic extracted-function fixtures and source checks, not live browser save/reload integration. Actual stock restock, customer tasks interrupted by merchant death, ledger UI and multiple real-world reload cycles require Muse verification. No CI/Muse acceptance claimed.


## BUILD #0650 — stable hut ownership, family succession and access after death

Initial main HEAD observed for this task: `1b0f8ae181e31838817ed261428bbf0d2b5d0d67`. Hut runtime commits: `3a1d019fe00ff735b9aab553bf7092d03558427b`, `4531beca57af1bc1d9dbf4edf0f32c59320993be`. Build/menu sync commit: `0c847a696f2717272594de9682115e5525cc3753`. Final runtime blob SHA: `e346fcac62b1900599e3947555d7ed664b75b248`.

Confirmed defect: huts used builder display name (`by`) as their only ownership identity. Death cleanup did not reconcile this field, and `homeHutFor()` resolved huts by name/family display-name links. This left ownership stale/ambiguous after death and gave no explicit persisted succession or vacancy result. Legacy huts had the same name-only representation.

Fix:
- New main, family and settlement-founded huts now store stable `ownerId` / `ownerName` while retaining `by` / `builtBy` for historical builder presentation.
- Death cleanup transfers ownership to the surviving partner first, then an adult child, then an adult parent; otherwise it marks the hut vacant.
- Store succession source/destination, timestamp, vacancy marker and a family access ID list. Repeated death reconciliation is idempotent and does not reset vacancy time or duplicate events.
- Apply reconciliation both at the live death boundary and after all people and hut structures are restored during load, repairing legacy name-only huts.
- `homeHutFor()` resolves inherited ownership and retained family access for surviving partner/children/parents, so the existing entry/sleep path can still find the hut. Main hut remains the existing communal fallback.
- No construction, pathfinding, sleep duration or resource rules changed.

Verification:
- 13/13 source-contract checks passed.
- 10 executable extracted-helper assertions passed: partner succession; family access IDs retained; partner, child and sibling sleep/entry resolution; private-hut isolation; repeated reconciliation exactly once; next-generation transfer; family access after second succession; vacancy exactly once; vacancy timestamp stable.
- Runtime and evidence re-fetched from `main`; build identity and menu label both #0650.

Limits: deterministic extracted-function fixtures and source-contract checks, not live browser save/reload integration. Muse must verify actual hut entry/exit, sleeping and save/reload across death, including legacy saves and multiple huts. No CI/Muse acceptance claimed.


## BUILD #0651 — partner references reconciled on death, lineage/history retained

Initial main HEAD: `1b6dff7fe0091221c2d9d1858f64d72a4df0181e`. Runtime commits: `149c335a5f3acc727ed04f24090cb7c7b083f67f` and `de7d6f350837ca88f7010f5d854ef93240058785`. Build/menu sync: `c20f42d83b61c4d1937bec3a9e0031c1c2948b92`. Runtime blob SHA: `d8ea12f6eb7f2f70e4ffccd8289705fa9136caf5`.

Confirmed defect: death marked an NPC dead but left their `partnerId` and the survivor's reciprocal `partnerId` intact. The survivor therefore remained marked partnered in core state; this affected relationship eligibility and happiness/household state even where some systems separately checked `dead`.

Fix:
- After family death notification, reconcile the deceased's current partner link and clear the surviving partner's pointer only if it still points to the deceased.
- Persist a `partnerHistory` record on both people with the deceased's stable ID and death event identity; retain survivor grief memory.
- Repair one-sided legacy links where the survivor points to a deceased NPC but the deceased has no current partner pointer.
- Run reconciliation at the live death boundary and after all saved death records have been restored on load.
- Never use `formerPartnerId` as a live relationship fallback; a later death of an ex-partner cannot terminate a current remarriage.
- Preserve `parentIds`, `childIds`, name-keyed relationship memories and all lineage links for multi-generation history/kinship.
- Existing save serialization spreads each person record, so the new partner history persists without a separate schema migration.

Verification:
- 10/10 source-contract checks passed.
- 8 executable helper assertions passed: reciprocal cleanup; both-side history; survivor grief memory; repeated reconciliation idempotence; legacy one-sided pointer repair; former-partner safety; current remarriage untouched; parent/child lineage retained.
- 3 additional JSON round-trip assertions passed: history and cleared pointer survive serialization/reload, multi-generation lineage remains, and no living NPC retains a partner pointer to a dead NPC.
- Build header, menu and `MY_BUILD` re-fetched from `main` and all read #0651.

Limits: extracted helper fixtures and source-contract checks, not a live browser simulation or user-save integration test. Muse must verify actual relationship eligibility, happiness, social pairing, marriage history, multi-generation family/kinship and repeated reloads. No CI/Muse acceptance claimed.

## BUILD #0652 — stale deceased partner references no longer block romance eligibility

Confirmed defect:
- `normalizeLegacyFamily()` migrated legacy spouse links without checking whether the referenced NPC was dead. A deceased NPC's legacy `partner` name could recreate reciprocal `partnerId` links after death reconciliation.
- A living survivor could retain a dead partner ID, which excluded them from the LOD singles pool and blocked later remarriage.
- Dead NPC records could retain a live partner pointer during legacy normalization.

Fix:
- Dead NPCs are never migrated from legacy spouse names; normalization clears their current `partnerId` and legacy `partner` field.
- Living NPCs with a missing/dead partner target have the stale current link cleared. When the dead record is available, stable-ID partner history, former-partner metadata and the survivor's death memory are retained exactly once.
- Legacy name-based migration now resolves only living NPCs and does not overwrite an existing different partner.
- Existing attraction/relationship records, memories, parent IDs, child IDs and partner history are left intact. Former-partner metadata is not treated as a current partner and does not block the LOD singles pool.
- No changes to attraction scoring, marriage thresholds, pregnancy, family creation or economy.

Verification:
- 11/11 executable extracted-function assertions passed: clear survivor's dead partner pointer; preserve stable deceased ID in history; preserve attraction/friendship values; idempotent repeated normalization; remove deceased legacy spouse field; former partner no longer blocks single eligibility; refuse legacy name migration to dead NPC; retain former-partner metadata/history; preserve valid living legacy reciprocal migration; LOD candidates exclude dead/already-partnered NPCs; retain relationship/attraction source data.
- 3/3 JSON round-trip assertions passed: cleared link and history survive save/reload; multi-generation parent/child lineage survives; repeated post-reload normalization does not restore dead links.
- Build header, menu label and `MY_BUILD` re-fetched from `main` and all read #0652.
- No CI statuses reported.

Limits:
- Tests execute the extracted production normalizer with deterministic fixtures and JSON serialization; they are not a live browser simulation or integration test against a player's existing save.
- Muse must verify actual LOD romance selection, conversation-based courtship, attraction, remarriage, history display, family-tree lineage and repeated real browser reloads. No Muse acceptance claimed.

## BUILD #0653 — live romance eligibility and completion revalidation

Confirmed defect:
- `romanceSegment()` could generate romantic courtship dialogue for a dead participant or an NPC with an existing partner. One-sided stale partner IDs were not treated as a current relationship, so misleading romance dialogue could still be generated.
- Courtship completion checked that both partner IDs were empty, but did not revalidate death, adult eligibility or kinship at the completion boundary. A participant becoming ineligible after the plan was generated could otherwise leave stale courtship outcomes eligible for commitment.

Fix:
- Romance segment now rejects null/self/dead/underage/same-gender candidates and rejects any non-mutual existing partner link. A mutually linked current couple retains its existing partner dialogue.
- Former-partner history is not treated as a current partner and does not block a new relationship.
- Completion now requires a non-interrupted exchange, both participants alive and adult, both currently unattached, and no kinship; these conditions are checked again immediately before the reciprocal partner IDs are assigned.
- Partnership memories are guarded against duplicates. Partnership IDs are written reciprocally before the save boundary.
- Existing interruption behavior still clears romance outcomes before completion; death cleanup already interrupts active conversations.

Verification:
- 12/12 executable extracted-production-function assertions passed:
  1. living unpartnered adults can court;
  2. dead candidates are rejected;
  3. currently partnered candidates are rejected;
  4. one-sided stale partner references are rejected;
  5. third completed exchange commits reciprocal partnership;
  6. repeated completion does not duplicate partnership memories or advance courtship after commitment;
  7. death before completion prevents partnership;
  8. interrupted courtship awards no progress or partnership;
  9. partner acquired during courtship blocks stale completion;
  10. kinship is revalidated at completion;
  11. reciprocal partnership IDs and counters survive JSON round-trip;
  12. post-reload death leaves survivor unattached.
- Build header, menu and `MY_BUILD` re-fetched from `main` and all read #0653.
- No CI statuses reported.

Limits:
- Tests execute extracted production functions and deterministic fixtures, including JSON serialization; they do not exercise actual browser NPC scheduling, active animation/conversation timing, or player saves.
- Muse must verify candidate generation, completed courtship across multiple conversations, interruption and death mid-conversation, former-partner remarriage, exactly-once partnership, and repeated browser reloads. No Muse acceptance claimed.

## BUILD #0654 — deceased family/activity participants cannot be restored

Confirmed defect:
- Active conversation restore validated the two primary participants but did not reject a deceased initiator, deceased speaker in saved dialogue lines, deceased teaching participant/learner, or deceased rumour listener.
- Active group restore validated the two group members but did not validate that the saved speaker was alive or even one of the two participants. A saved family/group activity could therefore reconnect a dead or unrelated speaker after reload.

Fix:
- Conversation restore now rejects dead primary participants, initiator, any saved dialogue-line speaker, teaching participant/learner, and rumour listener.
- Group restore now rejects a dead speaker and any speaker not equal to one of the two living group participants.
- Existing living activity restoration, world-target validation, family lineage IDs, relationship history and death records are unchanged.
- This is load-boundary stale task cleanup only; no new family activity feature or relationship mutation.

Verification:
- 11/11 executable extracted-production-function assertions passed:
  1. valid living conversation restores;
  2. dead dialogue speaker rejected;
  3. dead teacher rejected;
  4. dead learner rejected;
  5. dead rumour listener rejected;
  6. dead initiator rejected;
  7. valid living group outing restores;
  8. dead group speaker rejected;
  9. nonparticipant group speaker rejected;
  10. dead group member rejected;
  11. out-of-world group target remains rejected.
- Additional JSON save/reload fixture confirmed a dead parent referenced as teacher cannot be reconnected to a living child after reload.
- Build header, menu and `MY_BUILD` re-fetched from `main` and all read #0654.
- No CI statuses reported.

Limits:
- Extracted restore functions and JSON fixtures were executed; this is not live browser simulation.
- The fix guards restored active conversations and group outings. Ordinary caregiving, teaching/help target selection already filters dead NPCs at selection and execution time; Muse should verify this in-world, including family ties spanning multiple generations.
- No Muse acceptance claimed.

## BUILD #0655 — caregiving lineage validation and surviving-parent reassignment

Confirmed defects:
- Infant care selected only the female parent for food/water support. If the mother died while the father survived, the infant could still be carried/reassigned to the father but could not receive the existing caregiver feed/drink action from him.
- A saved `carriedBy` reference was accepted for any living NPC, even if that NPC was not the infant's parent. The infant was then repositioned to that unrelated NPC.
- Older-child feeding trusted a parent's `childIds` list without confirming the child's authoritative `parentIds` lineage edge.

Fix:
- Added `isLivingParentOf(parent, child)`, requiring both people alive with positive HP and the child's stable parentIds link to the caregiver.
- Infant caregiver selection now chooses the nearest living linked parent regardless of gender, allowing the surviving father or mother to resume care after the other parent dies.
- A carriedBy reference is retained only when it resolves to a living, valid parent; stale/dead/unrelated carriers are cleared before position-follow logic.
- Infant feeding/drinking still requires the existing physical `atApproach` check and caregiver resources. No remote/instant feeding was introduced.
- Older-child berry feeding now requires the same living parent-child lineage check and existing physical approach gate.
- The existing carried-child visual attachment remains for a valid parent; invalid carrier references cannot teleport the child to unrelated NPC coordinates.
- Parent/child lineage arrays and historical records are not rewritten or deleted.

Verification:
- 12/12 executable assertions against extracted production functions/blocks passed:
  1. surviving father is selected and provides infant food/water after mother death;
  2. satisfied infant needs do not trigger a duplicate feed/drink transaction on the next tick;
  3. unrelated living carrier is rejected and child coordinates remain unchanged;
  4. dead carrier reference is cleared;
  5. valid parent-child lineage is accepted;
  6. stale childIds alone cannot authorize caregiving;
  7. dead child is rejected;
  8. dead parent is rejected;
  9. lineage survives JSON round-trip;
  10. valid parent feeds older child once;
  11. satisfied older child is not fed again;
  12. mismatched lineage cannot authorize older-child feeding.
- Build header, menu and `MY_BUILD` re-fetched from main and confirmed #0655.
- No CI statuses reported.

Limits:
- These are executable extracted-production-function tests with deterministic fixtures, not a live browser simulation.
- The approach checks were exercised with a deterministic proximity stub; in-world line-of-sight/pathfinding remains for Muse to verify.
- A valid parent's carried-child visual attachment is intentionally retained; this fix prevents stale or unrelated carriers from causing repositioning.
- No Muse acceptance claimed.

## BUILD #0656 — teaching participant validation and knowledge provenance

Confirmed defect:
- Teaching pastime completion replaced a learner's inherited knowledge provenance with only `taught by <teacher>`, losing the original discovery/source chain.
- Teaching selection and execution relied on broad live-NPC filtering but did not validate a declared parent/child lineage edge in both directions. A stale one-sided family reference could still be used for a family lesson.

Fix:
- Added `validTeachingPair`: teacher and learner must both exist, be alive, have positive HP, and meet the existing adult-teacher / age-six learner limits.
- If a direct parent/child relationship is declared, the teacher's `childIds` and learner's `parentIds` must agree; reverse parent/child links are also checked. Unrelated living mentor/student teaching remains permitted.
- Candidate selection, per-tick target validation, and the final knowledge-commit boundary all use the same validator.
- Teaching preserves inherited `sources` (or legacy `source`) and appends the immediate teacher provenance once. The immediate `source` identifies the latest teacher.
- Existing `pt.done` completion guard remains; it is set only after final validation and knowledge commit. Existing targetId/done pastime data remains JSON-serializable and save-persistent.
- Dead/missing learner references clear the teacher's stale teaching pastime through the existing activity cleanup path. A dead teacher cannot run `preoccupy`.

Verification:
- 12/12 executable assertions against extracted production helper and teaching commit block passed:
  1. living reciprocal parent-child can teach;
  2. dead teacher rejected;
  3. dead learner rejected;
  4. teacher below teaching age rejected;
  5. learner below minimum age rejected;
  6. one-sided parent-child lineage rejected;
  7. unrelated living mentor/student pair remains allowed;
  8. teacher/learner IDs and unfinished pastime survive JSON round-trip;
  9. knowledge transfer commits once;
  10. inherited provenance retained and immediate teacher appended;
  11. repeated execution cannot duplicate provenance;
  12. dead learner fails completion validation.
- Re-fetched runtime confirms header, menu and `MY_BUILD` all #0632.
- No CI statuses reported.

Limits:
- Tests executed extracted production functions and deterministic fixtures, not browser scheduling or physical pathfinding.
- Interruption/death handling uses existing per-tick target validation: dead/missing learner invalidates and clears the teaching activity; dead teacher is skipped by the NPC tick. Muse must verify those transitions in-world, including during travel and immediately before lesson completion.
- No Muse acceptance claimed.

Repository state note:
- At the start of this turn, the fetched `main` runtime identified itself as BUILD #0631, despite the preceding conversation reporting #0655. The #0655 runtime changes were not present in the fetched file. This commit is based on the actual fetched #0631 source and identifies itself as #0632; no claim is made that the intervening reported builds remain in the current runtime.

## BUILD #0657 — group outing restore validation, death cancellation and exactly-once rewards

Repository reconciliation:
- The fetched main immediately before this fix was `dd6c0605afb679adce0c11bce9e1ee711aee6a7a`, labeled #0633 in the header, menu and `MY_BUILD`.
- The #0631 commit `7c0a9bedf3d8ebc02c787e9877672389ee687aa5` is a descendant of #0655 `652f686c9ad762cbc8c31b52b1390c2d48c1cba1`, not an unrelated branch. However, comparing #0654 to #0631 shows the #0631 index replacement changed the runtime by 157 additions and 405 deletions.
- The commit/evidence history for #0654 and #0655 remains present, but the runtime replacement dropped the #0654 group restore speaker guard and #0655 `isLivingParentOf` caregiving guard. Other runtime pieces from earlier work are also absent, including `window.__loadedSaveAt`, `ensureWorldLeader`, and merchant succession resolution metadata. Thus #0633–#0655 history/evidence exists, but those commits' complete runtime changes are not all present on main.
- The prior teaching validation work was retained in the fetched runtime as `validTeachingPair`; its displayed #0632 identity was incorrect. This build restores monotonic build identity to #0657. This task does not claim to restore all unrelated reverted systems.

Confirmed outing defect:
- `restoreActiveGroup` rejected dead primary participants but accepted a dead speaker or a speaker ID unrelated to either outing participant. The #0654 guard existed in commit history but was absent from the current runtime.
- `groupTick` silently discarded a group after participant death without requesting a save, leaving the previously saved active outing available to resume if the death/cancellation had not otherwise been persisted.
- `endGroup` applied rewards without rechecking participant/speaker validity at the final reward boundary.

Fix:
- Restore now requires both participants and the speaker to exist, be alive with positive HP, and the speaker to be exactly one of the two participants.
- `groupTick` revalidates the live participants and speaker before continuing; on death or stale references it clears the outing and requests a save.
- `endGroup` repeats the same validation immediately before rewards. Invalid/dead activities are cancelled without friendship, trust, familiarity, memory or mood rewards.
- A successful completion clears the active group and saves after awarding rewards. The existing null-group guard makes a repeated completion call inert, preventing duplicate rewards in the same saved runtime.
- Existing serializer retains participant IDs, speaker ID, target, phase, activity timer and talk timer.

Verification:
- 13/13 executable assertions against extracted production functions passed:
  1. valid living outing restores;
  2. phase, timers and speaker survive restore;
  3. dead participant/speaker rejected;
  4. unrelated living speaker rejected;
  5. dead unrelated speaker rejected;
  6. zero-HP participant rejected;
  7. missing speaker rejected;
  8. serialization retains IDs, target and progress;
  9. each participant receives one relationship reward;
  10. each participant receives one completion memory;
  11. repeated completion call is inert;
  12. death cancels outing and requests save;
  13. death at completion boundary grants no reward.
- All inline JavaScript blocks compile successfully with `new Function`; no syntax errors.
- No CI statuses reported.

Limits:
- Tests use extracted production functions and deterministic fixtures, not browser NPC scheduling, localStorage crash injection or in-world movement. A save request during time-skip can still be skipped by the existing save policy; Muse should verify normal-speed death cleanup and offline/skip transitions.
- No Muse acceptance claimed.


## BUILD #0658 — runtime regression reconciliation verification addendum

- Runtime commit: `99c648f9b14a031f5ffff7f3067b1daff439d685`.
- Runtime blob: `14b537af641b1587c3fb83f81845768b301afdf5`.
- Follow-up verification re-fetched `main` and passed **32/32** checks. This includes inline-script compilation; build identity; #0631 survival; #0632 scheduler; #0633–#0655 restoration markers; #0656/#0657 retention; and executable fixtures for hut succession/vacancy, partner-death history, legacy dead-spouse cleanup, parent-lineage validation, leader stable-ID selection, merchant succession, and death-chronicle deduplication.
- Remaining function-level differences from the #0655 source snapshot are intentionally retained current implementations: `nearestRiver`, `targetPoint`, `walkTo`, `choosePastime`, `preoccupy`, `npcTick`, `goapFoodTick`, `endGroup`, `groupTick`, and `restoreActiveGroup`. These preserve #0631 survival behavior and/or #0656/#0657 work. The `renderFamily` and `renderSaves` UI regions also differ from the snapshot and were not treated as core runtime regressions in this pass; no claim is made that those UI differences were reconciled.
- No browser automation, localStorage crash injection, generated-world long-run, or live in-world Muse run was executed. GitHub Actions/status and Muse acceptance remain separate verification gates.


## BUILD #0659 — prevent stale-snapshot runtime overwrite

### #0655 UI reconciliation
- Compared the complete `renderFamily()` region (through its close-button bindings) and complete `renderSaves()` region (through its final seed action) against the pre-overwrite #0655 snapshot `652f686c9ad762cbc8c31b52b1390c2d48c1cba1`.
- Both regions are byte-for-byte identical to #0655. `readSaveSlots()` is also byte-for-byte identical. No UI transplant was necessary or performed; replacing identical code would add risk without restoring behavior.

### Durable regression guard
- Added `scripts/regression-guard.mjs` (Node.js built-ins only). It checks 21 critical function declarations, 30 behavior sentinels spanning family/save UI, survival, fixed-step timing, recovered-save/offline progression, travel/sleep persistence, scheduler state, death/succession, caregiving, teaching, and group outings. It also checks that HTML header, menu subtitle, and `MY_BUILD` identify the same build.
- Added `.github/workflows/regression-guard.yml` to run `node scripts/regression-guard.mjs --self-test` on relevant pushes to `main` and pull requests.
- The self-test removes every occurrence of a required sentinel in a temporary in-memory source string and requires the audit to fail; it also changes `MY_BUILD` to zero and requires the build-identity check to fail.
- Added `development/INDEX_HTML_EDITING_RULES.md`: never wholesale-replace canonical `index.html` with a stale snapshot; fetch latest main, edit targeted blocks, preserve current fixes, run guard, then re-fetch and verify the commit/blob/build.

### Verification performed in this turn
- Guard source syntax parsed successfully.
- Current #0659 runtime passed all **21 function checks + 30 sentinel checks + build identity consistency**.
- Negative test: deliberately removed required sentinel was rejected.
- Negative test: mismatched `MY_BUILD` was rejected.
- `renderFamily()`, `renderSaves()`, and `readSaveSlots()` compared byte-for-byte equal to #0655.
- Header, menu, and runtime constant all report #0659.

### Not yet verified
- The workflow was just added/updated; do not claim GitHub Actions passed until a run reports success.
- No browser/Muse session was available in this turn. Muse must open the cache-busted #0659 page and inspect family tree generations/partner/parent/child display, named save slots, import/export, slot load/delete confirmation, and seed start. Also confirm the guard's CI run is green.


### BUILD #0659 — CI regression guard confirmation
- GitHub Actions run `52254940617` on guard-fix commit `32cd24785e24c620c2f197c6769d20fa0f75ef54` completed successfully.
- Job `runtime-regression-guard`: success. Logs explicitly report: removed-sentinel self-test passed; inconsistent-build-identity self-test passed; runtime guard passed with 21 functions, 30 sentinels, and consistent build identity.
- This is an actual GitHub Actions pass, not a local simulation. It validates the committed #0659 source snapshot at the workflow run's head SHA. The final evidence-only commit does not alter runtime or guard code.


## BUILD #0663 — commit-delta overwrite guard and complete function audit

### Commit-delta protection
- Guard compares `index.html` against the parent commit on pushes, or merge-base against the PR base. Workflow checkout now uses `fetch-depth: 0` so the comparison history is available.
- Block threshold: deleted lines greater than `max(200, ceil(previous line count × 2.5%))`, OR declared top-level function count drops greater than `max(3, ceil(previous function count × 2%))`.
- Legitimate large refactors require `development/INDEX_HTML_CHANGE_OVERRIDE.md` to be changed in the same push commit / PR change set. Evidence must contain `override: approved`, the exact comparison `base_commit` SHA, and non-placeholder `reason`, `scope`, `reviewer`, `tests`, and `risk_review` fields. Missing, stale, or incomplete evidence blocks the change.
- Editing rules document the no-whole-file-replacement rule, thresholds, and override format.

### Full runtime declaration audit
- Scanned current `index.html`: **299 unique top-level function declarations**.
- Guard now requires all **299/299** declarations, plus 30 behavior sentinels and header/menu/`MY_BUILD` consistency. The prior 21-function list was insufficient; the expanded audit now includes all declared runtime functions, including previously uncovered world generation, simulation, social/knowledge, condition, carrying, history, rendering, and utility functions.
- No required function is missing from the current runtime; no duplicate function entries remain.

### Negative/positive tests
- Removed behavior sentinel rejected.
- Mismatched build identity rejected.
- Simulated 450-line deletion blocked without override.
- Simulated function count drop from 299 to 280 blocked without override.
- Complete same-change evidence override accepted.
- Missing same-change override file rejected.
- Stale base SHA rejected.
- Placeholder evidence rejected.
- Ordinary 100-line targeted edit allowed.
- Guard source syntax parsed; current runtime audit clean.

### GitHub Actions verification
- Workflow run: `52255742386`; job `runtime-regression-guard` completed successfully.
- Log confirms all ten self-tests passed, including deletion threshold, function-count drop, valid/invalid override evidence, sentinel and identity negatives.
- CI output: `RUNTIME REGRESSION GUARD PASS: 299 function checks, 30 sentinels, consistent build identity.`
- Actual parent comparison passed for BUILD #0663: 3 deleted lines, previous file 7,771 lines, previous/current function counts 299/299, deletion limit 200, function-drop limit 6.

### Build identity and limitations
- Header: `BUILD #0663`; menu: `BUILD #0663 · A living world`; runtime constant: `MY_BUILD=663`.
- Runtime commit: `ed0bea5fbfb1c6d839dd8d2da0c7843e911747b6`; runtime blob: `c458824d22d7dd9bf91bec36cb2e15593aa9f387`.
- CI confirms guard logic on the changed #0663 commit. No browser/Muse session was available, so live-world/Muse acceptance and published Pages behavior remain pending.


## BUILD #0664 — obstacle-safe NPC separation

### Highest confirmed defect
- Audit covered `walkTo`, `atApproach`, `findPath`, `lineClear`, `nearestFreeCell`, `refreshObstacleGrid`, `obstacleCollision`, and `separatePeople`.
- Confirmed ordering defect: `separatePeople()` performed 24 pair-separation passes, corrected terrain collisions, then performed 8 more pair-separation passes without rechecking terrain. The final pass could push an NPC back inside a tree, rock, hut, furnace, or water boundary. This could cause collision correction on later ticks to displace actors repeatedly, producing apparent jitter/sticking and crossing-path overlap.
- Targeted fix: run `obstacleCollision` for each living actor after **each** pair-separation relaxation pass. Keep the existing 24 + 8 pass counts; no movement speed, route selection, target radius, or pathfinding changes.

### Regression protection and tests
- Added required runtime sentinel for the post-separation terrain-collision correction (guard now checks 31 behavior sentinels).
- Added `scripts/movement-separation-test.mjs`, executed in GitHub Actions on pushes and pull requests touching runtime/guard/test files.
- Test extracts the actual `separatePeople()` and `obstacleCollision()` implementations from `index.html`, then tests crossing/overlap cases around trees, rocks, huts, furnaces, and water.
- GitHub Actions result: **3,380 scenarios; zero terrain penetrations; zero residual actor overlaps**.
- Negative regression test removes the post-separation collision correction and confirms the guard rejects the missing sentinel.
- Existing overwrite-guard self-tests also passed: missing sentinel, build mismatch, large deletion, function-count drop, valid/invalid evidence override, stale SHA, placeholder evidence, and ordinary targeted edit.
- Runtime audit: 299/299 declared functions, 31 sentinels, consistent build identity.
- Guard and movement test scripts both passed syntax checks.

### Build and commits
- Runtime build identity: header/menu `BUILD #0664`; `MY_BUILD=664`.
- Runtime change commit: `2a881b1b54e381ca0d7725e4eb5cbcf630e487be`; runtime blob: `e68acb8fa7f2fd419020cd3fa4f88689bdc1bad8`.
- Movement test commit: `cb4a8c473a4cf5152ef7f57584a744098e533fea`.
- Guard sentinel commit: `0f09f32ad3b3e82797dc254b14432c2733b4adc8`.
- CI test/workflow commits: `75221544fbb77e8c2849a060ee4b6cf2fe3e1fda`, `85d06afab993f1fe268a6748b4acee3eacefad2a`.
- Verified GitHub Actions run: `52256371654`; job `161599362112`; conclusion **success**. Log includes `RUNTIME REGRESSION GUARD PASS: 299 function checks, 31 sentinels` and `MOVEMENT SEPARATION PASS: 3380 crossing/overlap scenarios; zero terrain penetrations; zero residual actor overlaps.`
- Latest verified code build URL: `https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/?v=85d06afab993f1fe268a6748b4acee3eacefad2a`.

### Scope and limitations
- Only the separation/collision ordering was changed in runtime. No new gameplay features, economy, pathfinding algorithm, movement speed, or interaction behavior added.
- The deterministic regression harness uses the actual runtime separation and obstacle-collision functions with controlled obstacle fixtures. It does not replace a full browser-driven generated-world test.
- Muse/live-world verification remains pending; no Muse acceptance is claimed.


## BUILD #0665 — reject blocked path endpoints

### Highest confirmed defect
- Movement audit revisited `walkTo`, `findPath`, `lineClear`, `nearestFreeCell`, obstacle-grid construction, terrain collision, and separation.
- Confirmed edge case: `nearestFreeCell()` searched the origin plus an 11-cell radius, but when every candidate remained blocked it returned the original blocked cell as though it were walkable. `findPath()` did not validate the returned start/goal cells before A* expansion.
- This allowed A* to produce a route whose start or destination was still blocked, instead of reporting no route. That can create an impossible approach and repeated stuck/repath behaviour in a large blocked region or enclosed target.
- Targeted fix: `nearestFreeCell()` now returns `null` when its bounded search finds no walkable cell; `findPath()` returns `[]` if either endpoint cannot be resolved. No path costs, movement speed, target selection, arrival radius, obstacle geometry, or simulation features changed.

### Regression protection and tests
- Added two runtime guard sentinels: null on exhausted nearest-cell search and explicit rejection of unresolved path endpoints. Guard now checks 33 behavior sentinels and 299 runtime function declarations.
- Added `scripts/movement-pathfinding-test.mjs`, which extracts the actual `nearestFreeCell()` implementation and verifies:
  1. Fully blocked neighbourhood returns null.
  2. A walkable neighbour within the existing search radius is recovered.
  3. An already walkable cell is preserved.
- CI now runs both the existing 3,380-scenario separation/terrain test and the new blocked-endpoint test on pushes and pull requests.
- Existing overwrite-guard self-tests remain enabled, including negative sentinel/build identity/deletion/function-count/evidence-override cases.

### Build and commits
- Runtime identity: header/menu `BUILD #0665`; `MY_BUILD=665`.
- Runtime commit: `e61f75f5d92a3436f6a7f91c03cf27c39ddf6459`; runtime blob: `baae614f6d755f1ce225a667d5005624cd4e4291`.
- Path endpoint test commit: `7032eeb095a79b23ef0d9038439cb9bdfa8c388d`.
- Guard update commit: `2fef18992a2d0fa7be52bc848a409f2c163351ef`.
- CI workflow commits: `fcd4c3321ed1cb8c53a3335d5a30aaceccdc3d5b`, `12aa3ace29cb6da6753fcfa75d49c404cc6f7e82`.
- GitHub Actions verification and Pages deployment are pending this evidence commit; record the final run IDs and conclusions after completion.

### Scope and limitations
- This closes the blocked-endpoint fallback defect only. It does not claim the entire generated-world movement audit is complete.
- Separation/collision regression coverage remains the existing controlled-fixture test; path endpoint coverage uses the actual helper with deterministic obstacle predicates. A browser-driven full-world traversal/stuck-duration test has not been run.
- Muse verification remains pending; do not treat CI as Muse approval.


## BUILD #0666 — movement audit continuation and spatial collision broadphase

### Current runtime audit
- The runtime now includes the BUILD #0665 blocked-endpoint fix and the subsequent BUILD #0666 spatially indexed obstacle-collision implementation.
- Audited the broadphase bucket construction and collision ordering against the prior exact hut/furnace/tree/rock collision checks. Candidate buckets retain the original obstacle type ordering and include a 160px safety margin plus cell-radius allowance.
- Checked obstacle lifecycle invalidation paths: tree felling, rock depletion/regrowth, sapling planting/maturation, resource pruning, hut construction stages, and furnace creation invalidate the obstacle grid so collision buckets are rebuilt on the next collision/path refresh.
- No additional confirmed runtime movement defect was found in this pass. The current audit does not claim a browser-driven generated-world pathing/stuck test.

### Regression harness integration
- BUILD #0666 replaced full-list obstacle collision with spatial candidate buckets. The existing separation test initially failed because its isolated harness did not supply the new bucket/grid dependencies; this was a test-fixture integration failure, not evidence of a live runtime regression.
- Updated `scripts/movement-separation-test.mjs` to build the same fixture candidate buckets and pass the required dependencies into the actual runtime collision function.
- Expanded `scripts/movement-pathfinding-test.mjs` from three helper checks to ten checks, including actual `findPath()` behavior for unresolved blocked starts/destinations, clear direct routes, a narrow obstacle corridor, pond/water avoidance, a hut south doorway, and a sealed region with no reachable endpoint.

### Final verification
- Latest runtime build: `BUILD #0666`; header/menu and `MY_BUILD=666` agree.
- Runtime blob SHA: `86153025f157c65ece232fab69bdb1593d763413`.
- Latest code/test HEAD at final verification: `ab62d90e437c06539dc4581c22959decc208a7b0`.
- Core regression workflow run: `52257575957`; job `161603309091`; conclusion **success**.
- CI log: `RUNTIME REGRESSION GUARD PASS: 299 function checks, 33 sentinels, consistent build identity.`
- CI log: `MOVEMENT SEPARATION PASS: 3380 crossing/overlap scenarios; zero terrain penetrations; zero residual actor overlaps.`
- CI log: `MOVEMENT PATH ENDPOINT PASS: 10 checks; blocked endpoint rejection, direct routes, narrow corridors, water avoidance, hut doorway reachability and sealed-region failure preserved.`
- Path test final commit: `ab62d90e437c06539dc4581c22959decc208a7b0`; final test blob: `29a9b0c95127f1ef91104a6b95eeda96486af94f`.
- Separation harness update commit: `9f912ac8c96f249eeff08d81bbe726872830d4b4`; final separation test blob: `bcfaf3cee9ed117a7953cfa4d7f7270d5cd2099e`.
- The BUILD #0666 Pages deployment completed successfully for an earlier code-identical commit; a newer Pages run for the test-only HEAD `ab62d90e437c06539dc4581c22959decc208a7b0` was in progress at this evidence update.
- Muse verification is not available through the connected tools in this session; no Muse approval or acceptance is claimed.

### Scope
- Runtime path endpoint behavior was corrected in BUILD #0665; BUILD #0666's spatial collision broadphase was audited and the test harness was adapted to it.
- No economy or gameplay features were added. Full-world browser traversal, long-duration stuck recovery, and Muse acceptance remain open evidence items.


## BUILD #0669–#0671 — generated-world movement validation

### Confirmed runtime defects and targeted corrections
- BUILD #0669 fixed a confirmed stale-cache defect introduced by BUILD #0668: `nearestRiver()` cached river-bank candidates without recording the world seed. Loading/regenerating a different seed could therefore reuse approach cells from the previous river layout. The cache now rebuilds whenever `riverBankSeed !== seed`.
- BUILD #0670 added a bounded animal movement replan in the wildlife `moveTo` path: one replan maximum per movement attempt, and only when the newly calculated route differs from the existing route. This prevents repeated identical route recalculation within one animal movement call.
- BUILD #0671 is the build identity used for the full generated-world verification pass.
- No economy or new gameplay features were added.

### Generated-world movement integration
- Added `scripts/generated-world-movement-test.mjs`, running the shipped runtime in headless Chromium and calling the actual generated-world audit hook.
- Five deterministic world seeds: `1`, `42`, `73421`, `20261228`, and `0xdecafbad`.
- In each world, the audit uses NPC-shaped actors with the runtime's actual `walkTo()`, `findPath()`, `obstacleCollision()`, `atApproach()`, and `separatePeople()` functions.
- Verified dynamic obstacle insertion and route replanning, a forced 60-game-minute stuck recovery, resource-task arrival, obstacle removal and path recalculation, and two NPCs crossing paths without overlap.
- Five of five generated worlds passed. The run reported 10 travel quanta across the selected routes.

### Regression results on BUILD #0671
- Runtime regression guard: **299 function checks, 35 sentinels**, consistent build identity.
- Separation/collision: **3,380 scenarios**, zero terrain penetrations and zero residual actor overlaps.
- Pathfinding: **10 checks**, including blocked endpoints, direct paths, narrow corridors, water avoidance, hut doorway reachability and sealed-region rejection.
- Generated-world movement: **5/5 seeds passed** for dynamic replan, 60-minute stuck recovery, task arrival, obstacle removal and crossing paths.
- GitHub Actions run `52259461970`, job `161609475141`: the targeted suites passed. The additional full-world wildlife/equivalence/performance step was still running at the time this entry was recorded; overall workflow conclusion is therefore **pending**, not passed.
- Pages deployment run `52259460384` for the same code/test commit completed successfully.

### Source identities
- BUILD #0669 river-bank cache fix: `1852b2a83715cc1e85228780f01d2ed0164c12bd`.
- BUILD #0670 animal movement replan fix: `376024813e387bf90e7f9598b017cefabc6b08ad`.
- BUILD #0671 build identity: `0614d4d826269d1cfca12c2506013764432cadf9`.
- Latest code/test HEAD at this evidence update: `d10e827b6198682326d2290b44d4446fc3a65125`.
- Runtime blob: `3a7298c7b83cf1f239b47a4404161d21be0bd59b`.
- Regression guard blob: `cacbf4d0def89d696824eb20a45b442777cbc479`.
- Generated-world movement test blob: `98e1b6043f3eb139557378ca0b864897051d2cc8`.
- Full-world simulation test blob: `b4c4bdb0e9d1b229b603720840e9251f78fd614f`.
- Workflow blob: `54e80cee5e9b639855c2f75b8d9b3fc51872baeb`.

### Remaining verification
- The full-world 90-day wildlife, fixed-step equivalence and collision-broadphase comparison has not yet reported a final result; do not mark the overall regression workflow green until it completes.
- Muse verification is not available through the connected tools in this session. No Muse approval or acceptance is claimed.

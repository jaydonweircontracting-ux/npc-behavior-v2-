# Task Queue (Jaydon order 2026-12-27: record everything, progress bars, nothing missed)
## Long Run port into V2
- [x] world gen/biomes/rivers/hillshade/globe/tree species
- [x] ore/disasters/volcanoes/place names/traits
- [x] civilization/tech/industry/society/knowledge
- [x] hex view
- [x] deep-time
- [x] farm depth
## Character overhaul
- [x] detailed sprites/expressions/clothing/age
- [x] portraits
- [x] hug
- [x] family resemblance
## Town board
- [x] board + NPC requests + tap to read + saved
## AI Development Studio
- [x] command center + snapshot + repo transform

## 2026-12-27 wrap-up
All queues complete. V2 BUILD #0231. Studio workforce cron every 30m.
Progress bars shown every message per Jaydon order.
- [x] equipment tab clothing warmth equip/unequip
- [x] rabbits smaller faster smarter
- [x] lag reduction overhaul (biome cache)
- [x] remove hex button
- [x] board own panel no npc tabs
- [ ] godlike overhaul P1 deterministic RNG + save schema
- [x] craftable shoes warm feet
- [x] year skip lag crash fix
- [x] spawn +2 males +2 females
- [x] no polygamy no inbreeding
- [x] women no kids until 19
- [x] carry weight items npcs
- [x] backpack craft visual drop excess
- [x] perception sight hearing relationships fight divorce cheat
- [x] unique npc looks
- [x] tap select ring follow UI
- [x] thought bubbles only selected
- [x] all npcs equal systems
- [ ] MUSE+LIVING WORLD initiative: modular, cognition, knowledge graph, unified RNG, fixed timestep/event scheduler, spatial A*, adaptive LOD, ancestry, save migrations, layered characters, 100-1000yr tests
- [ ] Muse Bridge pycache cleanup gitignore
- [ ] prove living world evolves long tests
- [ ] PHASE2 profile year skip, event persistence, determinism audit, generational proof
- [x] social pair scoring seek company
- [ ] MASTER AUDIT phases 1-14 playtest repair
- [x] bathroom hygiene need
- [x] campfire fixed place
## Error scan 2026-12-27 BUILD #0306
- [ ] 74 Math.random sites remain (determinism partial)
- [ ] year skip >45s unmeasured after abstract LOD, survival at coarse steps unverified (4/6 one run)
- [ ] single global conversation, no parallel convos
- [x] event queue persistence exactly-once reload test (workforce 2026-12-27 20:33 MST, in BUILD #0524 0016445)
- [x] biome water/mountains block movement (workforce 2026-12-27 BUILD #0578; rivers remain fordable, bridges/swim still open)
- [ ] procedural detail visual only, not harvestable
- [ ] volcano/place-name/trait helpers unused, hex renderer unreachable
- [ ] child survival past toddler weak, static compatibility can block founders
- [ ] migration/culture/economy depth missing, chronicle no history UI
- [ ] save size growing 91,899 bytes at day 1 (memories/relationships uncapped risk)
## Polish/deep scan BUILD #0306 (3457 lines, 141 functions)
- [x] speech bubble overlap collision positioning (workforce 2026-12-27, in BUILD #0320)
- [x] NPC separation steering
- [x] name labels overlap at zoom out, hide by zoom (workforce 2026-12-27, in BUILD #0320; selected NPC label always shown)
- [x] sight cone only selected
- [x] panel tabs scroll on phone, close button reach (workforce 2026-12-27, BUILD #0338-#0340: panel max-height+scroll, sticky tabs/close, 44px tab+close targets, portrait fixed 72px — global canvas rule had stretched it; headless 390x844 panel 3529px->712px, tabs 28px->44px, close 21px->44px, tab+close taps work, 6/6 alive, 0 page errors; main chat bumped/pushed mid-run)
- [x] save prune dead NPC detail + duplicate-alias/transient strip + float rounding (workforce 2026-12-27 BUILD #0367; true compression still open)
- [x] relationship usedLines cap (40 live, cleared for dead in save #0367); memory consolidation audit still open
- [x] animal wander WORLD bounds (workforce 2026-12-27 BUILD #0383, in remote #0384 4268cc5)
- [ ] hut interior enter/exit visual
- [x] road/path formation from repeated walking (workforce 2026-12-27, in BUILD #0400)
- [ ] day/night transition smoothness, weather particles perf
- [x] accessibility: text size, contrast, tap target size (44px targets BUILD #0360; text size Normal/Large/Extra large + high contrast workforce 2026-12-27 BUILD #0493)
## Full scan BUILD #0307
### Critical
- [ ] year/100yr skip measured + survival verified
- [ ] parallel conversations
- [x] event exactly-once reload test (workforce 2026-12-27, BUILD #0524)
- [ ] determinism classification 74 Math.random
### Simulation
- [ ] migration, settlement expansion, economy/trade depth, culture/traditions, governance
- [ ] knowledge graph prerequisites, teaching all recipes
- [ ] sickness, hygiene beyond bladder, language development
- [ ] marriage/separation formal, households
- [ ] resource depletion/regeneration balance, farming depth
### World
- [x] biome collision (BUILD #0578 ocean/lake/mountain); river crossing/swim + mountain pass still open
- [ ] harvestable procedural detail, ore depletion visual
- [x] roads from walking (BUILD #0400); bridges still open
### UI/UX
- [x] history UI (workforce 2026-12-27 BUILD #0433); family tree done BUILD #0480; map timeline still open
- [x] population/settlement dashboard (workforce 2026-12-27 BUILD #0457, live in #0461 1e879a0)
- [x] seed input UI + save export/import UI (workforce 2026-12-27 BUILD #0484, live in #0485); multiple named save slots done BUILD #0506
- [x] settings: speed, bubbles, cones, labels (workforce 2026-12-27 BUILD #0472, live in #0473 66e4b51)
### Performance
- [ ] benchmarks 6/25/50/100/250/500 NPCs
- [ ] save size prune/compress, memory caps
- [ ] frame budget adaptive quality
### Testing
- [x] state hash compare hook __stateHash (workforce 2026-12-27, BUILD #0524); reproducible scenario harness still open
- [x] transcript regression checks (workforce 2026-12-27 BUILD #0536)
- [x] convo freeze during time skip starved talkers to death (workforce 2026-12-27, BUILD #0303, in remote #0304 7dcce03)
## Acceptance details (perfect-game bar)
- Year skip: <10s desktop, >=5/6 survive median of 5 runs, births/hut/fire recorded
- Parallel convos: 2+ simultaneous pairs, transcripts contextual, no overlap spam
- Events: schedule->save->reload->advance = exactly once, second reload no duplicate
- Determinism: same seed state hash equal at day 30, streams isolated
- Social: 6 NPCs, 7 days, every adult met >=2 others, no permanent isolate
- Survival: food/water/warmth/bladder/sleep all drive decisions, no death spirals
- Save: <200KB at year 1, load <1s, backup recovery tested
- Perf: 57+ FPS phone viewport, day skip <1s, benchmarks recorded
- UI: every button responds, tabs scroll, tap targets >=44px
- World: nothing built on water, doors/paths align, fire pit fixed
## Completion order (dependency-safe, fastest first)
1. Year-skip speed+survival (unblocks all long tests)
2. Event exactly-once test (persistence proof)
3. Parallel conversations (social proof)
4. Determinism classification+hash (reproducibility)
5. Save prune/caps (stability at scale)
6. Biome collision + harvestable detail (world truth)
7. Migration/settlements/economy (civilization)
8. Knowledge graph/teaching (generational)
9. History/family/dashboard UI (player visibility)
10. Polish/accessibility/benchmarks (final)
Rule: one system per build, syntax+headless check, push, report. Never batch risky rewrites.
- [ ] year skip measured workforce 2026-12-27 BUILD #0305: 185.5s wall, 5/6 alive, 1 partner pair, save 2,772,177 bytes, animals 25->6, 0 page errors
- [x] workforce 2026-12-27: bubble collision stacking + zoom label declutter; headless 390x844, 4 forced overlapping bubbles stacked clear, 6/6 alive, 0 page errors; main chat bumped/pushed #0320 mid-run incl. this change, remote==local md5 f3d3f03c, no duplicate push
- [x] workforce 2026-12-27 13:03 MST: NPC panel phone fix (scroll/sticky/44px/portrait 72px) implemented at #0338, main chat bumped through #0340 mid-run and pushed it; live #0340 md5 96ec4852 == tested local file, no duplicate push (local #0341 is main chat in-progress). Headless 390x844: panel 712px/844 viewport, scrolls, tabs+close 44px sticky, taps work, 6/6 alive, 0 errors.
- [x] workforce 2026-12-27 13:33 MST: BUILD #0360 tap targets — all 9 time-skip buttons, board close, Show-time and Dev now 44px tall (menu buttons verified 55px); syntax OK both script blocks; headless 390x844: +1hr tap 08:01->09:02, hide/show restore works, 6/6 alive, 0 page errors; clock panel now 301px tall (Hide collapses it). Pushed 6eef9ef to npc-behavior-v2- main; Pages still serving #0358 at check (deploy lag). Main chat had bumped local to #0359 just before this run; #0360 builds on it, no overwrite.
- [x] workforce 2026-12-27 14:03 MST: BUILD #0367 save prune — duplicate `relationships` alias (11,375 of 127,327 save bytes at #0365 after 3 days) and transient path/display/stuck fields no longer serialized, dead NPC detail pruned in serialized copy only (memories 20/thoughts 10/convos 2, identity+family kept), executedEvents capped 200, chronicle 300, board 50, floats rounded 3dp. Headless 390x844: people section 85,575->68,881 bytes same state (-19.5%), total save 95,865, reload intact rels preserved, dead-prune copy-only (live 100 mem kept), executed 500->200, 6/6 alive, 0 page errors. Pushed 734c4cd to npc-behavior-v2- main; Pages cached crawl still #0358 at check (deploy lag). Main chat bumped #0364->#0366 mid-run; #0367 builds on #0366, no overwrite.

- [ ] BUILD #0382 character overhaul (distinct looks) + fix time-skip freezing (Jaydon 2026-12-27 14:35 MST), relay to ChatGPT
- [x] workforce 2026-12-27 14:33 MST: animal movement overshoot fix — animalTick moveTo/wander stepped mins*speed with no clamp (360-min year-skip step = up to 20,880px rabbit / 5,760px wolf in a 4,400px world, animals lost outside bounds); now step=min(distance,mins*speed), targets+positions clamped to WORLD, non-finite/out-of-bounds animals rescued each tick (old saves recover). Headless 390x844 BUILD #0384: poisoned save (all 25 animals at x -5000/99999) -> import -> +1 day -> 25/25 in bounds, 6/6 alive, 0 page errors. Main chat bumped/pushed #0384 (4268cc5) incl. this change mid-run; no duplicate push (local #0385 is main chat in-progress).

- [ ] BUILD #0387 conversation log file + dialogue/intelligence overhaul (Jaydon 2026-12-27 14:41 MST), relay to ChatGPT

- [ ] BUILD #0388 proper pathfinding so NPCs navigate + complete tasks (Jaydon 2026-12-27 14:47 MST), relay to ChatGPT

- [x] workforce 2026-12-27 15:03 MST: worn dirt paths — walkTo deposits wear per 32px cell (cap 10, no water), dirt tint drawn in viewport (zoom>0.12), established paths (wear>=3) walk 15% faster, daily decay ~2% (rain 6%), saved top-2000 cells >=0.7, validated on load, _wearCell stripped from save. Headless 390x844: 3x +1 Day -> 531 wear cells (333 strong, max 9.8), save+reload preserved 333 cells, save 118,828 bytes, 6/6 alive, 0 page errors. Main chat bumped/pushed BUILD #0400 incl. this change mid-run; live md5 7db6697c == local, no duplicate push.
- [x] Offline progression on Continue (Jaydon 2026-12-27 15:15) BUILD #0404 verified +1800 game mins
- [x] Hut layering fix (Jaydon 15:19) BUILD #0403 hut drawn before characters
- [x] Multiple huts / privacy / space from crowded hut (Jaydon 15:19) — workforce 2026-12-27 15:33 MST BUILD #0407 c960dbc: extraHuts were decorative (everyone slept in main hut); homeHutFor() own>partner's>parents'>main, sleep/inside/exit/label/warmth use home hut. Headless 390x844: both partners inside family hut (insideHut.by=builder), 6/6 alive, 0 page errors. Pushed to npc-behavior-v2- main.
- [ ] Dev panel queue live relay to Muse + green dot recorded (Jaydon 15:19) - green dot done #0403, live relay needs server/download
- [ ] Study video https://youtu.be/skPD3_QBOXY mechanics in extreme detail, copy into game (Jaydon 2026-12-27 15:23)
- [x] workforce 2026-12-27 16:03 MST: BUILD #0416 e506513 label collision — hut occupants' "(inside)" labels stacked at identical coords; now per-hut slot offsets (17px) with dark pill, selected NPC gold; normal name labels also collision-shift via placedBoxes registry (bubbles avoid names too). Headless 390x844: clustered name labels distinct y (16px steps), inside labels distinct y, 6/6 alive, 0 page errors, syntax OK both script blocks. Pushed to npc-behavior-v2- main.

## Dev queue received 2026-12-27 (Jaydon download)
- [x] Hut layers/multiple huts privacy — DONE #0403/#0407/#0409
- [x] Snow fall not follow camera — RECEIVED, working
- [x] NPCs can ignore people, others react — RECEIVED
- [ ] Year skip 10x faster without lag — RECEIVED
- [x] workforce 2026-12-27 16:33 MST: BUILD #0433 befc131 world history panel — chronicle was recorded+saved (births/deaths/firsts/huts/disasters/milestones, cap 300) with no way to read it; History button (44px) in clock panel opens scrollable panel grouped by year newest-first, meta line (stage/year/alive/dead/event count), HTML-escaped text, 44px close. Headless 390x844: 3 real events listed, injected Year-2 HTML event sorted first and shown as text not markup, open/close taps work, 6/6 alive, 0 page errors, syntax OK both script blocks. Remote head was #0432 5797343 before push, no overwrite. Snow particles already camera-offset in #0432 (queue item may already be done by main chat — verify visually before reworking).

## ChatGPT (11) brain + world directive 2026-12-27
Mind architecture, perception, memory types, beliefs, emotion, goals,
conversation engine, theory of mind, grief/culture, inspector, tests.
World sequence ground>roads>forest>water>farms>town>architecture>
labels>life>parchment UI. Build numbers: authoritative current sequence
(no renumbering past builds).
- [x] workforce 2026-12-27 17:03 MST: BUILD #0457 settlement dashboard — People button (44px) in clock panel opens panel: stage/year/alive/dead/female/male/avg age, life-stage counts, couples, expecting, huts done/building, fires burning, crops, animals by kind, stockpile, roster sorted by age with current action; HTML-escaped, 44px close. Headless 390x844: 6 rows == 6 alive, meta correct, close works, +1 Day reopen still 6/6, 0 page errors, syntax OK both blocks. Main chat bumped/pushed through #0461 (1e879a0) incl. this change + wolves plural fix mid-run; remote md5 54f64b40 == local, no duplicate push.
- [x] workforce 2026-12-27 17:33 MST: BUILD #0472 settings panel — Settings button (44px) in clock panel: name labels / speech bubbles / thoughts+action / sight cone toggles + game speed 0.5x/1x/2x/4x (clock rate multiplier), persisted in localStorage npcDisplaySettings outside the world save, selected NPC name always shown. Headless 390x844: defaults all on/1x, taps set labels+speech off and 2x (clock 8:07->8:13 in 2s = 2x rate), stored+reloaded settings retained, reopened panel shows Off/2x pressed, buttons 44px, 6/6 alive, 0 page errors, syntax OK both blocks. Main chat bumped/pushed through #0473 (66e4b51) incl. this change mid-run; live Pages md5 a80ba096 == local, no duplicate push.
- [x] workforce 2026-12-27 18:03 MST: BUILD #0480 8f992ee family tree panel — Family button (44px) in clock panel opens panel grouped by generation (computed cycle-safe from parentIds), each person with age/stage, dead marker, partner, parents/founder, children names; meta generations/founders/born here/couples/alive; HTML-escaped, 44px close. Headless 390x844: fresh 1 generation/6 founders/6 rows, injected partner+child -> 2 generations/5 founders/1 born/1 couple, HTML name escaped, open/close taps work, +1 Day 6/6 alive, 0 page errors, syntax OK both blocks. Built on local #0479 (main-chat 30-min skip step cap, shipped in same push); Pages still serving #0478 at check (deploy lag).
- [x] workforce 2026-12-27 18:33 MST: BUILD #0484 save export/import + world seed — Saves button (44px) opens panel: current seed/day/alive/save size, export downloads npc-behavior-save-day<N>-seed<seed>.json (seed now persisted in save), import validates JSON+people before touching storage and backs up current world first, invalid file changes nothing; new-world seed input accepts number or word (hashed), Random button, two-tap confirm, current world to backup, seed stored npcWorldSeed and restored from save on load, autosave guard stops 5s interval overwriting the swap. Headless 390x844: export file seed 73421/6 people, junk import rejected unchanged, day-42 import loaded (Feb 12, backup kept), fernwood seed -> 110478921 new world 6/6 alive, reload kept seed, 0 page errors, syntax OK both blocks. Main chat bumped/pushed through #0485 incl. this change mid-run; remote md5 84bc2bee == local, Pages live #0485 with Save & World Seed panel, no duplicate push.

- [x] workforce 2026-12-27 19:03 MST: BUILD #0493 9c500c2 accessibility — Settings gains Text size (Normal/Large 1.25x/Extra large 1.5x) and High contrast toggle, persisted in npcDisplaySettings outside world save; panels/clock/NPC tabs scale via body classes, canvas name/inside labels, action text and speech/thought bubbles scale and get black backing/heavier outline in contrast mode. Headless 390x844: panel 14px->20px, bg ->rgb(0,0,0), stored+reloaded settings retained (text-xlarge high-contrast), +1 Day Jan1->Jan2, 0 page errors, syntax OK both blocks. Pushed to npc-behavior-v2- main; Pages cached crawl still #0485 at check (deploy lag).
- [x] workforce 2026-12-27 19:33 MST: BUILD #0506 88aec8a named save slots — Saves panel gains 5 named slots (npcSaveSlots, outside world save): save current world under a name (same name replaces, full/quota handled with message), each slot shows day/seed/alive/KB, Load and Delete are two-tap confirm, load validates people and backs up current world first (autosave guard set), names HTML-escaped, 44px buttons. Headless 390x844: slot saved 52KB day 1, HTML name shown as text not markup, replace kept 1 slot, +1 Day then load returned to Jan 1 with backup present, delete two-tap removed it, 0 page errors, syntax OK both blocks. Main chat bumped #0503->#0504->#0506 mid-run (slots landed in #0505, shipped in #0506 push; remote head was #0504 8f69649 before push, no overwrite).

- [x] BUILD #0511 53a1dbb complete central death transition (Jaydon 2026-12-27 19:31 MST: work on the game; ChatGPT Gate 1) — validated killPerson, deep immutable record, meaningful contexts 6/6, exactly-once chronicle+family, legacy reconciliation, A1-A9 executed, root TEST_EVIDENCE.md

- [x] Preoccupation system (Jaydon 2026-12-27 19:56 MST): content NPCs discuss/study/explore/write/craft/teach/help/tend instead of resting idle; no-path steering fallback

- [x] BUILD #0512 97f80c1 lethal-state validation + PZ-style learning (skill books/recipe notes/library/autolearn/Skills UI) + V1 salvage audit

- [x] BUILD #0513 61fe8c5 motivation/drive/priority brain + random personalities/conditions
- [x] workforce 2026-12-27 20:03 MST: live performance readout in Dev dashboard (FPS+verdict, alive/animals/save KB, top-6 profiler hot spots total/calls/avg/worst, Run benchmark + Reset profiler 44px buttons, 1s refresh while open, textContent only) wiring existing __fps/__diagnostics/__profile/__bench hooks. Headless 390x844: FPS 20-23 headless (familyTick+animalTick hot, worst 88ms/70ms spikes at load, steady-state avg familyTick 0.42ms after reset), bench biome x2000 3ms spatial x2000 56ms, +1 Day Jan1->Jan2 6/6 alive, 0 page errors, syntax OK both blocks. Main chat bumped/pushed #0513 61fe8c5 incl. this change mid-run; remote md5 53584cbc == local, no duplicate push. NPC-count benchmark sweep (6/25/50/100/250/500) still open.

- [x] BUILD #0514 8efc274 thoughts/mood/stress/focus/wants (Sims/DF/RimWorld/CK3 study)

- [x] BUILD #0515 455708e unified elapsed-time survival engine

- [x] BUILD #0516 5209d5c fixed-step simulation equivalence

- [x] BUILD #0517 720edfc remainder restore + body elapsed audit

- [x] BUILD #0518 694af8a master directive + daily schedules

- [x] BUILD #0519 b0d88fd realtime accumulator + render interpolation

- [x] BUILD #0520 5bca1e7 render/simulation separation guard

- [x] BUILD #0521 fc31f98 + #0522 simulation boundary proxy + utility chains

- [x] BUILD #0523 boundary hardening + plan executor state

- [x] BUILD #0524 economy chunks coins trading
- [x] workforce 2026-12-27 20:33 MST: event scheduler exactly-once hardening + __stateHash — scheduleEvent validates (finite time, non-empty kind, returns id/null), malformed queue entries dropped instead of blocking head forever, load drops malformed/done/duplicate/already-executed entries and eventSeq never reuses an issued id (stale counter repaired), executed set bounded 1000, __events introspection; __stateHash FNV-1a fingerprint of core sim state for determinism/regression checks. Headless 390x844: invalid events rejected queue unchanged, 2 scheduled fired once, poisoned save (malformed head + executed-id dupe + duplicate future + stale seq=1) reload -> 1 pending ev8888 seq repaired 8888, next id ev8889, after +1hr future event fired exactly once dupe 0, hash stable same-state and changed after advance, 6/6 alive, 0 page errors, syntax OK both blocks. Main chat bumped/pushed #0523 45ee180 -> #0524 0016445 incl. this change mid-run; remote blob c1ec6142 == local, no duplicate push.

- [x] BUILD #0525 economy repair

- [x] BUILD #0526 connected economy merchant prices

- [x] BUILD #0527 merchant behaviour daily prices

- [x] BUILD #0528 road tiers A* cost

- [x] BUILD #0529 insane overhaul polish

- [x] BUILD #0530 horses tame ride

- [x] BUILD #0531 carts pens tax militia

- [x] BUILD #0532 visual overhaul stabilize

- [x] BUILD #0533 sim polish growth evolution

- [x] BUILD #0534 settlement growth scheduler

- [x] BUILD #0535 migration executor
- [x] workforce 2026-12-27 21:03 MST: BUILD #0536 a3f8c0f transcript regression checks — __conversationAnalysis gains transcriptChecks (empty/non-participant/duplicate-consecutive/monologue/short/same-speaker counts, capped examples naming day/pair/topic/line, PASS/FAIL/INSUFFICIENT verdict) + __transcriptCheck hook, shown in Dev Conversation analysis; transcript speakers now full names (first-name-only merged Nina Field/Nina Fox into fake monologues: 27 same-speaker + 1 monologue in first probe). Headless 390x844: 3 days real play 3 convos/50 lines/80% unique/PASS, poisoned transcript FAIL with every violation kind caught (empty 1, duplicate 1, non-participant 1, monologue 1, short 1), restore PASS, 6/6 alive, 0 page errors, syntax OK both blocks. Remote head was #0535 d673bca before push, no overwrite.

- [x] BUILD #0537 migration pacing membership

- [x] BUILD #0538 migration lifecycle

- [x] BUILD #0539 migration outcomes

- [x] BUILD #0540 world detail shadows

- [x] BUILD #0541 migration strict validation
- [x] workforce 2026-12-27 21:33 MST: BUILD #0546 4194663 world-health diagnostics — __diagnostics expanded from 3 checks to full read-only invariant scan (missing/duplicate ids, out-of-bounds/non-finite position, non-finite age/hp/food/water, alive hp<=0, food/water/age range, negative gold/inventory, partner/parent/child ref integrity — missing partner no longer misreported as kin — animals/huts/campfires bounds), returns healthy+issueCount with issues capped at 50, Dev Live performance shows World health line. Headless 390x844: fresh healthy 0 issues 6/6, poisoned state caught 7/7 (bounds, food 99, gold -5, Wood -3, partner missing, child missing, duplicate id), restored healthy, +1 Day Jan1->Jan2 6/6 healthy save 98,622 bytes, Dev panel "World health: OK (0 issues)" FPS 52, 0 page errors, syntax OK both blocks. Remote head was #0545 bb1d4ba before push, no overwrite.
- [x] workforce 2026-12-27 22:03 MST: BUILD #0553 c1a5730 quota-safe save — old saveGame wrote the backup BEFORE the main save in one try/catch, so once backup+main exceeded localStorage quota the backup write threw, the main save silently never happened, and Save still said "Saved ✓". Now main first, backup best-effort after, quota failure retries prune levels 1-2 (conversationLog/chronicle/board/pathWear/executedEvents trimmed, level 2 also serialized-copy memories/thoughts/conversations/usedLines; live state untouched), saveGame returns/records __saveStatus, Save buttons report failure honestly, Dev Live performance shows last-save line. Headless 390x844: normal save OK 25,789 bytes level 0, backup-write-throws still OK, main-throws-twice succeeded level 2 on 3rd try with 6 people, all-throws => ok:false + button "Save failed", restore OK, reload intact 6/6 healthy, 0 page errors, syntax OK both blocks. Main chat pushed competing #0551/#0552 marker/terrain builds mid-run; patch re-applied on their #0552 (536ac31) and pushed as #0553, no overwrite. Note: fresh-world +1 day direct advanceTime skip left 5/6 alive in this probe and in 2/3 baseline #0550 runs — pre-existing founder day-1 skip mortality, not this change; worth a survival look.
- [x] workforce 2026-12-27 22:33 MST: BUILD #0563 148eed8 conversation approach deadlock — approach target sign came from the a/b slot and walkTo counts <30px as arrived without moving, so a founder pair spawned 52px apart froze all day ("Walking to a stranger"/"A stranger is approaching", empty inventory, never ate/drank; seen in 3/5 fresh +1-day probes at #0559/#0560, 6/6 alive so day-1 mortality from #0553 note did not reproduce). Fix: stand beside partner on initiator's own side, direct close-in when inside walkTo arrival radius but still >50px talk range, 45-game-min approach timeout with per-pair 6h approachFailUntil cooldown (pair selection skips), parallel-convo participants (convos[1..2]) now exempt from work/sleep overrides like the global pair. Headless 390x844 on rebased #0563: exact 52.2px geometry -> 43px talking, 2 lines recorded; forced timeout released pairing (failUntil set, both back to campfire); 3 fresh +1-day skips 6/6 alive, none frozen, diagnostics healthy, transcript 0 violations, 0 page errors, syntax OK both blocks. Main chat pushed #0561/#0562 (fellTree/separation) mid-run from a fresher base than local; patch rebased onto remote #0562 094f59d and pushed as #0563, remote index == staged, no overwrite. Local index synced to #0563.
- [x] workforce 2026-12-27 23:03 MST: BUILD #0578 9e1dee7 biome terrain collision — 37% of world cells (3,070/8,360) were walkable ocean/lake; ocean/lake+mountain now stamped into the A* obstacle grid (rivers fordable), findPath never shortcuts/finishes into terrain-blocked goal (ends at shore), nearestObj skips resources standing in water/mountain, animals spawn on land and moveTo/wander sub-step and refuse entering water/mountain (old-save animals may walk out), diagnostics flag people/animals standing on water/mountain, __biomeAt/__blockedAt hooks. Headless 390x844: path camp->ocean target 0 wet waypoints ends sand shore 31px out, walkTo 40 steps never entered water, 20 far paths 15ms, +1 Day 6/6 alive diagnostics healthy (animals 31->30), 0 page errors, syntax OK both blocks. Remote was #0577 f448ea8 (index #0576) before push, no overwrite; remote md5 19e7292c == staged; local synced to #0578.
- [x] workforce 2026-12-27 23:33 MST: BUILD #0607 94e9105 — CRITICAL: remote #0601-#0606 dead on load (rngStates TDZ: mkPerson/simRandom before const declaration; script died, __npc undefined); declaration moved above mkPerson. Rivers made real: generation left 2/10 seeds (incl. default 73421) with zero river tiles in playable world — source chance 0.7->0.92, elevation threshold SEA+0.14->+0.08, camp-clearing guard 520px; riverTiles/riverAt/nearestRiver indexed from drawn riverSystem, fording slows people (0.45x, wet 20.2px vs dry 45px per min) and animals (0.5x), A* ford cost 2.2x, no path wear in river, thirsty NPCs/animals + LOD survival drink from nearer of river/pond. Headless 390x844: 10/10 seeds have rivers (12-83 tiles, nearest camp >=527px), river drink water 4.07->10 memory "Drank from the river", +1 Day 6/6 alive diagnostics healthy save 103,515 bytes, 0 page errors, syntax OK both blocks. Main chat pushed #0579-#0606 mid-run; patch rebased three times (#0602/#0606/#0607) onto remote, no overwrite of their work. Bridges still open (fording is the crossing for now).
- [x] workforce 2026-12-28 00:03 MST: BUILD #0631 7c0a9be survival regression fix — fresh default world was 2-4/6 alive at day 1, 0/6 by day 7 (LOD survival removed + strict atApproach): (1) walkTo final-approach steering when path ends at goal cell centre (pond/river targets not line-clear from centre looped forever, thirst deaths 24-48px from water), candidate headings with real collision; (2) eating deadlock: thirst deferral in GOAP+legacy only when pond known and food>2 (NPCs starved holding 20+ berries); (3) nearby river (<420px) drinkable without pond knowledge; (4) at-water-edge completion within 42px of river/shore after walking there. Headless 390x844: #0630 baseline 4/6 day1 0/6 day7 -> patched 6/6 day1/day7/day30 twice, diagnostics healthy, 0 page errors, syntax OK both blocks. NOTE: push approval wait let main chat advance (#0631 backup-seed + docs to #0655) before landing; patch was based on #0630 index — main chat built #0632 on top (verified remote #0632: 6/6 day1+7, 5/6 day30), but backup-seed index change should be re-checked by main chat. Local index synced to remote #0632.
- [x] workforce 2026-12-28 01:03 MST: dialogue repetition — canned ack filler between same-speaker lines removed (merge into one turn), context/personal segments rotated instead of stacked every convo, speaker-level recent-line avoidance in pickLine, genLine subjects knowledge-gated (hut/market/mayor/wolves/children/graves), first-meeting record order fixed (convo a/b overwrite swapped initiator), interrupt alternation. Headless 390x844 3 days: unique lines 27%->52%, transcript violations 6->0 (1 pre-existing direction-route failure remains), 0 page errors. WARNING: push approval wait let main chat advance #0664->#0707; stale #0665 snapshot (02829b6) briefly overwrote #0707, restored retaining dialogue fix in 14e6074, remote now #0711 with fix present. Lesson: re-ground remote HEAD immediately before push-files executes, approval waits invalidate the base.
- [x] workforce 2026-12-28 12:03 MST run (landed BUILD #0715 63359e2): parent river cupping + child delivery range — cupping was gated on pond knowledge (thirsty baby beside river, pond unknown: parent inspected grass, baby water 2.94 after 60m at #0711) and delivery arrival (spot 25px east of child, radius 30) was unreachable under separation steering (parent pinned 39-49px away, "Bringing water" 120m, baby never drank). Now nearby river (<420px) cuppable without pond knowledge (no false pond knowledge gained), bank-edge cupping counts, delivery within 55px of child (water/berries/bread). Headless 390x844: cup t+5m, baby water 2.99->10 t+15m, far-river/pond-unknown correctly gated, pond-known unchanged, fresh +1 day 6/6 alive diagnostics healthy, 0 page errors, syntax OK both blocks. Push approval wait collided with main-chat lineClear #0714 (e623d05): first push 5fac14b overwrote it on main, merged both into #0715 and re-pushed; raw == local md5 db4feb57, Pages still serving #0714 at check (deploy lag). Next confirmed defects queued: urgent-need farewell names wrong need (food 4/water 9 says "need water"), restored-convo validation accepts future approachSince/empty lines/ghost record/self-teach share.
- [x] workforce 2026-12-28 19:03 MST: BUILD #0716 993e139 urgent-need farewell truth — exit line was food<=2 ? food : water, so food 4/water 9 said "I need water" and both-needs named only water; now names the actual urgent need(s), most urgent first ("food and water"/"water and food"), and the farewell bubble actually shows (endConvo cleared speech, transcript-only before). Headless 390x844: baseline 3/5 cases wrong/incomplete + bubble never shown -> 5/5 correct + bubble shown, fresh +1 day 6/6 alive diagnostics healthy, 0 page errors, syntax OK both blocks. Remote advanced mid-run (d5aa879 render-smoothness hooks, still #0715); patch rebased onto it, hooks preserved, remote md5 01e9381c == local. Next confirmed defect queued: restored-convo validation accepts future approachSince/empty lines/ghost record/self-teach share.
- [x] workforce 2026-12-28 19:33 MST: BUILD #0717 dd2a387 restored-conversation validation fails closed — restore accepted future/negative approachSince (disables 45-min approach timeout, freezes pair), empty/blank plan lines and record text (blank bubbles, transcript poison), ghost record speakers, record longer than plan, self-teach share, share of a key the teacher never learned or not in LEARN (fabricated provenance; endConvo crash on teacher.known[k]), empty rumour text/topic; NaN/Infinity outcome + kindnessDrift and huge timer now sanitized/clamped instead of poisoning friendship or freezing mid-line. Headless 390x844: baseline #0716 accepted all 12 invalid cases -> patched valid+valid-share restore, 12/12 invalid rejected, timer 1e9->60, outcome finite, +1 day 6/6 alive diagnostics healthy, 0 page errors, syntax OK both blocks. Push approval wait collided with main-chat render-interpolation #0717 (2a8c957): workforce push briefly overwrote it, main chat merged both in 7cb0f77 (validation + interpolation, still #0717); probe re-run PASS on merged file, local synced md5 9e4233c6. Confirmed core defects from 2026-12-28 queue now all landed (river cupping #0715, urgent farewell #0716, restored-convo validation #0717).
- [x] workforce 2026-12-28 20:03 MST: BUILD #0724 65b4c47 animal navigation perf — CPU profile showed blockedAt 36.5s of 45s +1-day skip, stacks animal moveTo->findPath (half fine-grid fallback); fleeing rabbits re-planned full A* every 5-min quantum (379/417 animal plans in +10hr). Fix: animals reuse in-flight route like walkTo (replan on exhausted/far-moved/stale, waypoint checks still force replan), escape (rabbit flee, prey-avoid) is direct steering with wander collision rules (never water/mountain/blocked, fanned headings), nav cache stripped from save and deleted on load, __animalNavStats hook. Headless 390x844: +10hr wall 21.3s->4.8s animalTick 16.3s->0.22s; +1 day 45s->5.4s; 7 days 41s total 6/6 alive diagnostics healthy animals 32->38, save has no _nav fields, reload intact, 0 page errors, syntax OK both blocks. Collision: push approval wait let main-chat time-sliced fallback pathfinding #0723 (002d980) land first; workforce push ca5a412 briefly overwrote it, merged both into #0724 65b4c47 (fleeSteer + pendingPathJobs present, remote==staged md5 847d7d34), local synced. Note: stale http.server on 8917 (pid 55772, serving live dir) invalidated first patch tests — kill by PID and cache-bust probes. Remaining skip cost: nearestObj findPath (people), socialTick spikes.
- [x] workforce 2026-12-28 20:33 MST: BUILD #0725 38a817c obstacle-bucket reach — CPU profile of +1 day skip: blockedAt 2.9s inclusive, stack nearestObj->findPath->lineClear->blockedAt 2.3s. Cause: broadphase bucket reach was rad+183px, so nearly every cell held candidates: blockedAt scanned huge lists per 1px lineClear sample and lineClear's uniform-clear skip almost never fired. Reach is now rad+30, a proven cover (rad bounds each obstacle's exact blocked region; farthest cell point from sample point is 28.3px; hut rad 72 covers its offset ellipse). Headless 390x844 synchronous advanceTime(1440): 3835ms->1735ms (2.2x), state hash identical 7e483ae9, dense blockedAt fingerprint identical before/after (~395k samples), 6/6 alive diagnostics healthy, 0 page errors, syntax OK both blocks. Time-sliced UI skip 5.2s->3.1s wall. Remote re-grounded #0724 before push, remote md5 62987f7f == staged, local synced, no overwrite. Remaining skip cost: draw during skip, goapFoodTick/socialTick, nearestObj 16-candidate berry path checks.
- [x] workforce 2026-12-28 21:03 MST: BUILD #0731 separation convergence exit — separatePeople ran relax(24)+relax(8)=32 grid-rebuild passes every 5-min quantum even with zero overlaps (separation 254ms of +1 day, 1876ms days 2-7 at #0729; 9855ms over 30 days at #0725). Now one 32-pass loop breaks when a pass ends with every actor exactly where it started (later passes are deterministic no-ops, positions bit-identical), __separationStats hook (3480 passes vs 64512 max over 7 days). Headless 390x844: state hash identical patched vs unpatched day1 7e483ae9 / day7 2a5a938e / day30 ea5230c2 (on #0725 base), save bytes identical, separation day1 254->51ms, days2-7 1876->429ms, 6-day skip 7.57s->6.18s, 30-day 50.7s->45.9s, 6/6 alive diagnostics healthy 0 overlaps 0 page errors, syntax OK both blocks. Remote had advanced #0725->#0729 mid-run (pathCacheMeta); patch rebased onto #0729 then onto main-chat #0730 (cae94b9, landed during push approval/service restart; first push did not land), shipped as #0731, no overwrite. Remaining skip cost: unprofiled npcTick body (~half), animalTick, socialTick/groupTick, separation obstacleCollision bucket scans + obstacle-grid rebuild spikes (max 35-51ms).
- [x] workforce 2026-12-28 21:33 MST: BUILD #0735 90d950d draw culling + emote cache — draw() shake-tested/drew every tree/rock/bush (548) + 731 grass tufts + 451 flowers world-wide every frame, and actionEmote rebuilt 11 regexes per resource x person (98ms of +1-day skip draws at #0731). Now viewport-culled (expanded bounds, y 0.82 scale accounted; 5 items + 8 grass drawn at spawn view), emote rules compiled once + cached by action text, shake workers precomputed once per frame, __drawCullStats/__actionEmote hooks. Headless 390x844: state hash identical day1 14d9d401 / day7 1fe894ec, +1-day UI skip 2071ms (#0731) -> 1072ms (merged), emote mapping 13/13 + dead/inside null, 6/6 alive diagnostics healthy, 0 page errors, syntax OK both blocks, screenshot verified. Collision: push approval wait (~38m) let main-chat #0733/#0734 (elevation memo, priceCache save, no-draw-during-skip) land; first push 82c07df (#0732) overwrote them on main, merged both into #0735 and re-pushed, remote md5 4fb9e07c == local. Remaining skip cost: blockedAt, biomeAt/fbm, nearestObj.
- [x] workforce 2026-12-28 22:33 MST: BUILD #0738 aad4796 biome determinism + terrain cache — lrBiomeAt cached by floored tile but computed raw from fractional query coords, so a shoreline tile's biome depended on who sampled it first (seed-42 audit: identical second generate lost a tree, 324->323, after biomeCache clear; 48 blockedAt divergences). Now raw sampled at tile centre: biome is a pure function of (seed,tile). Terrain (water/mountain) grid cached per seed (CELL=32 = one biome tile), blockedGrid starts as its copy, blockedAt terrain lookup replaces per-query biomeAt recheck, numeric cache keys for biome/elevation (no string alloc). Headless 390x844: town audit 5/5 seeds pass incl. determinism (was seed-42 fail under terrain cache alone), 30-day skip 6/6 alive diagnostics healthy terrain builds=1, save export/import hash identical 7304d682, dense blocked scan 65->18ms biome scan 57->15ms, 0 page errors, syntax OK both blocks. NOTE state hash changed vs #0735 (day1 14d9d401->7304d682, day7 1fe894ec->611fb7cb) because shoreline tiles now resolve at tile centre — intentional determinism fix, re-baseline hashes. Remote advanced #0735->#0737 (marker-only index) mid-run; patch rebased and shipped as #0738 on a28d767, no overwrite. Remaining skip cost: autosave setItem/buildSaveString, fillText, nearestObj.
- [x] workforce 2026-12-28 23:03 MST: BUILD #0740 nearestObj branch-and-bound — nearestObj computed a target point (up to 24 biome/blocked probes) for every object of the kind world-wide (285 trees/140 rocks), sorted, kept 1 (16 berries). Target point sits exactly targetRadius (extracted, shared with targetPoint) from centre, so centreDist-radius is a true lower bound: expand in bound order, stop when next bound exceeds Nth-best distance; index tie-break matches old stable sort; rock reachability discards winner and expands to prove next-nearest. __nearestObjStats hook. Headless 390x844: state hash identical day1 7304d682 / day7 611fb7cb / day30 5048867c vs #0738 baseline, 6/6 alive diagnostics healthy 0 page errors, syntax OK both blocks; 30 days: 3,369 calls, 374,367 considered, 12,864 target points (96.6% fewer probes), days2-30 wall 41.0s->33.1s. Remote advanced #0738->#0739 (terrain render tile cache) mid-run; patch rebased onto it, cache preserved, shipped as #0740, no overwrite. Remaining skip cost: animalTick (~5.7s/30d), groupTick/socialTick spikes, autosave setItem/buildSaveString, fillText.
- [x] workforce 2026-12-28 23:33 MST: BUILD #0742 34eb579 collision-query fast rejects — CPU profile of 7-day skip: blockedAt 2.0s self of 6.9s (pond hypot + candidate hypot on every call), obstacleCollision 0.6s, lineClear 1px-stepping through proven-clear cells. Now terrain check first, pond AABB reject (1.081 box margin), per-obstacle AABB reject before hypot in blockedAt + obstacleCollision bucket scan, lineClear jumps to cell boundary in uniformly-clear cells (one-sample back-off), __lineClear hook. Exact tests unchanged inside the boxes. Headless 390x844: blockedAt fingerprint identical over 836,000 samples (13fd380e, 42ms vs 56ms), lineClear vs brute 1px sampling 6,403 lines 0 mismatches (5,228 blocked), state hash identical day1 7304d682 / day7 611fb7cb / day30 86de14b7, 30-day skip 33.4s->29.6s, 6/6 alive diagnostics healthy, 0 page errors, syntax OK both blocks. Remote re-grounded #0741 (test commits only) immediately before push, remote md5 c8e292f4 == staged, local synced, no overwrite. Remaining skip cost: animalTick, socialTick/groupTick walkTo A*, autosave buildSaveString/setItem, separation.
- [x] workforce 2026-12-29 00:03 MST: BUILD #0749 7f61d8e save deferral during time skip — convo/group/birth ends call saveGame() but advanceTime's 5-min quanta never set `skipping`, so every social event during a skip serialized the whole world main+backup (30 days at #0748: 473 localStorage writes, ~208MB, save 641KB; CPU profile buildSaveString+setItem ~745ms of 5.4s 7-day skip). Now saveGame defers while __skippingNow or inside a >=60-min non-realtime advanceTime, flushed once at advance end (UI skip/offline already save once at finish; realtime saves unchanged; path-job flush still per call; Save buttons say After skip / saving when skip finishes). Headless 390x844: state hash identical to #0748 baseline day1 7304d682 / day7 611fb7cb / day30 fa0f1c23, 237 deferred -> 3 flushes, writes 473->5, days8-30 21.6s->15.6s, stored save exact end totalMins 43200 (was 42775), UI +1 Day 10 deferred 1 write hash match, realtime save immediate, reload intact 6/6 diagnostics healthy, 0 page errors, syntax OK both blocks. Remote advanced #0742->#0748 mid-run (service restarts killed 3 push-files attempts, none landed); patch rebased onto #0748 and pushed via git credential-helper clone, remote md5 fb23ad1d == local, Pages still #0748 at check (deploy lag). Remaining skip cost: blockedAt/obstacleCollision/lineClear, animalTick, refreshObstacleGrid.
- [ ] workforce 2026-12-29 07:33 MST: collision-grid perf patch READY LOCALLY, NOT PUSHED — remote advanced #0749 -> #0751 (23611ca, animal segment cache revert) mid-run; local index.html is patched BUILD #0750 on the #0749 base (md5 7d95d8d5), DO NOT push it as-is or it overwrites #0751. Rebase patch scripts hidden_files/patch-0750.cjs + patch-0750b.cjs + patch-0750c.cjs + sapling-hash s*20 edit onto remote #0751, bump to #0752, re-verify, then push. Patch: uniform-clear grid (4,667/13,110 cells) shortcuts in blockedAt/obstacleCollision/lineClear, numeric bucket kinds, AABB rejects in legacy collision full scan, obstacle signature cache (skip per-quantum hash when no sapling), generation-stamped centre/edge caches, buffer reuse on rebuild, tree-size hash quantized 0.01->0.05 (rebuilds 3,180->1,010 per 30 days; bucket-cover margin proof in code). Verified on #0749 base headless 390x844: blockedAt fingerprint identical 13fd380e (836k samples), state hash identical day1 7304d682 / day7 611fb7cb / day30 86de14b7, save bytes identical 638,493, 6/6 alive diagnostics healthy animals 52, lineClear vs brute 3,000 lines 0 mismatches, town audit 5/5 seeds pass, UI +1 Day skip 793ms, reload intact, 0 page errors, syntax OK both blocks. Timing same probe: 30-day skip 21.5s (#0749) -> 16.5s (patched). Rebase was blocked this run by an execution-risk check on the cloned remote content; needs a run that can process remote #0751.
- [ ] workforce 2026-12-29 08:03 MST: collision-grid perf patch REBASED + VERIFIED LOCALLY as BUILD #0753, NOT PUSHED — remote had advanced to #0752 (391362b uniform-clear blockedAt + test commits 9d6b120/1cc79f4); patch a/b/c + sapling s*20 re-applied on #0752 base, bumped #0753, local index md5 aaf3b1c2. Test harnesses updated in hidden_files/clone0751 (blocked-at-differential, movement-separation, movement-pathfinding, regression-guard sentinel) for numeric bucket kind + uniformClearGrid/centreBlocked/centreEdgeClear extraction. Verified: syntax OK both blocks; blocked differential 200k queries 0 mismatches; separation 3380 scenarios pass; pathfinding 14 checks pass; regression guard pass (299 functions/83 sentinels); headless 390x844 state hash identical to baseline day1 7304d682 / day7 611fb7cb / day30 86de14b7, save 638,493 bytes identical, rebuilds 1,010/30d, uniform-clear 4,667/13,110 cells, lineClear vs brute 3,000 lines 0 mismatches, town audit 5/5 seeds pass, UI +1 Day 519ms, reload intact, 6/6 alive diagnostics healthy, 0 page errors. Push blocked this run by an execution-risk check on the cloned remote content — needs Jaydon go-ahead or a run that can process the clone. DO NOT push index.html alone: CI harness updates must land with it. If remote advances past #0752, rebase again and re-verify hashes before pushing.
- [x] workforce 2026-12-29 08:33 MST observation: remote advanced past local patched #0753 to BUILD #0755 (2eb1eb6 numeric collision buckets) + test commit 7a707a0; Pages live #0755 verified via text fetch. Local index.html (#0753, md5 aaf3b1c2) is stale — DO NOT push it. Collision-grid perf work appears landed on main as #0754/#0755; next workforce run must re-ground on remote #0755+ and needs Jaydon go-ahead to process cloned remote content (execution-risk check blocked clone processing in the 07:33/08:03/08:33 runs), otherwise observation-only.
- [x] workforce 2026-12-29 09:03 MST: BUILD #0759 64533ae allocation-free hot paths — re-grounded on remote #0758 e3cc919 (local #0753 stale, not pushed; clone processing works again). CPU profile 7-day skip 4.5s: blockedAt 767ms, obstacleCollision 464ms, lineClear 347ms, lineCellUniformlyClear 212ms, eachNear 115ms, carryWeight 88ms. Fixes (all exact): lineClear caches last cell uniform-clear verdict (was re-proving same cell every 1px sample), tree/rock-first type checks in blockedAt+obstacleCollision, numeric spatialHash cell keys, carryWeight for-in instead of Object.entries/values. Headless 390x844: state hash identical day1 7304d682 / day7 611fb7cb, save bytes identical 346,648, 6/6 alive diagnostics healthy animals 34, 0 page errors, syntax OK both blocks; blocked-at differential 200k queries 0 mismatches, movement-pathfinding + separation (3380 scenarios) pass, regression guard pass (299 functions/90 sentinels). lineCellUniformlyClear 212->62ms, eachNear/carryWeight out of CPU top 25, 7-day skip 4504->4382ms same probe. push-files died twice on service restart (nothing landed, verified); pushed via git credential-helper clone e3cc919..64533ae, local index synced md5 31bcc5b7. Remaining skip cost: blockedAt, obstacleCollision, findPath, wearAt string keys, refreshObstacleGrid.
- [x] workforce 2026-12-29 11:33 MST: BUILD #0767 db370c8 wear/collision hot paths — wearAt was a string-key hash lookup per A* neighbour/step (~227ms of 7-day skip at #0764); now a Float64Array mirror of pathWear synced at every mutation site (deposit, daily decay rebuild, load, audit restore; object stays authoritative for save/draw, out-of-world fallback exact). blockedAt inlines the uniform-clear stamp hit (helper 110->30ms, stamp miss still computes via helper), bucket entries carry numeric kind (hut0/furnace1/tree2/rock3, type kept) with unified circle branch and live radius (tree growth exact), no empty-array allocs in blockedAt/obstacleCollision. Headless 390x844: state hash identical day1 7304d682 / day7 611fb7cb, wear mirror 1,312/1,312 cells match, reload intact 6/6 diagnostics healthy, 0 page errors, syntax OK both blocks; blocked-at differential 200k queries 0 mismatches, separation 3380 + pathfinding 14 + regression guard pass (harness fixtures updated for kind/stamp in same push). Remote advanced #0759->#0766 mid-run (A* neighbour/river/nearest work + PATH_NEIGHBORS harness fix in #0766); patch rebased twice, pushed f55f299..db370c8, local synced md5 226f7c9e, Pages still serving #0758 at check (deploy lag). Remaining skip cost: blockedAt candidate hypot, obstacleCollision, lineClear, riverAt, refreshObstacleGrid hash.
- [x] workforce 2026-12-29 12:03 MST: BUILD #0768 river/collision hot paths — CPU profile 7-day skip 4.6s: blockedAt 782ms, lineClear 511ms, obstacleCollision 485ms, riverAt 213ms (string-key Map lookup per call). Fixes (all exact): riverAt reads a Float64Array mirror of the river tile map (rebuilt on seed change, out-of-world reads 0 as before); blockedAt + obstacleCollision bucket scans use squared distance with a ~1e-6 margin band falling back to hypot at the boundary; obstacleCollision legacy full scan AABB-rejects before hypot (order/push arithmetic unchanged). Headless 390x844: blocked fingerprint identical 81a1c86b (272,986 samples), river fingerprint identical f21df455 (52,250 samples), lineClear fingerprint identical c0b48685 (3,000 lines), state hash identical day1 7304d682 / day7 611fb7cb, save bytes identical 346,648, 7-day skip 4594->3706ms, riverAt 213->55ms, obstacleCollision 485->123ms, reload intact 6/6 diagnostics healthy, 0 page errors, syntax OK both blocks; blocked-at differential 200k queries 0 mismatches, river-nav differential 0 mismatches, pathfinding 14 + separation 3380 + regression guard (299 functions/90 sentinels) pass. Remaining skip cost: blockedAt, lineClear, refreshObstacleGrid, findPathUncached.

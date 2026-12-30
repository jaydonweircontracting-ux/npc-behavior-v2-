# Conversation Log — dialogue improvement record

Every completed NPC conversation is recorded in-game in `conversationLog`
(cap 500, persisted in the save) with: day, game minutes, participants,
topic, outcome (friendship/trust/tension), weather, positions, needs
(food/water/hp/mood), relationship score, and every line with its speaker.

## How to get the file
Dev dashboard (bottom-right "Dev") → **Download conversation log** saves
`npc-conversation-log.json`. **Conversation analysis** shows topic counts,
most-repeated lines, speaker counts and average lines per conversation —
use repeated lines / dominant topics to decide what dialogue to expand next.

## Improvement loop
1. Play / skip time so conversations accumulate.
2. Download the log + run analysis.
3. Fix the most-repeated lines first; add context topics for states the log
   shows NPCs ignore (needs, weather, memories, plans, relationships).
4. Record the change + new analysis numbers here.

## History
- BUILD #0387: recorder + analysis + download added; context exchange added
  to buildPlan (needs/weather/memory/inventory Q&A with follow-up replies
  that reference the answer). Survival fixes from #0386 included
  (60-min abstract steps, HP recovery when fed/hydrated, LOD survival).


## BUILD #0796 — conversation intelligence overhaul

### Source audit findings
The prior `buildPlan` assembled several independent scripted blocks in one
encounter: greeting/origin questions, a modulo-selected topic, weather/needs
context, a personal-goal prompt, and a near-automatic group invitation. The
turns were technically alternating, but many replies were generic acknowledgments
or repeated the same social function with different names. The transcript recorder
could count exact repeated lines but did not measure whether exchanges actually
developed a subject.

### Runtime change
- Keep the legacy planner as the source of verified world effects: knowledge
  transfer, rumours, romance, relationship outcomes and available group actions.
- Replace its stacked dialogue with one short conversational thread per encounter.
- Choose one dominant reason to speak: first meeting, knowledge, warning,
  immediate need, weather, shared memory, recent experience, disagreement,
  or current plans.
- Replies refer to the preceding subject; follow-ups are optional rather than
  appended as a checklist.
- Group invitations are occasional and only execute when accepted.
- Factual route instructions remain tied to the speaker's known landmarks.
- Keep completed transcripts in the existing conversation recorder.

### Five-day audit
A deterministic five-day headless Chromium criterion was added to
`scripts/full-world-simulation-test.mjs` and the core audit workflow.
It captures every completed conversation, per-day topic counts, the full
transcripts, and transcript quality checks in the Actions artifact
`full-world-conversation-5d`. Results are pending the first workflow run;
do not treat the test as passed until its artifact reports completion.

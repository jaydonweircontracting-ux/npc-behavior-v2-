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

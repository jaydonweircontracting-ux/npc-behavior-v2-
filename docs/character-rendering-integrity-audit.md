# Character Rendering Integrity — Source Audit and Implementation Contract

Baseline: `9057710b663c5ed1d67de93c9f49ec5bf7b386ca` (2027-01-01)
Scope: presentation-only character rendering. This audit does not change simulation, inventory, movement authority, save data, or deterministic state.

## Confirmed source findings

All line numbers refer to the baseline `index.html`.

1. **The renderer has a display-position proxy, but animation is only a two-leg sway.** Around lines 3800–3810, actor display positions are interpolated and exposed through a proxy that blocks writes to authoritative `x/y`. Around lines 3860–3868, walking is inferred from per-frame rendered displacement and expressed as a sine offset on the legs. The torso and arms have no corresponding locomotion phase. This creates a disconnected gait: legs animate while the upper body remains essentially static.

2. **Held weapon visuals are inferred from inventory, not an explicit hand/equipment attachment state.** Around lines 3960–3972, the renderer draws a stone sword or axe whenever the corresponding inventory count is truthy. Both are drawn at fixed positive-X offsets from the body, independent of facing, current action, hand pose, or whether the item is actually in hand. This can show tools while idle, show multiple tools, and place them on the wrong side when the actor faces left.

3. **Action emotes are not a true held-item system.** Around lines 3220–3300, action text is mapped to generic emoji categories. Resource actions add a generic swinging line/tool shape from the actor's right side. It is driven by action-string regexes, not the actual item used or the actor's hand anchor. Thus the emote can suggest a tool action without proving that the actor is holding the matching tool.

4. **Speech timing has two competing clocks.** Around lines 4000–4008, bubble visibility is restarted when `p.speech` changes and shown for 6.5 seconds based on `performance.now()`. Elsewhere, conversation and social code sets `speechUntil` using `speechDeadline()` (around line 2318 and later conversation code). The renderer does not consult `speechUntil`; it uses a separate render-local timer. This means authored expiry and displayed expiry can diverge, especially when the same speech string is assigned again or during time skips.

5. **Bubble layout uses character-count wrapping, not measured width.** Around lines 3990–4000, words wrap when the accumulated string exceeds 26 characters, while the bubble width is later measured with canvas text metrics. Long words, emoji, and different font scales can therefore create uneven line widths and clipping/overflow. Collision placement also uses a finite 18-attempt upward/sideward search and may drop non-followed actors' bubbles when no slot is found.

6. **Character rendering is embedded directly inside the large world draw loop.** Around lines 3837–3990, look generation, pose drawing, inventory-derived weapon drawing, face expressions, name labels, and speech bubbles are all performed inline. This makes it difficult to test pose logic independently and encourages presentation concerns to be coupled to the world renderer.

## Non-negotiable architecture

- Simulation remains authoritative for position, action, inventory, equipment, and deterministic outcomes.
- Rendering is read-only. It must never mutate inventory, position, action, needs, relationships, or save data.
- Character pose is derived from a normalized snapshot of actual simulation state.
- Held-item rendering must use explicit equipped/held-slot semantics and hand anchors, not arbitrary inventory counts.
- Facing must determine the local-space hand/weapon transform. A left-facing character must not display the item on the world-right side by accident.
- Action animation may decorate an actual action but must never invent a tool, resource, or completed outcome.
- Rendering must be deterministic with respect to the same presentation snapshot and elapsed animation phase; it must not consume simulation RNG.

## Implementation sequence

### C1 — Pose snapshot and anchor contract
Define a pure, presentation-only pose resolver with normalized states: idle, walk, carry, gather, chop, mine, build, eat, drink, talk, sleep, hurt, dead. Resolve facing, movement phase, arm/hand anchors, and held-item slot from existing state. No writes to actor objects.

### C2 — Correct held-item semantics
Remove inventory-count-as-held-item drawing. Draw only explicitly equipped/held items or an item explicitly attached to an active action's hand. Add left/right-facing mirrored anchors. Do not infer a held axe/sword merely because it exists in inventory.

### C3 — Coherent full-body motion
Drive torso bob, arm swing, leg phase, and tool swing from one movement/action phase. Idle actors should not walk-cycle. Sleeping/dead actors should not show active tool gestures. Do not fake movement when authoritative position is stationary.

### C4 — Speech bubble geometry
Use measured text widths and a max pixel width, preserve whole words, handle long tokens safely, use a single authoritative expiry policy, and make overflow/collision fallback visible rather than silently losing important dialogue.

### C5 — Presentation-only regression tests
Cover at minimum:
- inventory contains axe but actor is idle: no axe in hand;
- actor chops with axe: axe attached to correct hand;
- actor faces left/right: attachment mirrors correctly;
- actor carries an item: held item follows hand through gait;
- idle actor: no walking cycle;
- sleeping/dead actor: no tool swing;
- changing action does not mutate simulation state;
- same pose snapshot yields same resolved anchors;
- long words, emoji, scaled text and multiple nearby bubbles remain inside viewport;
- speech expiry matches the single chosen clock.

## Acceptance gates

- No changes to survival, movement decisions, inventory, equipment, save schema, or deterministic simulation.
- Existing seed-73421 survival/determinism gates remain mandatory for any eventual integration.
- Visual tests must assert the actual drawn/selected pose and anchors, not merely that helper functions exist.
- Report separately: implemented, syntax-checked, unit-tested, browser-tested, integrated, deployed. Never conflate them.

## Current status

- Source audit: complete for the sections cited above.
- Code changes: none in this audit commit.
- Automated tests: NOT RUN.
- Browser visual tests: NOT RUN.
- Integration/deployment: NOT RUN.

# Phase 26 — NPC dialogue transcript capture and audit

## Current-build evidence (Build #1155)

The game exposes \`window.__conversationLog()\` and a developer-menu export named \`npc-conversation-log.json\`. Completed conversations currently retain \`day\`, \`mins\`, \`a\`, \`b\`, \`topic\`, \`firstMeeting\`, \`interrupted\`, and \`lines[{speaker,text}]\`. The log is capped at 500 conversations.

This supports immediate audits of recorded line order, repeated lines, and first-meeting records. It does **not** retain per-line listener, exact per-line time, pre-line name knowledge, an introduction/discovery transition, listener knowledge, or a per-bubble identifier. Missing evidence is reported as unverifiable, never as a pass.

## Run against an exported transcript

1. Open the served game and use developer diagnostics **Convo** export, or run \`JSON.stringify(window.__conversationLog())\` in the browser console.
2. Save as \`npc-conversation-log.json\`.
3. From repository root:

\`\`\`sh
node scripts/dialogue-audit.mjs --input npc-conversation-log.json --output dialogue-report.json
\`\`\`

Exit code: \`0\` means PASS or PARTIAL_UNVERIFIABLE, \`1\` means a detected violation, and \`2\` means no usable transcript.

## Headless capture

Install Playwright and Chromium in the test workspace:

\`\`\`sh
npm install --no-save playwright
npx playwright install chromium
node scripts/dialogue-audit.mjs --url https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/ --duration-ms 60000 --output dialogue-report.json
\`\`\`

The runner polls \`window.__npcDialogueTrace()\` when available, otherwise the existing \`window.__conversationLog()\`. It deduplicates snapshots. Polling the legacy completed-conversation log cannot see in-progress bubbles; the event hook below is required for reliable per-line capture. The runner does not advance simulation time or fabricate dialogue.

## Required future runtime hook — no index.html change in this commit

Add a read-only, bounded API named **\`window.__npcDialogueTrace()\`**. It returns a snapshot of an in-memory ring buffer (recommended maximum 20,000 line events). It must not mutate simulation state, consume RNG, alter scheduling, or enter save/fingerprint state.

Emit exactly one event for every spoken/rendered bubble from the common line-recording/speech path (not only at \`endConvo()\`), including autonomous, player-triggered, and group dialogue. Suggested event payload:

\`\`\`js
{
  schemaVersion: 1,
  eventId: "monotonic-session-sequence",
  conversationId: "monotonic-conversation-sequence",
  bubbleId: "monotonic-bubble-sequence",
  day: 12,
  mins: 17280,                 // absolute totalGameMins
  time: "08:00",               // in-game clock, when available
  topic: "finding food",
  speaker: "NPC full name",
  listener: "NPC full name",
  text: "Exact single-bubble text",
  firstMeeting: true,
  introductionEvent: true,     // only the line that actually introduces speaker
  usesSpeakerName: false,
  usesListenerName: false,
  speakerKnowsListenerBefore: false,
  listenerKnowsSpeakerBefore: false,
  discoveryState: {
    speakerKnownFacts: ["pond"],
    listenerKnownFacts: ["fire"],
    speakerDiscoveries: ["fire"],
    listenerDiscoveries: ["pond"]
  },
  knowledgeRequired: ["pond"], // facts this line asserts
  speakerKnownFacts: ["pond"], // speaker's facts immediately before this line
  knowledgeGatePassed: true,
  source: "autonomous|player|group|memory|other"
}
\`\`\`

Name gating uses two directional pre-line facts:
- \`listenerKnowsSpeakerBefore\`: did the listener know the speaker's name before this bubble?
- \`speakerKnowsListenerBefore\`: did the speaker know the listener's name before this bubble?

Set \`introductionEvent\` only when the current line actually reveals the name. Capture pre-line knowledge before updating either participant's relationship/name state. \`knowledgeRequired\` lists fact IDs asserted by the line; \`speakerKnownFacts\` lists facts held by the speaker before speaking. \`knowledgeGatePassed\` is the runtime's explicit assertion that all required facts were known. Do not include private thought content in public dialogue events.

The current log already records \`lines[]\` at conversation end. Add the hook to the common \`say(...)\` / bubble-recording path so each line is captured when emitted. The ring buffer should be outside serialized world state. An optional test-only \`window.__npcDialogueTraceClear()\` may clear the buffer between test runs.

## Audit rules

- **Introduction-first:** a conversation marked \`firstMeeting\` starts with an introduction event before familiar-name use.
- **Name unknown until introduced:** no name use when the listener did not know the speaker's name before the line, except the introduction itself.
- **Strict turn-taking:** adjacent two-person bubbles alternate speakers; speakers belong to the participant pair.
- **One line per bubble:** no embedded newline in a bubble event.
- **Knowledge-gating:** every asserted fact exists in the speaker's pre-line known-facts set; explicit runtime gate failure is a violation.
- **Unique-line percentage:** normalized unique non-empty lines divided by all normalized non-empty lines; case, punctuation and whitespace are ignored.
- **Repetition:** global and per-speaker repeated-line counts and examples.

\`PARTIAL_UNVERIFIABLE\` means no violations were found among checks that have evidence, but requested checks still lack metadata. It is not a complete dialogue pass.

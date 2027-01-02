#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const digest = (v) => /^[a-f0-9]{64}$/i.test(str(v));

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const artifacts = Array.isArray(data.artifacts) ? data.artifacts : [];
  const events = Array.isArray(data.events) ? data.events : [];
  if (!Array.isArray(data.artifacts)) issues.push({ code: "ARTIFACTS_ARRAY_MISSING", severity: "BLOCKER", path: "artifacts" });
  if (!Array.isArray(data.events)) issues.push({ code: "CUSTODY_EVENTS_ARRAY_MISSING", severity: "BLOCKER", path: "events" });

  const artifactIds = new Set();
  const eventIds = new Set();
  const artifactById = new Map();
  const eventsByArtifact = new Map();

  artifacts.forEach((artifact, index) => {
    const id = str(artifact && artifact.id);
    const sha256 = str(artifact && artifact.sha256).toLowerCase();
    if (!id) issues.push({ code: "ARTIFACT_ID_MISSING", severity: "BLOCKER", path: "artifacts[" + index + "].id" });
    else if (artifactIds.has(id)) issues.push({ code: "ARTIFACT_ID_DUPLICATE", severity: "BLOCKER", artifactId: id });
    artifactIds.add(id);
    if (!digest(sha256)) issues.push({ code: "ARTIFACT_DIGEST_INVALID", severity: "BLOCKER", artifactId: id });
    artifactById.set(id, { sha256 });
    eventsByArtifact.set(id, []);
  });

  events.forEach((event, index) => {
    const id = str(event && event.id);
    const artifactId = str(event && event.artifactId);
    if (!id) issues.push({ code: "CUSTODY_EVENT_ID_MISSING", severity: "BLOCKER", path: "events[" + index + "].id" });
    else if (eventIds.has(id)) issues.push({ code: "CUSTODY_EVENT_ID_DUPLICATE", severity: "BLOCKER", eventId: id });
    eventIds.add(id);
    if (!artifactIds.has(artifactId)) {
      issues.push({ code: "CUSTODY_EVENT_ARTIFACT_DANGLING", severity: "BLOCKER", eventId: id, artifactId });
      return;
    }
    if (!str(event && event.actor)) issues.push({ code: "CUSTODY_ACTOR_MISSING", severity: "BLOCKER", eventId: id });
    if (!str(event && event.action)) issues.push({ code: "CUSTODY_ACTION_MISSING", severity: "BLOCKER", eventId: id });
    if (date(event && event.occurredAt) === null) issues.push({ code: "CUSTODY_TIMESTAMP_INVALID", severity: "BLOCKER", eventId: id });
    if (!Number.isSafeInteger(event && event.sequence) || event.sequence < 1) issues.push({ code: "CUSTODY_SEQUENCE_INVALID", severity: "BLOCKER", eventId: id });
    const eventDigest = str(event && event.artifactSha256).toLowerCase();
    if (!digest(eventDigest) || eventDigest !== artifactById.get(artifactId).sha256) {
      issues.push({ code: "CUSTODY_ARTIFACT_DIGEST_MISMATCH", severity: "BLOCKER", eventId: id, artifactId });
    }
    eventsByArtifact.get(artifactId).push(event);
  });

  for (const [artifactId, chain] of eventsByArtifact) {
    if (chain.length === 0) {
      issues.push({ code: "ARTIFACT_CUSTODY_HISTORY_MISSING", severity: "BLOCKER", artifactId });
      continue;
    }
    chain.sort((a, b) => (Number.isSafeInteger(a && a.sequence) ? a.sequence : Number.MAX_SAFE_INTEGER) - (Number.isSafeInteger(b && b.sequence) ? b.sequence : Number.MAX_SAFE_INTEGER));
    let previous = null;
    let previousTime = null;
    chain.forEach((event, index) => {
      const expectedSequence = index + 1;
      if (event.sequence !== expectedSequence) issues.push({ code: "CUSTODY_SEQUENCE_GAP", severity: "BLOCKER", artifactId, eventId: str(event.id), expected: expectedSequence, actual: event.sequence });
      const previousEventId = str(event.previousEventId);
      if (index === 0 && previousEventId) issues.push({ code: "CUSTODY_GENESIS_LINK_INVALID", severity: "BLOCKER", artifactId, eventId: str(event.id) });
      if (index > 0 && previousEventId !== str(previous && previous.id)) {
        issues.push({ code: "CUSTODY_PREVIOUS_EVENT_LINK_INVALID", severity: "BLOCKER", artifactId, eventId: str(event.id), expectedPreviousEventId: str(previous && previous.id), actualPreviousEventId: previousEventId });
      }
      const occurredAt = date(event && event.occurredAt);
      if (occurredAt !== null && previousTime !== null && occurredAt < previousTime) {
        issues.push({ code: "CUSTODY_CHRONOLOGY_REVERSED", severity: "BLOCKER", artifactId, eventId: str(event.id) });
      }
      if (occurredAt !== null) previousTime = occurredAt;
      previous = event;
    });
  }

  const blockerCount = issues.filter((issue) => issue.severity === "BLOCKER").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_EVIDENCE_CUSTODY_CHAIN",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { artifactCount: artifacts.length, custodyEventCount: events.length, blockerCount },
    issues
  };
}

function selfTest() {
  const valid = evaluate({
    artifacts: [{ id: "A-1", sha256: "a".repeat(64) }],
    events: [
      { id: "EV-1", artifactId: "A-1", sequence: 1, previousEventId: null, actor: "collector", action: "created", occurredAt: "2026-12-01T10:00:00Z", artifactSha256: "a".repeat(64) },
      { id: "EV-2", artifactId: "A-1", sequence: 2, previousEventId: "EV-1", actor: "custodian", action: "received", occurredAt: "2026-12-01T11:00:00Z", artifactSha256: "a".repeat(64) }
    ]
  });
  if (valid.status !== "PASS") throw new Error("valid custody chain failed: " + JSON.stringify(valid.issues));
  const invalid = evaluate({
    artifacts: [{ id: "A-2", sha256: "b".repeat(64) }],
    events: [
      { id: "EV-3", artifactId: "A-2", sequence: 1, previousEventId: null, actor: "collector", action: "created", occurredAt: "2026-12-01T10:00:00Z", artifactSha256: "b".repeat(64) },
      { id: "EV-4", artifactId: "A-2", sequence: 3, previousEventId: "wrong", actor: "custodian", action: "received", occurredAt: "2026-12-01T09:00:00Z", artifactSha256: "c".repeat(64) }
    ]
  });
  const codes = new Set(invalid.issues.map((issue) => issue.code));
  for (const code of ["CUSTODY_SEQUENCE_GAP", "CUSTODY_PREVIOUS_EVENT_LINK_INVALID", "CUSTODY_CHRONOLOGY_REVERSED", "CUSTODY_ARTIFACT_DIGEST_MISMATCH"]) {
    if (!codes.has(code)) throw new Error("negative fixture missing " + code);
  }
  return { status: "PASS", validFixture: valid.status, brokenChainBlocked: invalid.status, negativeCases: 4 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase266-governance-evidence-custody-chain.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

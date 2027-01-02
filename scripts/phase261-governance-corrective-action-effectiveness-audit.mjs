#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const insideRoot = (p) => { const r = path.resolve(ROOT, p); return r === ROOT || r.startsWith(ROOT + path.sep); };
const str = (v) => typeof v === "string" ? v.trim() : "";

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const actions = Array.isArray(data.correctiveActions) ? data.correctiveActions : [];
  const evidence = Array.isArray(data.evidence) ? data.evidence : [];
  if (!Array.isArray(data.correctiveActions)) issues.push({ code: "CORRECTIVE_ACTIONS_ARRAY_MISSING", severity: "BLOCKER", path: "correctiveActions" });
  if (!Array.isArray(data.evidence)) issues.push({ code: "EVIDENCE_ARRAY_MISSING", severity: "BLOCKER", path: "evidence" });
  const ids = new Set();
  const evidenceIds = new Set();
  const evidenceByAction = new Map();

  actions.forEach((a, index) => {
    const id = str(a && a.id);
    if (!id) issues.push({ code: "ACTION_ID_MISSING", severity: "BLOCKER", path: "correctiveActions[" + index + "].id" });
    else if (ids.has(id)) issues.push({ code: "ACTION_ID_DUPLICATE", severity: "BLOCKER", path: "correctiveActions[" + index + "].id" });
    ids.add(id);
    if (!str(a && a.owner)) issues.push({ code: "ACTION_OWNER_MISSING", severity: "WARNING", actionId: id });
    if (!str(a && a.rootCause)) issues.push({ code: "ROOT_CAUSE_MISSING", severity: "WARNING", actionId: id });
    if (!str(a && a.dueAt)) issues.push({ code: "ACTION_DUE_DATE_MISSING", severity: "WARNING", actionId: id });
    const status = str(a && a.status).toLowerCase();
    if (status === "closed" || status === "complete" || status === "completed") {
      if (!str(a && a.closedAt)) issues.push({ code: "CLOSED_ACTION_TIMESTAMP_MISSING", severity: "BLOCKER", actionId: id });
      if (!str(a && a.effectivenessAssessment)) issues.push({ code: "CLOSED_ACTION_EFFECTIVENESS_MISSING", severity: "BLOCKER", actionId: id });
      if (!Array.isArray(a && a.evidenceIds) || a.evidenceIds.length === 0) issues.push({ code: "CLOSED_ACTION_EVIDENCE_MISSING", severity: "BLOCKER", actionId: id });
    }
    if (!["open", "in-progress", "blocked", "closed", "complete", "completed", "cancelled"].includes(status)) {
      issues.push({ code: "ACTION_STATUS_UNRECOGNIZED", severity: "WARNING", actionId: id });
    }
  });

  evidence.forEach((e, index) => {
    const id = str(e && e.id);
    const actionId = str(e && e.actionId);
    if (!id) issues.push({ code: "EVIDENCE_ID_MISSING", severity: "BLOCKER", path: "evidence[" + index + "].id" });
    else if (evidenceIds.has(id)) issues.push({ code: "EVIDENCE_ID_DUPLICATE", severity: "BLOCKER", path: "evidence[" + index + "].id" });
    evidenceIds.add(id);
    if (!ids.has(actionId)) issues.push({ code: "EVIDENCE_ACTION_REFERENCE_DANGLING", severity: "BLOCKER", evidenceId: id, actionId });
    if (!str(e && e.source)) issues.push({ code: "EVIDENCE_SOURCE_MISSING", severity: "WARNING", evidenceId: id });
    if (!str(e && e.digest)) issues.push({ code: "EVIDENCE_DIGEST_MISSING", severity: "WARNING", evidenceId: id });
    if (actionId) evidenceByAction.set(actionId, (evidenceByAction.get(actionId) || 0) + 1);
  });

  actions.forEach((a) => {
    const id = str(a && a.id);
    const refs = Array.isArray(a && a.evidenceIds) ? a.evidenceIds.map(str).filter(Boolean) : [];
    for (const ref of refs) if (!evidenceIds.has(ref)) issues.push({ code: "ACTION_EVIDENCE_REFERENCE_DANGLING", severity: "BLOCKER", actionId: id, evidenceId: ref });
    const status = str(a && a.status).toLowerCase();
    if (["closed", "complete", "completed"].includes(status) && (evidenceByAction.get(id) || 0) === 0) {
      issues.push({ code: "CLOSED_ACTION_HAS_NO_LINKED_EVIDENCE", severity: "BLOCKER", actionId: id });
    }
  });

  const blockers = issues.filter((x) => x.severity === "BLOCKER").length;
  const warnings = issues.filter((x) => x.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_CORRECTIVE_ACTION_CLOSURE_EFFECTIVENESS",
    status: blockers ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { correctiveActionCount: actions.length, evidenceCount: evidence.length, closedActionCount: actions.filter((a) => ["closed", "complete", "completed"].includes(str(a && a.status).toLowerCase())).length, missingCount: issues.length, blockerCount: blockers, warningCount: warnings },
    issues
  };
}

function selfTest() {
  const good = evaluate({ correctiveActions: [{ id: "CA-1", owner: "team", rootCause: "timeout", dueAt: "2026-02-01", status: "closed", closedAt: "2026-01-31", effectivenessAssessment: "verified", evidenceIds: ["EV-1"] }], evidence: [{ id: "EV-1", actionId: "CA-1", source: "audit-log", digest: "sha256:abc" }] });
  if (good.status !== "PASS") throw new Error("valid fixture failed");
  const bad = evaluate({ correctiveActions: [{ id: "CA-2", status: "closed" }], evidence: [] });
  if (bad.status !== "BLOCKED") throw new Error("negative fixture failed");
  return { status: "PASS", validFixture: good.status, negativeFixture: bad.status };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); return; }
  const ix = args.indexOf("--input");
  const ox = args.indexOf("--output");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase261-governance-corrective-action-effectiveness-audit.mjs --input <register.json> [--output <report.json>]");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (!insideRoot(inputPath)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  const output = JSON.stringify(report, null, 2) + "\n";
  if (ox >= 0 && args[ox + 1]) {
    const outputPath = path.resolve(ROOT, args[ox + 1]);
    if (!insideRoot(outputPath)) throw new Error("output path must remain inside repository root");
    fs.writeFileSync(outputPath, output, "utf8");
  } else process.stdout.write(output);
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const OUTCOMES = new Set(["approved", "rejected", "deferred"]);

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const decisions = Array.isArray(data.decisions) ? data.decisions : [];
  const escalations = Array.isArray(data.escalations) ? data.escalations : [];
  if (!Array.isArray(data.decisions)) issues.push({ code: "DECISIONS_ARRAY_MISSING", severity: "BLOCKER", path: "decisions" });
  if (!Array.isArray(data.escalations)) issues.push({ code: "ESCALATIONS_ARRAY_MISSING", severity: "BLOCKER", path: "escalations" });

  const decisionIds = new Set();
  const escalationIds = new Set();
  const decisionById = new Map();
  const escalationsByDecision = new Map();

  decisions.forEach((decision, index) => {
    const id = str(decision && decision.id);
    if (!id) issues.push({ code: "DECISION_ID_MISSING", severity: "BLOCKER", path: "decisions[" + index + "].id" });
    else if (decisionIds.has(id)) issues.push({ code: "DECISION_ID_DUPLICATE", severity: "BLOCKER", decisionId: id });
    decisionIds.add(id);
    decisionById.set(id, decision);
    escalationsByDecision.set(id, []);
    if (!str(decision && decision.subjectRef)) issues.push({ code: "DECISION_SUBJECT_MISSING", severity: "BLOCKER", decisionId: id });
    if (!OUTCOMES.has(str(decision && decision.outcome).toLowerCase())) issues.push({ code: "DECISION_OUTCOME_INVALID", severity: "BLOCKER", decisionId: id });
    if (!str(decision && decision.decisionMaker)) issues.push({ code: "DECISION_MAKER_MISSING", severity: "BLOCKER", decisionId: id });
    if (!str(decision && decision.rationale)) issues.push({ code: "DECISION_RATIONALE_MISSING", severity: "BLOCKER", decisionId: id });
    if (!str(decision && decision.policyRef)) issues.push({ code: "DECISION_POLICY_REFERENCE_MISSING", severity: "WARNING", decisionId: id });
    if (date(decision && decision.decidedAt) === null) issues.push({ code: "DECISION_TIMESTAMP_INVALID", severity: "BLOCKER", decisionId: id });
    if (typeof (decision && decision.escalationRequired) !== "boolean") issues.push({ code: "ESCALATION_REQUIREMENT_INVALID", severity: "BLOCKER", decisionId: id });
  });

  escalations.forEach((escalation, index) => {
    const id = str(escalation && escalation.id);
    const decisionId = str(escalation && escalation.decisionId);
    if (!id) issues.push({ code: "ESCALATION_ID_MISSING", severity: "BLOCKER", path: "escalations[" + index + "].id" });
    else if (escalationIds.has(id)) issues.push({ code: "ESCALATION_ID_DUPLICATE", severity: "BLOCKER", escalationId: id });
    escalationIds.add(id);
    const decision = decisionById.get(decisionId);
    if (!decision) {
      issues.push({ code: "ESCALATION_DECISION_DANGLING", severity: "BLOCKER", escalationId: id, decisionId });
      return;
    }
    escalationsByDecision.get(decisionId).push(escalation);
    const raisedBy = str(escalation && escalation.raisedBy);
    const escalatedTo = str(escalation && escalation.escalatedTo);
    if (!raisedBy) issues.push({ code: "ESCALATION_RAISER_MISSING", severity: "BLOCKER", escalationId: id });
    if (!escalatedTo) issues.push({ code: "ESCALATION_RECIPIENT_MISSING", severity: "BLOCKER", escalationId: id });
    if (escalatedTo && escalatedTo === str(decision.decisionMaker)) {
      issues.push({ code: "ESCALATION_NOT_INDEPENDENT", severity: "BLOCKER", escalationId: id, decisionId });
    }
    const raisedAt = date(escalation && escalation.raisedAt);
    const decidedAt = date(decision && decision.decidedAt);
    if (raisedAt === null) issues.push({ code: "ESCALATION_TIMESTAMP_INVALID", severity: "BLOCKER", escalationId: id });
    else if (decidedAt !== null && raisedAt > decidedAt) issues.push({ code: "ESCALATION_AFTER_DECISION", severity: "BLOCKER", escalationId: id, decisionId });
    const resolvedAt = date(escalation && escalation.resolvedAt);
    if (resolvedAt === null && str(decision.outcome).toLowerCase() !== "deferred") {
      issues.push({ code: "FINAL_DECISION_ESCALATION_UNRESOLVED", severity: "BLOCKER", escalationId: id, decisionId });
    }
    if (resolvedAt !== null && raisedAt !== null && resolvedAt < raisedAt) {
      issues.push({ code: "ESCALATION_RESOLUTION_CHRONOLOGY_INVALID", severity: "BLOCKER", escalationId: id });
    }
    if (resolvedAt !== null && decidedAt !== null && resolvedAt > decidedAt) {
      issues.push({ code: "ESCALATION_RESOLVED_AFTER_DECISION", severity: "BLOCKER", escalationId: id, decisionId });
    }
    if (resolvedAt !== null && !str(escalation && escalation.resolution)) {
      issues.push({ code: "ESCALATION_RESOLUTION_MISSING", severity: "BLOCKER", escalationId: id });
    }
  });

  for (const decision of decisions) {
    const id = str(decision && decision.id);
    const linked = escalationsByDecision.get(id) || [];
    if (decision.escalationRequired === true && linked.length !== 1) {
      issues.push({ code: "REQUIRED_ESCALATION_CARDINALITY_INVALID", severity: "BLOCKER", decisionId: id, escalationCount: linked.length });
    }
    if (decision.escalationRequired === false && linked.length > 0) {
      issues.push({ code: "UNREQUIRED_ESCALATION_PRESENT", severity: "WARNING", decisionId: id, escalationCount: linked.length });
    }
    if (linked.length > 1) issues.push({ code: "MULTIPLE_ESCALATIONS_FOR_DECISION", severity: "BLOCKER", decisionId: id });
  }

  const blockerCount = issues.filter((issue) => issue.severity === "BLOCKER").length;
  const warningCount = issues.filter((issue) => issue.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_DECISION_RATIONALE_ESCALATION_TRACEABILITY",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { decisionCount: decisions.length, escalationCount: escalations.length, blockerCount, warningCount },
    issues
  };
}

function selfTest() {
  const valid = evaluate({
    decisions: [{ id: "D-1", subjectRef: "CR-1", outcome: "approved", decisionMaker: "board", rationale: "risk accepted", policyRef: "POL-1", decidedAt: "2026-12-01T12:00:00Z", escalationRequired: true }],
    escalations: [{ id: "ES-1", decisionId: "D-1", raisedBy: "owner", escalatedTo: "review-committee", raisedAt: "2026-12-01T10:00:00Z", resolvedAt: "2026-12-01T11:00:00Z", resolution: "review completed" }]
  });
  if (valid.status !== "PASS") throw new Error("valid decision fixture failed: " + JSON.stringify(valid.issues));
  const invalid = evaluate({
    decisions: [{ id: "D-2", subjectRef: "CR-2", outcome: "approved", decisionMaker: "committee", rationale: "approved", policyRef: "POL-2", decidedAt: "2026-12-01T10:00:00Z", escalationRequired: true }],
    escalations: [{ id: "ES-2", decisionId: "D-2", raisedBy: "owner", escalatedTo: "committee", raisedAt: "2026-12-01T11:00:00Z", resolvedAt: null, resolution: "" }]
  });
  const codes = new Set(invalid.issues.map((issue) => issue.code));
  for (const code of ["ESCALATION_NOT_INDEPENDENT", "ESCALATION_AFTER_DECISION", "FINAL_DECISION_ESCALATION_UNRESOLVED"]) {
    if (!codes.has(code)) throw new Error("negative fixture missing " + code);
  }
  return { status: "PASS", validFixture: valid.status, invalidEscalationBlocked: invalid.status, negativeCases: 3 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase270-governance-decision-escalation-audit.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

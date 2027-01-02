#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const OUTCOMES = new Set(["upheld", "reversed", "remanded", "dismissed"]);

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const decisions = Array.isArray(data.decisions) ? data.decisions : [];
  const appeals = Array.isArray(data.appeals) ? data.appeals : [];
  if (!Array.isArray(data.decisions)) issues.push({ code: "DECISIONS_ARRAY_MISSING", severity: "BLOCKER", path: "decisions" });
  if (!Array.isArray(data.appeals)) issues.push({ code: "APPEALS_ARRAY_MISSING", severity: "BLOCKER", path: "appeals" });

  const decisionIds = new Set();
  const appealIds = new Set();
  const decisionById = new Map();
  const appealsByDecision = new Map();

  decisions.forEach((decision, index) => {
    const id = str(decision && decision.id);
    if (!id) issues.push({ code: "DECISION_ID_MISSING", severity: "BLOCKER", path: "decisions[" + index + "].id" });
    else if (decisionIds.has(id)) issues.push({ code: "DECISION_ID_DUPLICATE", severity: "BLOCKER", decisionId: id });
    decisionIds.add(id);
    decisionById.set(id, decision);
    appealsByDecision.set(id, []);
    if (!str(decision && decision.decisionMaker)) issues.push({ code: "ORIGINAL_DECISION_MAKER_MISSING", severity: "BLOCKER", decisionId: id });
    if (date(decision && decision.decidedAt) === null) issues.push({ code: "ORIGINAL_DECISION_DATE_INVALID", severity: "BLOCKER", decisionId: id });
  });

  appeals.forEach((appeal, index) => {
    const id = str(appeal && appeal.id);
    const decisionId = str(appeal && appeal.decisionId);
    if (!id) issues.push({ code: "APPEAL_ID_MISSING", severity: "BLOCKER", path: "appeals[" + index + "].id" });
    else if (appealIds.has(id)) issues.push({ code: "APPEAL_ID_DUPLICATE", severity: "BLOCKER", appealId: id });
    appealIds.add(id);
    const decision = decisionById.get(decisionId);
    if (!decision) {
      issues.push({ code: "APPEAL_DECISION_DANGLING", severity: "BLOCKER", appealId: id, decisionId });
      return;
    }
    appealsByDecision.get(decisionId).push(appeal);

    const appellant = str(appeal && appeal.appellant);
    const reviewer = str(appeal && appeal.reviewer);
    if (!appellant) issues.push({ code: "APPELLANT_MISSING", severity: "BLOCKER", appealId: id });
    if (!reviewer) issues.push({ code: "APPEAL_REVIEWER_MISSING", severity: "BLOCKER", appealId: id });
    if (reviewer && reviewer === str(decision.decisionMaker)) {
      issues.push({ code: "APPEAL_REVIEWER_NOT_INDEPENDENT", severity: "BLOCKER", appealId: id, decisionId });
    }
    if (!str(appeal && appeal.grounds)) issues.push({ code: "APPEAL_GROUNDS_MISSING", severity: "BLOCKER", appealId: id });
    if (!str(appeal && appeal.requestRef)) issues.push({ code: "APPEAL_REQUEST_REFERENCE_MISSING", severity: "BLOCKER", appealId: id });
    const evidenceRefs = Array.isArray(appeal && appeal.evidenceRefs) ? appeal.evidenceRefs : [];
    if (evidenceRefs.length === 0 || evidenceRefs.some((ref) => !str(ref))) {
      issues.push({ code: "APPEAL_EVIDENCE_REFERENCES_MISSING", severity: "WARNING", appealId: id });
    }
    const submittedAt = date(appeal && appeal.submittedAt);
    const reviewedAt = date(appeal && appeal.reviewedAt);
    const originalAt = date(decision && decision.decidedAt);
    if (submittedAt === null) issues.push({ code: "APPEAL_SUBMISSION_DATE_INVALID", severity: "BLOCKER", appealId: id });
    else if (originalAt !== null && submittedAt < originalAt) issues.push({ code: "APPEAL_PRECEDES_ORIGINAL_DECISION", severity: "BLOCKER", appealId: id });
    if (reviewedAt === null) issues.push({ code: "APPEAL_REVIEW_DATE_INVALID", severity: "BLOCKER", appealId: id });
    else if (submittedAt !== null && reviewedAt < submittedAt) issues.push({ code: "APPEAL_REVIEW_PRECEDES_SUBMISSION", severity: "BLOCKER", appealId: id });
    const outcome = str(appeal && appeal.outcome).toLowerCase();
    if (!OUTCOMES.has(outcome)) issues.push({ code: "APPEAL_OUTCOME_INVALID", severity: "BLOCKER", appealId: id });
    if (!str(appeal && appeal.reviewRationale)) issues.push({ code: "APPEAL_REVIEW_RATIONALE_MISSING", severity: "BLOCKER", appealId: id });
    if (outcome === "remanded" && !str(appeal && appeal.remandTarget)) {
      issues.push({ code: "REMAND_TARGET_MISSING", severity: "BLOCKER", appealId: id });
    }
    if (appeal && appeal.conflictDeclared !== true) {
      issues.push({ code: "APPEAL_CONFLICT_DECLARATION_MISSING", severity: "BLOCKER", appealId: id });
    }
  });

  for (const [decisionId, linked] of appealsByDecision) {
    if (linked.length > 1) issues.push({ code: "MULTIPLE_APPEALS_FOR_DECISION", severity: "WARNING", decisionId, appealCount: linked.length });
  }

  const blockerCount = issues.filter((issue) => issue.severity === "BLOCKER").length;
  const warningCount = issues.filter((issue) => issue.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_DECISION_APPEAL_REVIEW_EVIDENCE",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { decisionCount: decisions.length, appealCount: appeals.length, blockerCount, warningCount },
    issues
  };
}

function selfTest() {
  const valid = evaluate({
    decisions: [{ id: "D-1", decisionMaker: "original-panel", decidedAt: "2026-12-01T09:00:00Z" }],
    appeals: [{ id: "AP-1", decisionId: "D-1", appellant: "requester", reviewer: "independent-panel", grounds: "new evidence", requestRef: "REQ-1", evidenceRefs: ["EV-1"], submittedAt: "2026-12-02T09:00:00Z", reviewedAt: "2026-12-03T09:00:00Z", outcome: "upheld", reviewRationale: "original decision remains supported", conflictDeclared: true }]
  });
  if (valid.status !== "PASS") throw new Error("valid appeal fixture failed: " + JSON.stringify(valid.issues));
  const invalid = evaluate({
    decisions: [{ id: "D-2", decisionMaker: "panel", decidedAt: "2026-12-01T09:00:00Z" }],
    appeals: [{ id: "AP-2", decisionId: "D-2", appellant: "requester", reviewer: "panel", grounds: "", requestRef: "", evidenceRefs: [], submittedAt: "2026-11-30", reviewedAt: "2026-11-29", outcome: "unknown", reviewRationale: "", conflictDeclared: false }]
  });
  const codes = new Set(invalid.issues.map((issue) => issue.code));
  for (const code of ["APPEAL_REVIEWER_NOT_INDEPENDENT", "APPEAL_PRECEDES_ORIGINAL_DECISION", "APPEAL_REVIEW_PRECEDES_SUBMISSION", "APPEAL_OUTCOME_INVALID", "APPEAL_CONFLICT_DECLARATION_MISSING"]) {
    if (!codes.has(code)) throw new Error("negative fixture missing " + code);
  }
  return { status: "PASS", validFixture: valid.status, deficientAppealBlocked: invalid.status, negativeCases: 5 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase271-governance-decision-appeal-review.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

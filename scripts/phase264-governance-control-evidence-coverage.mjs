#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const controls = Array.isArray(data.controls) ? data.controls : [];
  const evidence = Array.isArray(data.evidence) ? data.evidence : [];
  const asOf = date(data.asOf);
  if (!Array.isArray(data.controls)) issues.push({ code: "CONTROLS_ARRAY_MISSING", severity: "BLOCKER", path: "controls" });
  if (!Array.isArray(data.evidence)) issues.push({ code: "EVIDENCE_ARRAY_MISSING", severity: "BLOCKER", path: "evidence" });
  if (asOf === null) issues.push({ code: "AS_OF_DATE_INVALID", severity: "BLOCKER", path: "asOf" });

  const controlIds = new Set();
  const evidenceIds = new Set();
  const evidenceByControl = new Map();

  controls.forEach((control, index) => {
    const id = str(control && control.id);
    if (!id) issues.push({ code: "CONTROL_ID_MISSING", severity: "BLOCKER", path: "controls[" + index + "].id" });
    else if (controlIds.has(id)) issues.push({ code: "CONTROL_ID_DUPLICATE", severity: "BLOCKER", controlId: id });
    controlIds.add(id);
    if (!str(control && control.owner)) issues.push({ code: "CONTROL_OWNER_MISSING", severity: "WARNING", controlId: id });
    if (!str(control && control.objective)) issues.push({ code: "CONTROL_OBJECTIVE_MISSING", severity: "WARNING", controlId: id });
    const due = date(control && control.reviewDueAt);
    if (due === null) issues.push({ code: "CONTROL_REVIEW_DATE_INVALID", severity: "WARNING", controlId: id });
    else if (asOf !== null && due < asOf) issues.push({ code: "CONTROL_REVIEW_OVERDUE", severity: "WARNING", controlId: id });
    evidenceByControl.set(id, 0);
  });

  evidence.forEach((item, index) => {
    const id = str(item && item.id);
    const controlId = str(item && item.controlId);
    if (!id) issues.push({ code: "EVIDENCE_ID_MISSING", severity: "BLOCKER", path: "evidence[" + index + "].id" });
    else if (evidenceIds.has(id)) issues.push({ code: "EVIDENCE_ID_DUPLICATE", severity: "BLOCKER", evidenceId: id });
    evidenceIds.add(id);
    if (!controlIds.has(controlId)) issues.push({ code: "EVIDENCE_CONTROL_REFERENCE_DANGLING", severity: "BLOCKER", evidenceId: id, controlId });
    else evidenceByControl.set(controlId, (evidenceByControl.get(controlId) || 0) + 1);
    if (!str(item && item.source)) issues.push({ code: "EVIDENCE_SOURCE_MISSING", severity: "WARNING", evidenceId: id });
    if (!str(item && item.artifactRef)) issues.push({ code: "EVIDENCE_ARTIFACT_REFERENCE_MISSING", severity: "BLOCKER", evidenceId: id });
    const digest = str(item && item.sha256).toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(digest)) issues.push({ code: "EVIDENCE_SHA256_INVALID", severity: "BLOCKER", evidenceId: id });
    const collected = date(item && item.collectedAt);
    const validUntil = date(item && item.validUntil);
    if (collected === null || validUntil === null || validUntil < collected) {
      issues.push({ code: "EVIDENCE_VALIDITY_WINDOW_INVALID", severity: "BLOCKER", evidenceId: id });
    } else if (asOf !== null && collected > asOf) {
      issues.push({ code: "EVIDENCE_COLLECTED_IN_FUTURE", severity: "BLOCKER", evidenceId: id });
    } else if (asOf !== null && validUntil < asOf) {
      issues.push({ code: "EVIDENCE_EXPIRED", severity: "BLOCKER", evidenceId: id });
    }
  });

  for (const control of controls) {
    const id = str(control && control.id);
    if (controlIds.has(id) && (evidenceByControl.get(id) || 0) === 0) {
      issues.push({ code: "CONTROL_EVIDENCE_MISSING", severity: "BLOCKER", controlId: id });
    }
  }

  const blockers = issues.filter((issue) => issue.severity === "BLOCKER").length;
  const warnings = issues.filter((issue) => issue.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_CONTROL_EVIDENCE_COVERAGE_FRESHNESS",
    status: blockers ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: {
      controlCount: controls.length,
      evidenceCount: evidence.length,
      coveredControlCount: [...evidenceByControl.values()].filter((count) => count > 0).length,
      missingCount: issues.length,
      blockerCount: blockers,
      warningCount: warnings
    },
    issues
  };
}

function selfTest() {
  const good = evaluate({
    asOf: "2027-01-01T00:00:00Z",
    controls: [{ id: "C-1", owner: "ops", objective: "Protect access", reviewDueAt: "2027-02-01" }],
    evidence: [{ id: "E-1", controlId: "C-1", source: "access-review", artifactRef: "evidence/access-review.json", sha256: "a".repeat(64), collectedAt: "2026-12-01", validUntil: "2027-02-01" }]
  });
  if (good.status !== "PASS") throw new Error("valid fixture failed: " + JSON.stringify(good.issues));
  const bad = evaluate({
    asOf: "2027-01-01T00:00:00Z",
    controls: [{ id: "C-2", owner: "ops", objective: "Protect records", reviewDueAt: "2027-02-01" }],
    evidence: [{ id: "E-2", controlId: "missing", source: "audit", artifactRef: "evidence/missing.json", sha256: "bad", collectedAt: "2026-01-01", validUntil: "2026-02-01" }]
  });
  if (bad.status !== "BLOCKED") throw new Error("negative fixture failed");
  const duplicate = evaluate({
    asOf: "2027-01-01",
    controls: [{ id: "C-3", owner: "ops", objective: "x", reviewDueAt: "2027-02-01" }, { id: "C-3", owner: "ops", objective: "y", reviewDueAt: "2027-02-01" }],
    evidence: []
  });
  if (!duplicate.issues.some((issue) => issue.code === "CONTROL_ID_DUPLICATE")) throw new Error("duplicate fixture failed");
  return { status: "PASS", validFixture: good.status, negativeFixture: bad.status, duplicateFixture: "BLOCKED" };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase264-governance-control-evidence-coverage.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

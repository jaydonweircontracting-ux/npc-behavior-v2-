#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const within = (p) => { const r = path.resolve(ROOT, p); return r === ROOT || r.startsWith(ROOT + path.sep); };

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const findings = Array.isArray(data.findings) ? data.findings : [];
  const acceptances = Array.isArray(data.riskAcceptances) ? data.riskAcceptances : [];
  const exceptions = Array.isArray(data.exceptions) ? data.exceptions : [];
  for (const [key, value] of [["findings", data.findings], ["riskAcceptances", data.riskAcceptances], ["exceptions", data.exceptions]]) {
    if (!Array.isArray(value)) issues.push({ code: "REGISTER_ARRAY_MISSING", severity: "BLOCKER", path: key });
  }
  const findingIds = new Set();
  const acceptanceIds = new Set();
  const exceptionIds = new Set();
  const severityRank = { low: 1, moderate: 2, medium: 2, high: 3, critical: 4 };
  const assessed = new Map();

  findings.forEach((f, i) => {
    const id = str(f && f.id);
    const severity = str(f && f.severity).toLowerCase();
    const rationale = str(f && f.severityRationale);
    if (!id) issues.push({ code: "FINDING_ID_MISSING", severity: "BLOCKER", path: "findings[" + i + "].id" });
    else if (findingIds.has(id)) issues.push({ code: "FINDING_ID_DUPLICATE", severity: "BLOCKER", findingId: id });
    findingIds.add(id);
    if (!(severity in severityRank)) issues.push({ code: "FINDING_SEVERITY_INVALID", severity: "BLOCKER", findingId: id });
    if (!rationale) issues.push({ code: "FINDING_SEVERITY_RATIONALE_MISSING", severity: "WARNING", findingId: id });
    const impact = str(f && f.impact).toLowerCase();
    const likelihood = str(f && f.likelihood).toLowerCase();
    const expected = Math.max(severityRank[impact] || 0, severityRank[likelihood] || 0);
    if (expected && severityRank[severity] < expected) issues.push({ code: "FINDING_SEVERITY_UNDERCALIBRATED", severity: "WARNING", findingId: id, declared: severity, minimumSuggested: Object.keys(severityRank).find((k) => severityRank[k] === expected) });
    assessed.set(id, { severity, residualRisk: str(f && f.residualRisk), owner: str(f && f.owner) });
    if (!str(f && f.owner)) issues.push({ code: "FINDING_OWNER_MISSING", severity: "WARNING", findingId: id });
  });

  acceptances.forEach((a, i) => {
    const id = str(a && a.id);
    const findingId = str(a && a.findingId);
    if (!id) issues.push({ code: "ACCEPTANCE_ID_MISSING", severity: "BLOCKER", path: "riskAcceptances[" + i + "].id" });
    else if (acceptanceIds.has(id)) issues.push({ code: "ACCEPTANCE_ID_DUPLICATE", severity: "BLOCKER", acceptanceId: id });
    acceptanceIds.add(id);
    if (!findingIds.has(findingId)) issues.push({ code: "ACCEPTANCE_FINDING_REFERENCE_DANGLING", severity: "BLOCKER", acceptanceId: id, findingId });
    if (!str(a && a.acceptedBy)) issues.push({ code: "ACCEPTANCE_AUTHORITY_MISSING", severity: "BLOCKER", acceptanceId: id });
    if (str(a && a.requestedBy) && str(a && a.requestedBy) === str(a && a.acceptedBy)) issues.push({ code: "ACCEPTANCE_DUTIES_NOT_SEPARATED", severity: "BLOCKER", acceptanceId: id });
    if (!str(a && a.rationale)) issues.push({ code: "ACCEPTANCE_RATIONALE_MISSING", severity: "WARNING", acceptanceId: id });
    if (!str(a && a.residualRiskOwner)) issues.push({ code: "RESIDUAL_RISK_OWNER_MISSING", severity: "BLOCKER", acceptanceId: id });
    const review = date(a && a.reviewAt);
    if (review === null) issues.push({ code: "RISK_REVIEW_DATE_INVALID", severity: "BLOCKER", acceptanceId: id });
    else if (review < Date.now()) issues.push({ code: "RISK_ACCEPTANCE_REVIEW_OVERDUE", severity: "WARNING", acceptanceId: id });
    if (!Array.isArray(a && a.compensatingControls) || a.compensatingControls.length === 0) issues.push({ code: "COMPENSATING_CONTROLS_MISSING", severity: "BLOCKER", acceptanceId: id });
  });

  exceptions.forEach((e, i) => {
    const id = str(e && e.id);
    if (!id) issues.push({ code: "EXCEPTION_ID_MISSING", severity: "BLOCKER", path: "exceptions[" + i + "].id" });
    else if (exceptionIds.has(id)) issues.push({ code: "EXCEPTION_ID_DUPLICATE", severity: "BLOCKER", exceptionId: id });
    exceptionIds.add(id);
    const findingId = str(e && e.findingId);
    if (!findingIds.has(findingId)) issues.push({ code: "EXCEPTION_FINDING_REFERENCE_DANGLING", severity: "BLOCKER", exceptionId: id, findingId });
    const expiry = date(e && e.expiresAt);
    if (expiry === null) issues.push({ code: "EXCEPTION_EXPIRY_INVALID", severity: "BLOCKER", exceptionId: id });
    else if (expiry < Date.now() && str(e && e.status).toLowerCase() !== "closed") issues.push({ code: "EXCEPTION_EXPIRED_OPEN", severity: "BLOCKER", exceptionId: id });
    if (!str(e && e.owner)) issues.push({ code: "EXCEPTION_OWNER_MISSING", severity: "WARNING", exceptionId: id });
    if (!str(e && e.compensatingControl)) issues.push({ code: "EXCEPTION_COMPENSATING_CONTROL_MISSING", severity: "BLOCKER", exceptionId: id });
  });

  const blockers = issues.filter((x) => x.severity === "BLOCKER").length;
  const warnings = issues.filter((x) => x.severity === "WARNING").length;
  return {
    schemaVersion: 1, audit: "GOVERNANCE_FINDING_SEVERITY_RISK_ACCEPTANCE_EXCEPTION",
    status: blockers ? "BLOCKED" : "PASS", readOnly: true, mutated: false,
    summary: { findingCount: findings.length, riskAcceptanceCount: acceptances.length, exceptionCount: exceptions.length, missingCount: issues.length, blockerCount: blockers, warningCount: warnings },
    issues
  };
}

function selfTest() {
  const good = evaluate({ findings: [{ id: "F-1", severity: "low", severityRationale: "limited", owner: "ops" }], riskAcceptances: [{ id: "RA-1", findingId: "F-1", requestedBy: "owner", acceptedBy: "reviewer", rationale: "temporary", residualRiskOwner: "ops", reviewAt: "2099-01-01", compensatingControls: ["monitor"] }], exceptions: [{ id: "EX-1", findingId: "F-1", expiresAt: "2099-01-01", status: "open", owner: "ops", compensatingControl: "monitor" }] });
  if (good.status !== "PASS") throw new Error("valid fixture failed: " + JSON.stringify(good.issues));
  const bad = evaluate({ findings: [], riskAcceptances: [{ id: "RA", findingId: "missing", requestedBy: "x", acceptedBy: "x" }], exceptions: [{ id: "EX", findingId: "missing", expiresAt: "2000-01-01", status: "open" }] });
  if (bad.status !== "BLOCKED") throw new Error("negative fixture failed");
  return { status: "PASS", validFixture: good.status, negativeFixture: bad.status };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); return; }
  const ix = args.indexOf("--input"), ox = args.indexOf("--output");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase262-governance-finding-risk-exception-audit.mjs --input <register.json> [--output <report.json>]");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (!within(inputPath)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  const out = JSON.stringify(report, null, 2) + "\n";
  if (ox >= 0 && args[ox + 1]) { const outputPath = path.resolve(ROOT, args[ox + 1]); if (!within(outputPath)) throw new Error("output path must remain inside repository root"); fs.writeFileSync(outputPath, out, "utf8"); }
  else process.stdout.write(out);
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

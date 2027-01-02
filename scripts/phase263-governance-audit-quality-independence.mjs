#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const within = (p) => { const r = path.resolve(ROOT, p); return r === ROOT || r.startsWith(ROOT + path.sep); };
const parseDate = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const audits = Array.isArray(data.audits) ? data.audits : [];
  const reviews = Array.isArray(data.independenceReviews) ? data.independenceReviews : [];
  if (!Array.isArray(data.audits)) issues.push({ code: "AUDITS_ARRAY_MISSING", severity: "BLOCKER", path: "audits" });
  if (!Array.isArray(data.independenceReviews)) issues.push({ code: "INDEPENDENCE_REVIEWS_ARRAY_MISSING", severity: "BLOCKER", path: "independenceReviews" });
  const auditIds = new Set();
  const reviewIds = new Set();
  const auditById = new Map();

  audits.forEach((a, i) => {
    const id = str(a && a.id);
    if (!id) issues.push({ code: "AUDIT_ID_MISSING", severity: "BLOCKER", path: "audits[" + i + "].id" });
    else if (auditIds.has(id)) issues.push({ code: "AUDIT_ID_DUPLICATE", severity: "BLOCKER", auditId: id });
    auditIds.add(id);
    const start = parseDate(a && a.startedAt), end = parseDate(a && a.completedAt);
    if (start === null || end === null || end < start) issues.push({ code: "AUDIT_CHRONOLOGY_INVALID", severity: "BLOCKER", auditId: id });
    const lead = str(a && a.leadAuditor), owner = str(a && a.controlOwner);
    if (!lead) issues.push({ code: "LEAD_AUDITOR_MISSING", severity: "WARNING", auditId: id });
    if (lead && owner && lead === owner) issues.push({ code: "AUDITOR_CONTROL_OWNER_CONFLICT", severity: "BLOCKER", auditId: id });
    if (!str(a && a.scope)) issues.push({ code: "AUDIT_SCOPE_MISSING", severity: "WARNING", auditId: id });
    if (!str(a && a.methodologyVersion)) issues.push({ code: "METHODOLOGY_VERSION_MISSING", severity: "WARNING", auditId: id });
    if (!Array.isArray(a && a.findingIds)) issues.push({ code: "AUDIT_FINDING_LIST_MISSING", severity: "WARNING", auditId: id });
    auditById.set(id, { lead, owner, status: str(a && a.status).toLowerCase() });
  });

  reviews.forEach((r, i) => {
    const id = str(r && r.id);
    const auditId = str(r && r.auditId);
    if (!id) issues.push({ code: "REVIEW_ID_MISSING", severity: "BLOCKER", path: "independenceReviews[" + i + "].id" });
    else if (reviewIds.has(id)) issues.push({ code: "REVIEW_ID_DUPLICATE", severity: "BLOCKER", reviewId: id });
    reviewIds.add(id);
    if (!auditIds.has(auditId)) issues.push({ code: "REVIEW_AUDIT_REFERENCE_DANGLING", severity: "BLOCKER", reviewId: id, auditId });
    const reviewer = str(r && r.reviewer);
    const auditor = auditById.get(auditId);
    if (!reviewer) issues.push({ code: "INDEPENDENCE_REVIEWER_MISSING", severity: "BLOCKER", reviewId: id });
    if (auditor && reviewer && (reviewer === auditor.lead || reviewer === auditor.owner)) issues.push({ code: "INDEPENDENCE_REVIEW_NOT_INDEPENDENT", severity: "BLOCKER", reviewId: id, auditId });
    if (r && r.independent !== true) issues.push({ code: "INDEPENDENCE_NOT_CONFIRMED", severity: "BLOCKER", reviewId: id });
    if (!str(r && r.conclusion)) issues.push({ code: "INDEPENDENCE_CONCLUSION_MISSING", severity: "WARNING", reviewId: id });
    if (parseDate(r && r.reviewedAt) === null) issues.push({ code: "INDEPENDENCE_REVIEW_DATE_INVALID", severity: "BLOCKER", reviewId: id });
  });

  for (const a of audits) {
    const id = str(a && a.id);
    if (!reviews.some((r) => str(r && r.auditId) === id)) issues.push({ code: "AUDIT_INDEPENDENCE_REVIEW_MISSING", severity: "WARNING", auditId: id });
  }
  const blockers = issues.filter((x) => x.severity === "BLOCKER").length;
  const warnings = issues.filter((x) => x.severity === "WARNING").length;
  return {
    schemaVersion: 1, audit: "GOVERNANCE_AUDIT_QUALITY_AND_INDEPENDENCE",
    status: blockers ? "BLOCKED" : "PASS", readOnly: true, mutated: false,
    summary: { auditCount: audits.length, independenceReviewCount: reviews.length, missingCount: issues.length, blockerCount: blockers, warningCount: warnings },
    issues
  };
}

function selfTest() {
  const valid = evaluate({ audits: [{ id: "A-1", startedAt: "2026-01-01", completedAt: "2026-01-02", leadAuditor: "auditor", controlOwner: "owner", scope: "access", methodologyVersion: "1.0", findingIds: [], status: "complete" }], independenceReviews: [{ id: "IR-1", auditId: "A-1", reviewer: "independent", independent: true, conclusion: "no conflict", reviewedAt: "2026-01-03" }] });
  if (valid.status !== "PASS") throw new Error("valid fixture failed");
  const invalid = evaluate({ audits: [{ id: "A-2", startedAt: "bad", completedAt: "bad", leadAuditor: "same", controlOwner: "same" }], independenceReviews: [{ id: "IR-2", auditId: "A-2", reviewer: "same", independent: false }] });
  if (invalid.status !== "BLOCKED") throw new Error("negative fixture failed");
  return { status: "PASS", validFixture: valid.status, negativeFixture: invalid.status };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); return; }
  const ix = args.indexOf("--input"), ox = args.indexOf("--output");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase263-governance-audit-quality-independence.mjs --input <register.json> [--output <report.json>]");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (!within(inputPath)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  const output = JSON.stringify(report, null, 2) + "\n";
  if (ox >= 0 && args[ox + 1]) { const outputPath = path.resolve(ROOT, args[ox + 1]); if (!within(outputPath)) throw new Error("output path must remain inside repository root"); fs.writeFileSync(outputPath, output, "utf8"); }
  else process.stdout.write(output);
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

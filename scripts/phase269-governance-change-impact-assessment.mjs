#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const LEVELS = new Set(["low", "moderate", "medium", "high", "critical"]);

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const requests = Array.isArray(data.changeRequests) ? data.changeRequests : [];
  const assessments = Array.isArray(data.impactAssessments) ? data.impactAssessments : [];
  if (!Array.isArray(data.changeRequests)) issues.push({ code: "CHANGE_REQUESTS_ARRAY_MISSING", severity: "BLOCKER", path: "changeRequests" });
  if (!Array.isArray(data.impactAssessments)) issues.push({ code: "IMPACT_ASSESSMENTS_ARRAY_MISSING", severity: "BLOCKER", path: "impactAssessments" });

  const requestIds = new Set();
  const assessmentIds = new Set();
  const requestById = new Map();
  const assessmentsByRequest = new Map();

  requests.forEach((request, index) => {
    const id = str(request && request.id);
    if (!id) issues.push({ code: "CHANGE_REQUEST_ID_MISSING", severity: "BLOCKER", path: "changeRequests[" + index + "].id" });
    else if (requestIds.has(id)) issues.push({ code: "CHANGE_REQUEST_ID_DUPLICATE", severity: "BLOCKER", changeRequestId: id });
    requestIds.add(id);
    requestById.set(id, request);
    assessmentsByRequest.set(id, []);
  });

  assessments.forEach((assessment, index) => {
    const id = str(assessment && assessment.id);
    const requestId = str(assessment && assessment.changeRequestId);
    if (!id) issues.push({ code: "IMPACT_ASSESSMENT_ID_MISSING", severity: "BLOCKER", path: "impactAssessments[" + index + "].id" });
    else if (assessmentIds.has(id)) issues.push({ code: "IMPACT_ASSESSMENT_ID_DUPLICATE", severity: "BLOCKER", assessmentId: id });
    assessmentIds.add(id);
    const request = requestById.get(requestId);
    if (!request) {
      issues.push({ code: "IMPACT_ASSESSMENT_REQUEST_DANGLING", severity: "BLOCKER", assessmentId: id, changeRequestId: requestId });
      return;
    }
    assessmentsByRequest.get(requestId).push(assessment);
    const assessor = str(assessment && assessment.assessor);
    if (!assessor) issues.push({ code: "IMPACT_ASSESSOR_MISSING", severity: "BLOCKER", assessmentId: id });
    if (assessor && [str(request.requestedBy), str(request.approvedBy)].includes(assessor)) {
      issues.push({ code: "IMPACT_ASSESSOR_NOT_INDEPENDENT", severity: "BLOCKER", assessmentId: id, changeRequestId: requestId });
    }
    const completedAt = date(assessment && assessment.completedAt);
    if (completedAt === null) issues.push({ code: "IMPACT_ASSESSMENT_DATE_INVALID", severity: "BLOCKER", assessmentId: id });
    const approvedAt = date(request && request.approvedAt);
    if (str(request && request.status).toLowerCase() === "approved" && completedAt !== null && approvedAt !== null && completedAt > approvedAt) {
      issues.push({ code: "IMPACT_ASSESSMENT_AFTER_APPROVAL", severity: "BLOCKER", assessmentId: id, changeRequestId: requestId });
    }
    const components = Array.isArray(assessment && assessment.affectedComponents) ? assessment.affectedComponents : [];
    if (components.length === 0 || components.some((value) => !str(value))) issues.push({ code: "AFFECTED_COMPONENTS_MISSING", severity: "BLOCKER", assessmentId: id });
    if (new Set(components.map(str)).size !== components.length) issues.push({ code: "AFFECTED_COMPONENT_DUPLICATE", severity: "WARNING", assessmentId: id });
    for (const field of ["operationalRisk", "securityRisk", "dataRisk"]) {
      if (!LEVELS.has(str(assessment && assessment[field]).toLowerCase())) {
        issues.push({ code: "IMPACT_RISK_LEVEL_INVALID", severity: "BLOCKER", assessmentId: id, field });
      }
    }
    if (!Array.isArray(assessment && assessment.dependencies)) issues.push({ code: "IMPACT_DEPENDENCIES_MISSING", severity: "WARNING", assessmentId: id });
    if (!str(assessment && assessment.mitigationPlan)) issues.push({ code: "IMPACT_MITIGATION_PLAN_MISSING", severity: "BLOCKER", assessmentId: id });
    if (!str(assessment && assessment.testScope)) issues.push({ code: "IMPACT_TEST_SCOPE_MISSING", severity: "BLOCKER", assessmentId: id });
  });

  for (const request of requests) {
    const id = str(request && request.id);
    const status = str(request && request.status).toLowerCase();
    const linked = assessmentsByRequest.get(id) || [];
    if (status === "approved" && linked.length !== 1) {
      issues.push({ code: "APPROVED_CHANGE_IMPACT_ASSESSMENT_CARDINALITY_INVALID", severity: "BLOCKER", changeRequestId: id, assessmentCount: linked.length });
    }
    if (linked.length > 1) issues.push({ code: "CHANGE_IMPACT_ASSESSMENT_DUPLICATE", severity: "BLOCKER", changeRequestId: id });
  }

  const blockerCount = issues.filter((issue) => issue.severity === "BLOCKER").length;
  const warningCount = issues.filter((issue) => issue.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_CHANGE_IMPACT_ASSESSMENT_QUALITY",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { changeRequestCount: requests.length, impactAssessmentCount: assessments.length, blockerCount, warningCount },
    issues
  };
}

function selfTest() {
  const valid = evaluate({
    changeRequests: [{ id: "CR-1", requestedBy: "author", approvedBy: "approver", status: "approved", approvedAt: "2026-12-01T12:00:00Z" }],
    impactAssessments: [{ id: "IA-1", changeRequestId: "CR-1", assessor: "independent", completedAt: "2026-12-01T11:00:00Z", affectedComponents: ["scheduler", "storage"], operationalRisk: "moderate", securityRisk: "low", dataRisk: "low", dependencies: ["test-suite"], mitigationPlan: "staged rollout", testScope: "regression and replay" }]
  });
  if (valid.status !== "PASS") throw new Error("valid impact fixture failed: " + JSON.stringify(valid.issues));
  const invalid = evaluate({
    changeRequests: [{ id: "CR-2", requestedBy: "same", approvedBy: "same", status: "approved", approvedAt: "2026-12-01T10:00:00Z" }],
    impactAssessments: [{ id: "IA-2", changeRequestId: "CR-2", assessor: "same", completedAt: "2026-12-01T11:00:00Z", affectedComponents: [], operationalRisk: "unknown", securityRisk: "low", dataRisk: "critical", dependencies: [], mitigationPlan: "", testScope: "" }]
  });
  const codes = new Set(invalid.issues.map((issue) => issue.code));
  for (const code of ["IMPACT_ASSESSOR_NOT_INDEPENDENT", "IMPACT_ASSESSMENT_AFTER_APPROVAL", "AFFECTED_COMPONENTS_MISSING", "IMPACT_RISK_LEVEL_INVALID", "IMPACT_MITIGATION_PLAN_MISSING", "IMPACT_TEST_SCOPE_MISSING"]) {
    if (!codes.has(code)) throw new Error("negative fixture missing " + code);
  }
  return { status: "PASS", validFixture: valid.status, deficientImpactBlocked: invalid.status, negativeCases: 6 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase269-governance-change-impact-assessment.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

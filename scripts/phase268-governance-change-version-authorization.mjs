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
  const artifacts = Array.isArray(data.artifacts) ? data.artifacts : [];
  const changeRequests = Array.isArray(data.changeRequests) ? data.changeRequests : [];
  const versions = Array.isArray(data.versions) ? data.versions : [];
  for (const [key, value] of [["artifacts", data.artifacts], ["changeRequests", data.changeRequests], ["versions", data.versions]]) {
    if (!Array.isArray(value)) issues.push({ code: "REGISTER_ARRAY_MISSING", severity: "BLOCKER", path: key });
  }

  const artifactIds = new Set();
  const requestIds = new Set();
  const versionIds = new Set();
  const artifactById = new Map();
  const requestById = new Map();
  const versionsByRequest = new Map();

  artifacts.forEach((artifact, index) => {
    const id = str(artifact && artifact.id);
    if (!id) issues.push({ code: "ARTIFACT_ID_MISSING", severity: "BLOCKER", path: "artifacts[" + index + "].id" });
    else if (artifactIds.has(id)) issues.push({ code: "ARTIFACT_ID_DUPLICATE", severity: "BLOCKER", artifactId: id });
    artifactIds.add(id);
    artifactById.set(id, artifact);
  });

  changeRequests.forEach((request, index) => {
    const id = str(request && request.id);
    const artifactId = str(request && request.artifactId);
    if (!id) issues.push({ code: "CHANGE_REQUEST_ID_MISSING", severity: "BLOCKER", path: "changeRequests[" + index + "].id" });
    else if (requestIds.has(id)) issues.push({ code: "CHANGE_REQUEST_ID_DUPLICATE", severity: "BLOCKER", changeRequestId: id });
    requestIds.add(id);
    requestById.set(id, request);
    versionsByRequest.set(id, []);
    if (!artifactIds.has(artifactId)) issues.push({ code: "CHANGE_REQUEST_ARTIFACT_DANGLING", severity: "BLOCKER", changeRequestId: id, artifactId });
    const status = str(request && request.status).toLowerCase();
    if (!["approved", "rejected", "cancelled", "pending"].includes(status)) issues.push({ code: "CHANGE_REQUEST_STATUS_INVALID", severity: "BLOCKER", changeRequestId: id });
    const requestedBy = str(request && request.requestedBy);
    const approvedBy = str(request && request.approvedBy);
    if (!requestedBy) issues.push({ code: "CHANGE_REQUEST_REQUESTER_MISSING", severity: "BLOCKER", changeRequestId: id });
    if (status === "approved" && !approvedBy) issues.push({ code: "CHANGE_REQUEST_APPROVER_MISSING", severity: "BLOCKER", changeRequestId: id });
    if (status === "approved" && requestedBy && approvedBy && requestedBy === approvedBy) {
      issues.push({ code: "CHANGE_REQUEST_APPROVAL_NOT_INDEPENDENT", severity: "BLOCKER", changeRequestId: id });
    }
    if (!str(request && request.rationale)) issues.push({ code: "CHANGE_REQUEST_RATIONALE_MISSING", severity: "WARNING", changeRequestId: id });
    const requestedAt = date(request && request.requestedAt);
    const approvedAt = date(request && request.approvedAt);
    if (requestedAt === null) issues.push({ code: "CHANGE_REQUEST_DATE_INVALID", severity: "BLOCKER", changeRequestId: id, field: "requestedAt" });
    if (status === "approved" && (approvedAt === null || requestedAt === null || approvedAt < requestedAt)) {
      issues.push({ code: "CHANGE_REQUEST_APPROVAL_CHRONOLOGY_INVALID", severity: "BLOCKER", changeRequestId: id });
    }
    if (status !== "approved" && str(request && request.approvedBy)) {
      issues.push({ code: "NON_APPROVED_REQUEST_HAS_APPROVER", severity: "WARNING", changeRequestId: id });
    }
  });

  versions.forEach((version, index) => {
    const id = str(version && version.id);
    const artifactId = str(version && version.artifactId);
    const requestId = str(version && version.changeRequestId);
    if (!id) issues.push({ code: "VERSION_ID_MISSING", severity: "BLOCKER", path: "versions[" + index + "].id" });
    else if (versionIds.has(id)) issues.push({ code: "VERSION_ID_DUPLICATE", severity: "BLOCKER", versionId: id });
    versionIds.add(id);
    if (!artifactIds.has(artifactId)) issues.push({ code: "VERSION_ARTIFACT_DANGLING", severity: "BLOCKER", versionId: id, artifactId });
    const request = requestById.get(requestId);
    if (!request) {
      issues.push({ code: "VERSION_CHANGE_REQUEST_DANGLING", severity: "BLOCKER", versionId: id, changeRequestId: requestId });
      return;
    }
    versionsByRequest.get(requestId).push(version);
    if (str(request.artifactId) !== artifactId) issues.push({ code: "CHANGE_REQUEST_VERSION_ARTIFACT_MISMATCH", severity: "BLOCKER", versionId: id, changeRequestId: requestId });
    if (str(request.status).toLowerCase() !== "approved") issues.push({ code: "VERSION_FROM_UNAPPROVED_CHANGE_REQUEST", severity: "BLOCKER", versionId: id, changeRequestId: requestId });
    if (str(request.versionId) !== id) issues.push({ code: "CHANGE_REQUEST_TARGET_VERSION_MISMATCH", severity: "BLOCKER", versionId: id, changeRequestId: requestId });
  });

  for (const request of changeRequests) {
    const id = str(request && request.id);
    const status = str(request && request.status).toLowerCase();
    const linked = versionsByRequest.get(id) || [];
    if (status === "approved" && linked.length !== 1) {
      issues.push({ code: "APPROVED_CHANGE_VERSION_CARDINALITY_INVALID", severity: "BLOCKER", changeRequestId: id, linkedVersionCount: linked.length });
    }
    if (status !== "approved" && linked.length > 0) {
      issues.push({ code: "UNAPPROVED_CHANGE_HAS_VERSION", severity: "BLOCKER", changeRequestId: id });
    }
    if (status === "approved" && artifactById.has(str(request.artifactId)) && str(request.versionId) === "") {
      issues.push({ code: "APPROVED_CHANGE_TARGET_MISSING", severity: "BLOCKER", changeRequestId: id });
    }
  }

  const blockerCount = issues.filter((issue) => issue.severity === "BLOCKER").length;
  const warningCount = issues.filter((issue) => issue.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_CHANGE_REQUEST_VERSION_AUTHORIZATION_TRACEABILITY",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { artifactCount: artifacts.length, changeRequestCount: changeRequests.length, versionCount: versions.length, blockerCount, warningCount },
    issues
  };
}

function selfTest() {
  const valid = evaluate({
    artifacts: [{ id: "A-1" }],
    changeRequests: [{ id: "CR-1", artifactId: "A-1", versionId: "V-1", status: "approved", requestedBy: "author", approvedBy: "reviewer", rationale: "approved update", requestedAt: "2026-12-01T09:00:00Z", approvedAt: "2026-12-01T10:00:00Z" }],
    versions: [{ id: "V-1", artifactId: "A-1", changeRequestId: "CR-1" }]
  });
  if (valid.status !== "PASS") throw new Error("valid authorization fixture failed: " + JSON.stringify(valid.issues));
  const invalid = evaluate({
    artifacts: [{ id: "A-2" }],
    changeRequests: [{ id: "CR-2", artifactId: "A-2", versionId: "V-2", status: "pending", requestedBy: "same", approvedBy: "", rationale: "pending", requestedAt: "2026-12-01", approvedAt: null }],
    versions: [{ id: "V-2", artifactId: "A-2", changeRequestId: "CR-2" }]
  });
  const codes = new Set(invalid.issues.map((issue) => issue.code));
  for (const code of ["VERSION_FROM_UNAPPROVED_CHANGE_REQUEST", "UNAPPROVED_CHANGE_HAS_VERSION"]) {
    if (!codes.has(code)) throw new Error("negative fixture missing " + code);
  }
  return { status: "PASS", validFixture: valid.status, unapprovedChangeBlocked: invalid.status, negativeCases: 2 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase268-governance-change-version-authorization.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

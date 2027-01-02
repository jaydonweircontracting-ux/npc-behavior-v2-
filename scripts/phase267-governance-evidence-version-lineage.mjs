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
  const versions = Array.isArray(data.versions) ? data.versions : [];
  if (!Array.isArray(data.artifacts)) issues.push({ code: "ARTIFACTS_ARRAY_MISSING", severity: "BLOCKER", path: "artifacts" });
  if (!Array.isArray(data.versions)) issues.push({ code: "VERSIONS_ARRAY_MISSING", severity: "BLOCKER", path: "versions" });

  const artifactIds = new Set();
  const versionIds = new Set();
  const versionsByArtifact = new Map();
  artifacts.forEach((artifact, index) => {
    const id = str(artifact && artifact.id);
    if (!id) issues.push({ code: "ARTIFACT_ID_MISSING", severity: "BLOCKER", path: "artifacts[" + index + "].id" });
    else if (artifactIds.has(id)) issues.push({ code: "ARTIFACT_ID_DUPLICATE", severity: "BLOCKER", artifactId: id });
    artifactIds.add(id);
    versionsByArtifact.set(id, []);
  });

  versions.forEach((version, index) => {
    const id = str(version && version.id);
    const artifactId = str(version && version.artifactId);
    if (!id) issues.push({ code: "VERSION_ID_MISSING", severity: "BLOCKER", path: "versions[" + index + "].id" });
    else if (versionIds.has(id)) issues.push({ code: "VERSION_ID_DUPLICATE", severity: "BLOCKER", versionId: id });
    versionIds.add(id);
    if (!artifactIds.has(artifactId)) {
      issues.push({ code: "VERSION_ARTIFACT_REFERENCE_DANGLING", severity: "BLOCKER", versionId: id, artifactId });
      return;
    }
    if (!Number.isSafeInteger(version && version.version) || version.version < 1) issues.push({ code: "VERSION_NUMBER_INVALID", severity: "BLOCKER", versionId: id });
    if (!/^[a-f0-9]{64}$/i.test(str(version && version.sha256))) issues.push({ code: "VERSION_SHA256_INVALID", severity: "BLOCKER", versionId: id });
    if (date(version && version.recordedAt) === null) issues.push({ code: "VERSION_TIMESTAMP_INVALID", severity: "BLOCKER", versionId: id });
    if (!str(version && version.recordedBy)) issues.push({ code: "VERSION_AUTHOR_MISSING", severity: "BLOCKER", versionId: id });
    if (!str(version && version.approvedBy)) issues.push({ code: "VERSION_APPROVER_MISSING", severity: "BLOCKER", versionId: id });
    if (str(version && version.recordedBy) && str(version && version.recordedBy) === str(version && version.approvedBy)) {
      issues.push({ code: "VERSION_APPROVAL_NOT_INDEPENDENT", severity: "BLOCKER", versionId: id });
    }
    if (!str(version && version.changeReason)) issues.push({ code: "VERSION_CHANGE_REASON_MISSING", severity: "WARNING", versionId: id });
    versionsByArtifact.get(artifactId).push(version);
  });

  for (const artifact of artifacts) {
    const artifactId = str(artifact && artifact.id);
    const chain = versionsByArtifact.get(artifactId) || [];
    if (chain.length === 0) {
      issues.push({ code: "ARTIFACT_VERSION_HISTORY_MISSING", severity: "BLOCKER", artifactId });
      continue;
    }
    chain.sort((a, b) => (Number.isSafeInteger(a && a.version) ? a.version : Number.MAX_SAFE_INTEGER) - (Number.isSafeInteger(b && b.version) ? b.version : Number.MAX_SAFE_INTEGER));
    let previous = null;
    let previousTime = null;
    chain.forEach((entry, index) => {
      const expected = index + 1;
      if (entry.version !== expected) issues.push({ code: "VERSION_SEQUENCE_GAP", severity: "BLOCKER", artifactId, versionId: str(entry.id), expected, actual: entry.version });
      const previousId = str(entry.previousVersionId);
      if (index === 0 && previousId) issues.push({ code: "VERSION_GENESIS_LINK_INVALID", severity: "BLOCKER", artifactId, versionId: str(entry.id) });
      if (index > 0 && previousId !== str(previous && previous.id)) {
        issues.push({ code: "VERSION_PREDECESSOR_LINK_INVALID", severity: "BLOCKER", artifactId, versionId: str(entry.id), expectedPreviousVersionId: str(previous && previous.id), actualPreviousVersionId: previousId });
      }
      const recordedAt = date(entry && entry.recordedAt);
      if (recordedAt !== null && previousTime !== null && recordedAt < previousTime) issues.push({ code: "VERSION_CHRONOLOGY_REVERSED", severity: "BLOCKER", artifactId, versionId: str(entry.id) });
      if (recordedAt !== null) previousTime = recordedAt;
      previous = entry;
    });
    const latest = chain[chain.length - 1];
    if (Number.isSafeInteger(artifact.currentVersion) && artifact.currentVersion !== latest.version) {
      issues.push({ code: "ARTIFACT_CURRENT_VERSION_MISMATCH", severity: "BLOCKER", artifactId, declared: artifact.currentVersion, observed: latest.version });
    } else if (!Number.isSafeInteger(artifact.currentVersion)) {
      issues.push({ code: "ARTIFACT_CURRENT_VERSION_INVALID", severity: "BLOCKER", artifactId });
    }
  }

  const blockerCount = issues.filter((issue) => issue.severity === "BLOCKER").length;
  const warningCount = issues.filter((issue) => issue.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_EVIDENCE_REGISTER_VERSION_LINEAGE",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { artifactCount: artifacts.length, versionCount: versions.length, blockerCount, warningCount },
    issues
  };
}

function selfTest() {
  const valid = evaluate({
    artifacts: [{ id: "A-1", currentVersion: 2 }],
    versions: [
      { id: "V-1", artifactId: "A-1", version: 1, previousVersionId: null, sha256: "a".repeat(64), recordedAt: "2026-12-01T10:00:00Z", recordedBy: "author", approvedBy: "reviewer", changeReason: "initial" },
      { id: "V-2", artifactId: "A-1", version: 2, previousVersionId: "V-1", sha256: "b".repeat(64), recordedAt: "2026-12-02T10:00:00Z", recordedBy: "author", approvedBy: "reviewer", changeReason: "correction" }
    ]
  });
  if (valid.status !== "PASS") throw new Error("valid version chain failed: " + JSON.stringify(valid.issues));
  const invalid = evaluate({
    artifacts: [{ id: "A-2", currentVersion: 3 }],
    versions: [
      { id: "V-3", artifactId: "A-2", version: 1, previousVersionId: null, sha256: "c".repeat(64), recordedAt: "2026-12-02", recordedBy: "same", approvedBy: "same", changeReason: "initial" },
      { id: "V-4", artifactId: "A-2", version: 3, previousVersionId: "wrong", sha256: "d".repeat(64), recordedAt: "2026-12-01", recordedBy: "author", approvedBy: "reviewer", changeReason: "gap" }
    ]
  });
  const codes = new Set(invalid.issues.map((issue) => issue.code));
  for (const code of ["VERSION_SEQUENCE_GAP", "VERSION_PREDECESSOR_LINK_INVALID", "VERSION_CHRONOLOGY_REVERSED", "VERSION_APPROVAL_NOT_INDEPENDENT"]) {
    if (!codes.has(code)) throw new Error("negative fixture missing " + code);
  }
  return { status: "PASS", validFixture: valid.status, invalidLineageBlocked: invalid.status, negativeCases: 4 };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase267-governance-evidence-version-lineage.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (inputPath !== ROOT && !inputPath.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

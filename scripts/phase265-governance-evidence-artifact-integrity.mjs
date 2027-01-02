#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const str = (v) => typeof v === "string" ? v.trim() : "";
const inside = (root, candidate) => candidate === root || candidate.startsWith(root + path.sep);

export function verify(input, rootDir = ROOT) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  const evidence = Array.isArray(data.evidence) ? data.evidence : [];
  if (!Array.isArray(data.evidence)) {
    issues.push({ code: "EVIDENCE_ARRAY_MISSING", severity: "BLOCKER", path: "evidence" });
    return { schemaVersion: 1, audit: "GOVERNANCE_EVIDENCE_ARTIFACT_INTEGRITY", status: "BLOCKED", readOnly: true, mutated: false, summary: { evidenceCount: 0, verifiedCount: 0, blockerCount: 1 }, issues };
  }

  let root;
  try {
    root = fs.realpathSync(rootDir);
  } catch {
    issues.push({ code: "REPOSITORY_ROOT_UNAVAILABLE", severity: "BLOCKER" });
    return { schemaVersion: 1, audit: "GOVERNANCE_EVIDENCE_ARTIFACT_INTEGRITY", status: "BLOCKED", readOnly: true, mutated: false, summary: { evidenceCount: evidence.length, verifiedCount: 0, blockerCount: 1 }, issues };
  }

  const ids = new Set();
  let verifiedCount = 0;
  evidence.forEach((item, index) => {
    const id = str(item && item.id);
    if (!id) issues.push({ code: "EVIDENCE_ID_MISSING", severity: "BLOCKER", path: "evidence[" + index + "].id" });
    else if (ids.has(id)) issues.push({ code: "EVIDENCE_ID_DUPLICATE", severity: "BLOCKER", evidenceId: id });
    ids.add(id);

    const artifactPath = str(item && item.artifactPath);
    if (!artifactPath) {
      issues.push({ code: "ARTIFACT_PATH_MISSING", severity: "BLOCKER", evidenceId: id });
      return;
    }
    const declared = str(item && item.sha256).toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(declared)) {
      issues.push({ code: "ARTIFACT_SHA256_INVALID", severity: "BLOCKER", evidenceId: id });
      return;
    }

    const candidate = path.resolve(root, artifactPath);
    if (!inside(root, candidate)) {
      issues.push({ code: "ARTIFACT_PATH_OUTSIDE_REPOSITORY", severity: "BLOCKER", evidenceId: id });
      return;
    }

    let actualPath;
    try {
      actualPath = fs.realpathSync(candidate);
    } catch {
      issues.push({ code: "ARTIFACT_NOT_FOUND", severity: "BLOCKER", evidenceId: id, artifactPath });
      return;
    }
    if (!inside(root, actualPath)) {
      issues.push({ code: "ARTIFACT_SYMLINK_ESCAPES_REPOSITORY", severity: "BLOCKER", evidenceId: id, artifactPath });
      return;
    }

    try {
      if (!fs.statSync(actualPath).isFile()) {
        issues.push({ code: "ARTIFACT_NOT_REGULAR_FILE", severity: "BLOCKER", evidenceId: id, artifactPath });
        return;
      }
      const actual = createHash("sha256").update(fs.readFileSync(actualPath)).digest("hex");
      if (actual !== declared) {
        issues.push({ code: "ARTIFACT_SHA256_MISMATCH", severity: "BLOCKER", evidenceId: id, expected: declared, actual });
        return;
      }
      verifiedCount += 1;
    } catch (error) {
      issues.push({ code: "ARTIFACT_READ_FAILED", severity: "BLOCKER", evidenceId: id, reason: error && error.code ? error.code : "UNKNOWN" });
    }
  });

  const blockerCount = issues.filter((issue) => issue.severity === "BLOCKER").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_EVIDENCE_ARTIFACT_INTEGRITY",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: { evidenceCount: evidence.length, verifiedCount, blockerCount },
    issues
  };
}

function selfTest() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "phase265-evidence-"));
  try {
    fs.writeFileSync(path.join(temp, "evidence.txt"), "immutable evidence fixture\n", "utf8");
    const digest = createHash("sha256").update("immutable evidence fixture\n").digest("hex");
    const good = verify({ evidence: [{ id: "E-1", artifactPath: "evidence.txt", sha256: digest }] }, temp);
    if (good.status !== "PASS" || good.summary.verifiedCount !== 1) throw new Error("valid artifact fixture failed");
    const bad = verify({ evidence: [
      { id: "E-2", artifactPath: "evidence.txt", sha256: "0".repeat(64) },
      { id: "E-3", artifactPath: "missing.txt", sha256: digest },
      { id: "E-4", artifactPath: "../outside.txt", sha256: digest }
    ] }, temp);
    const codes = new Set(bad.issues.map((issue) => issue.code));
    for (const code of ["ARTIFACT_SHA256_MISMATCH", "ARTIFACT_NOT_FOUND", "ARTIFACT_PATH_OUTSIDE_REPOSITORY"]) {
      if (!codes.has(code)) throw new Error("negative fixture missing " + code);
    }
    return { status: "PASS", validFixture: good.status, mismatchMissingTraversalBlocked: bad.status, negativeCases: 3 };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const ix = args.indexOf("--input");
  if (ix < 0 || !args[ix + 1]) throw new Error("usage: node scripts/phase265-governance-evidence-artifact-integrity.mjs --input <register.json>");
  const inputPath = path.resolve(ROOT, args[ix + 1]);
  if (!inside(ROOT, inputPath)) throw new Error("input path must remain inside repository root");
  const report = verify(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "PASS") process.exitCode = 2;
}
main();

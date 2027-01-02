#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const present = v => typeof v === "string" && v.trim().length > 0;
const validDate = v => Number.isFinite(Date.parse(v));
function add(issues, code, severity, message, ref) { issues.push({ code, severity, message, ...(ref ? { ref } : {}) }); }

export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  }
  const components = Array.isArray(input.components) ? input.components : [];
  const artifacts = Array.isArray(input.artifacts) ? input.artifacts : [];
  const builds = Array.isArray(input.builds) ? input.builds : [];
  const releases = Array.isArray(input.releases) ? input.releases : [];
  const exceptions = Array.isArray(input.exceptions) ? input.exceptions : [];
  if (!components.length) add(issues, "COMPONENT_INVENTORY_EMPTY", "critical", "No software components or dependencies were supplied.");
  if (!artifacts.length) add(issues, "ARTIFACT_REGISTER_EMPTY", "high", "No build artifacts were supplied.");

  const componentIds = new Set();
  for (const c of components) {
    const id = c?.id;
    if (!present(id)) { add(issues, "COMPONENT_ID_MISSING", "high", "Component lacks a stable identifier."); continue; }
    if (componentIds.has(id)) add(issues, "COMPONENT_ID_DUPLICATE", "high", "Component identifier is duplicated.", id);
    componentIds.add(id);
    if (!present(c.name) || !present(c.version)) add(issues, "COMPONENT_COORDINATE_INCOMPLETE", "high", "Component name or version is missing.", id);
    if (!present(c.source)) add(issues, "COMPONENT_SOURCE_MISSING", "medium", "Component source/repository is not recorded.", id);
    if (c.direct === true && c.versionPinned !== true) add(issues, "DEPENDENCY_NOT_PINNED", "high", "Direct dependency version is not explicitly pinned.", id);
    if (c.licenseReviewed !== true) add(issues, "LICENSE_REVIEW_MISSING", "medium", "Component license review is not evidenced.", id);
    if (c.vulnerabilityStatus === "critical" || c.vulnerabilityStatus === "high") {
      if (!present(c.vulnerabilityDispositionRef)) add(issues, "VULNERABILITY_DISPOSITION_MISSING", "critical", "High-risk component vulnerability lacks disposition evidence.", id);
    }
    if (c.exception && (!present(c.exception.approver) || !validDate(c.exception.expiresAt) || Date.parse(c.exception.expiresAt) <= at.getTime())) add(issues, "COMPONENT_EXCEPTION_INVALID", "high", "Component exception lacks approval or has expired/missing expiry.", id);
  }

  const artifactIds = new Set();
  for (const a of artifacts) {
    const id = a?.id;
    if (!present(id)) { add(issues, "ARTIFACT_ID_MISSING", "high", "Artifact lacks a stable identifier."); continue; }
    if (artifactIds.has(id)) add(issues, "ARTIFACT_ID_DUPLICATE", "high", "Artifact identifier is duplicated.", id);
    artifactIds.add(id);
    if (!present(a.digest) || !/^sha256:[a-f0-9]{64}$/i.test(a.digest)) add(issues, "ARTIFACT_DIGEST_INVALID", "high", "Artifact lacks a valid SHA-256 digest.", id);
    if (!present(a.buildId)) add(issues, "ARTIFACT_BUILD_LINK_MISSING", "high", "Artifact is not linked to a build record.", id);
    if (!present(a.sbomRef)) add(issues, "ARTIFACT_SBOM_MISSING", "high", "Artifact has no SBOM evidence reference.", id);
    if (!present(a.provenanceRef)) add(issues, "ARTIFACT_PROVENANCE_MISSING", "high", "Artifact has no provenance evidence reference.", id);
    if (a.signed !== true || !present(a.signatureRef)) add(issues, "ARTIFACT_SIGNATURE_MISSING", "high", "Artifact signature is absent or not evidenced.", id);
  }

  const buildIds = new Set();
  for (const b of builds) {
    const id = b?.id;
    if (!present(id)) { add(issues, "BUILD_ID_MISSING", "high", "Build record lacks a stable identifier."); continue; }
    if (buildIds.has(id)) add(issues, "BUILD_ID_DUPLICATE", "high", "Build identifier is duplicated.", id);
    buildIds.add(id);
    if (!present(b.sourceRevision)) add(issues, "BUILD_SOURCE_REVISION_MISSING", "high", "Build lacks source revision provenance.", id);
    if (!present(b.builderIdentity)) add(issues, "BUILD_IDENTITY_MISSING", "high", "Build lacks builder identity.", id);
    if (!validDate(b.completedAt)) add(issues, "BUILD_TIMESTAMP_MISSING", "medium", "Build completion timestamp is missing or invalid.", id);
    if (b.attestationVerified !== true || !present(b.attestationRef)) add(issues, "BUILD_ATTESTATION_UNVERIFIED", "high", "Build attestation is absent or not marked verified.", id);
    if (b.workflowTrusted !== true) add(issues, "BUILD_WORKFLOW_TRUST_UNCONFIRMED", "high", "Build workflow trust is not confirmed.", id);
  }
  for (const a of artifacts) if (present(a?.buildId) && !buildIds.has(a.buildId)) add(issues, "ARTIFACT_BUILD_UNKNOWN", "high", "Artifact references a build absent from the build register.", a.id);

  for (const r of releases) {
    if (!present(r?.id)) add(issues, "RELEASE_ID_MISSING", "high", "Release record lacks a stable identifier.");
    if (!present(r?.artifactId) || !artifactIds.has(r.artifactId)) add(issues, "RELEASE_ARTIFACT_UNKNOWN", "high", "Release references an unknown artifact.", r?.id);
    if (!present(r?.approver) || !validDate(r?.approvedAt)) add(issues, "RELEASE_APPROVAL_MISSING", "high", "Release lacks approval identity or timestamp.", r?.id);
    if (r?.securityGatePassed !== true) add(issues, "RELEASE_SECURITY_GATE_FAILED", "critical", "Release security gate is not recorded as passed.", r?.id);
    if (r?.deployedDigest && r?.artifactId) {
      const artifact = artifacts.find(x => x?.id === r.artifactId);
      if (artifact?.digest && r.deployedDigest !== artifact.digest) add(issues, "RELEASE_DIGEST_MISMATCH", "critical", "Deployed digest differs from the approved artifact digest.", r.id);
    }
  }
  for (const e of exceptions) {
    if (!present(e?.scope) || !present(e?.owner) || !present(e?.approver) || !present(e?.rationale)) add(issues, "SUPPLY_CHAIN_EXCEPTION_INCOMPLETE", "high", "Exception lacks scope, owner, approver, or rationale.", e?.id);
    if (!validDate(e?.expiresAt)) add(issues, "SUPPLY_CHAIN_EXCEPTION_EXPIRY_MISSING", "high", "Exception expiry is missing or invalid.", e?.id);
    else if (Date.parse(e.expiresAt) <= at.getTime()) add(issues, "SUPPLY_CHAIN_EXCEPTION_EXPIRED", "high", "Supply-chain exception has expired.", e?.id);
  }

  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { components: components.length, artifacts: artifacts.length, builds: builds.length, releases: releases.length, exceptions: exceptions.length, issues: issues.length, critical, high }, issues };
}

function selfTest() {
  const fixture = {
    components: [{ id: "dep-a", name: "library-a", version: "1.2.3", source: "registry/library-a", direct: true, versionPinned: true, licenseReviewed: true, vulnerabilityStatus: "clear" }],
    builds: [{ id: "build-a", sourceRevision: "abc123", builderIdentity: "ci-runner", completedAt: "2026-12-31T10:00:00Z", attestationVerified: true, attestationRef: "attest/build-a", workflowTrusted: true }],
    artifacts: [{ id: "artifact-a", digest: "sha256:" + "a".repeat(64), buildId: "build-a", sbomRef: "sbom/a", provenanceRef: "provenance/a", signed: true, signatureRef: "signature/a" }],
    releases: [{ id: "release-a", artifactId: "artifact-a", approver: "release-owner", approvedAt: "2026-12-31T11:00:00Z", securityGatePassed: true, deployedDigest: "sha256:" + "a".repeat(64) }]
  };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ components: [], artifacts: [], releases: [{ id: "release-b", artifactId: "missing", securityGatePassed: false }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "RELEASE_SECURITY_GATE_FAILED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) {
  const resolved = path.resolve(ROOT, arg);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root.");
  return resolved;
}
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase274-governance-software-supply-chain-build-integrity-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

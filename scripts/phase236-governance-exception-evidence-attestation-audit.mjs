#!/usr/bin/env node
/**
 * Phase236 — Governance Assurance Exception Evidence Completeness,
 * Integrity and Independent Attestation Audit.
 * Read-only assurance utility. It never changes production records.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHA256 = /^[a-f0-9]{64}$/i;
const arr = v => Array.isArray(v) ? v : [];
const str = v => typeof v === "string" ? v.trim() : "";
const date = v => {
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const digest = value => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");

function register(name, data) {
  const errors = [];
  if (!data || data.schemaVersion !== 1) errors.push(`${name}: schemaVersion must be 1`);
  if (data?.missingCount !== 0) errors.push(`${name}: missingCount must be 0`);
  if (data?.mutated !== false) errors.push(`${name}: mutated must be false`);
  if (!Array.isArray(data?.records)) errors.push(`${name}: records must be an array`);
  return errors;
}

export function evaluate({ evidence, exceptions, policy, now = new Date().toISOString() }) {
  const findings = [];
  const add = (severity, code, message, recordId = null) =>
    findings.push({ severity, code, message, recordId });
  const inputErrors = [
    ...register("evidence", evidence),
    ...register("exceptions", exceptions),
    ...register("policy", policy)
  ];
  inputErrors.forEach(message => add("BLOCK", "INPUT_REGISTER_INVALID", message));
  const nowMs = date(now);
  if (nowMs === null) add("BLOCK", "INVALID_AUDIT_TIME", "Audit time is not a valid timestamp.");

  const exceptionRows = arr(exceptions?.records);
  const evidenceRows = arr(evidence?.records);
  const policyData = policy?.rules ?? {};
  const exceptionMap = new Map();
  for (const ex of exceptionRows) {
    const id = str(ex?.id);
    if (!id) { add("BLOCK", "EXCEPTION_ID_MISSING", "Exception record has no id."); continue; }
    if (exceptionMap.has(id)) add("BLOCK", "DUPLICATE_EXCEPTION_ID", "Exception id is duplicated.", id);
    exceptionMap.set(id, ex);
  }
  const requiredTypes = arr(policyData.requiredEvidenceTypes);
  const byException = new Map();
  const evidenceIds = new Set();

  for (const ev of evidenceRows) {
    const id = str(ev?.id);
    const exceptionId = str(ev?.exceptionId);
    if (!id) { add("BLOCK", "EVIDENCE_ID_MISSING", "Evidence record has no id."); continue; }
    if (evidenceIds.has(id)) add("BLOCK", "DUPLICATE_EVIDENCE_ID", "Evidence id is duplicated.", id);
    evidenceIds.add(id);
    if (!exceptionMap.has(exceptionId)) add("BLOCK", "ORPHAN_EVIDENCE", "Evidence references an unknown exception.", id);
    if (!byException.has(exceptionId)) byException.set(exceptionId, []);
    byException.get(exceptionId).push(ev);

    const recordedDigest = str(ev.sha256);
    const payloadDigest = typeof ev.payload === "string" ? crypto.createHash("sha256").update(ev.payload).digest("hex") : "";
    if (!SHA256.test(recordedDigest)) add("BLOCK", "EVIDENCE_DIGEST_INVALID", "Evidence must carry a 64-character SHA-256 digest.", id);
    else if (payloadDigest && payloadDigest.toLowerCase() !== recordedDigest.toLowerCase())
      add("BLOCK", "EVIDENCE_DIGEST_MISMATCH", "Evidence payload does not match its recorded digest.", id);

    if (!str(ev.type)) add("BLOCK", "EVIDENCE_TYPE_MISSING", "Evidence type is missing.", id);
    if (!str(ev.sourceRef)) add("BLOCK", "EVIDENCE_SOURCE_MISSING", "Evidence source reference is missing.", id);
    if (date(ev.capturedAt) === null) add("BLOCK", "EVIDENCE_CAPTURE_TIME_INVALID", "Evidence capture timestamp is invalid.", id);
    if (policyData.requirePayload === true && typeof ev.payload !== "string")
      add("BLOCK", "EVIDENCE_PAYLOAD_MISSING", "Policy requires a verifiable evidence payload.", id);

    const att = ev.attestation;
    if (policyData.requireIndependentAttestation === true) {
      if (!att || att.approved !== true) add("BLOCK", "ATTESTATION_MISSING", "Independent approval attestation is missing.", id);
      else {
        const signer = str(att.signerId);
        const ex = exceptionMap.get(exceptionId);
        if (!signer) add("BLOCK", "ATTESTER_MISSING", "Attestation signer is missing.", id);
        if (signer && [str(ex?.ownerId), str(ex?.requesterId), str(ex?.approverId)].includes(signer))
          add("BLOCK", "ATTESTER_NOT_INDEPENDENT", "Attester overlaps an exception owner, requester or approver.", id);
        if (str(att.evidenceDigest).toLowerCase() !== recordedDigest.toLowerCase())
          add("BLOCK", "ATTESTATION_DIGEST_MISMATCH", "Attestation does not bind to the evidence digest.", id);
        if (date(att.attestedAt) === null) add("BLOCK", "ATTESTATION_TIME_INVALID", "Attestation timestamp is invalid.", id);
        else if (date(ev.capturedAt) !== null && date(att.attestedAt) < date(ev.capturedAt))
          add("BLOCK", "ATTESTATION_PRECEDES_EVIDENCE", "Attestation predates evidence capture.", id);
      }
    }
  }

  for (const ex of exceptionRows) {
    const id = str(ex?.id);
    if (!id) continue;
    const rows = byException.get(id) ?? [];
    const types = new Set(rows.map(x => str(x.type)));
    for (const type of requiredTypes) {
      if (!types.has(type)) add("BLOCK", "REQUIRED_EVIDENCE_TYPE_MISSING", `Required evidence type '${type}' is absent.`, id);
    }
    if (policyData.requireEvidenceForActiveExceptions === true && ex.status === "active" && rows.length === 0)
      add("BLOCK", "ACTIVE_EXCEPTION_WITHOUT_EVIDENCE", "Active exception has no linked evidence.", id);
    if (policyData.requireFreshEvidence === true && ex.status === "active") {
      const maxAgeDays = Number(policyData.maxEvidenceAgeDays);
      if (!Number.isFinite(maxAgeDays) || maxAgeDays < 0) {
        add("BLOCK", "EVIDENCE_FRESHNESS_POLICY_INVALID", "maxEvidenceAgeDays must be a non-negative number.", id);
      } else {
        const validTimes = rows.map(x => date(x.capturedAt)).filter(x => x !== null);
        const newest = validTimes.length ? Math.max(...validTimes) : null;
        if (newest === null || nowMs !== null && nowMs - newest > maxAgeDays * 86400000)
          add("BLOCK", "EVIDENCE_STALE_OR_UNDATED", "Active exception lacks sufficiently recent evidence.", id);
      }
    }
  }

  const knownExceptionIds = new Set(exceptionMap.keys());
  for (const id of byException.keys()) if (!knownExceptionIds.has(id))
    add("BLOCK", "EVIDENCE_EXCEPTION_LINK_INVALID", "Evidence exception link is invalid.", id);

  const blockers = findings.filter(x => x.severity === "BLOCK").length;
  return {
    phase: 236,
    audit: "GOVERNANCE_EXCEPTION_EVIDENCE_COMPLETENESS_INTEGRITY_INDEPENDENT_ATTESTATION",
    status: blockers ? "BLOCKED" : "PASS",
    readOnly: true,
    inputIntegrity: {
      evidence: { schemaVersion: evidence?.schemaVersion ?? null, missingCount: evidence?.missingCount ?? null, mutated: evidence?.mutated ?? null, records: evidenceRows.length },
      exceptions: { schemaVersion: exceptions?.schemaVersion ?? null, missingCount: exceptions?.missingCount ?? null, mutated: exceptions?.mutated ?? null, records: exceptionRows.length },
      policy: { schemaVersion: policy?.schemaVersion ?? null, missingCount: policy?.missingCount ?? null, mutated: policy?.mutated ?? null }
    },
    summary: { blockers, findings: findings.length, evidenceRecords: evidenceRows.length, exceptions: exceptionRows.length },
    findings,
    outputDigest: digest({ findings, blockers })
  };
}

function selfTest() {
  const now = "2027-01-01T12:00:00.000Z";
  const payload = "signed governance evidence";
  const sha256 = crypto.createHash("sha256").update(payload).digest("hex");
  const base = {
    evidence: { schemaVersion: 1, missingCount: 0, mutated: false, records: [{
      id: "ev-1", exceptionId: "ex-1", type: "risk-review", sourceRef: "review://ex-1",
      capturedAt: "2027-01-01T10:00:00.000Z", payload, sha256,
      attestation: { approved: true, signerId: "independent-1", evidenceDigest: sha256, attestedAt: "2027-01-01T11:00:00.000Z" }
    }] },
    exceptions: { schemaVersion: 1, missingCount: 0, mutated: false, records: [{
      id: "ex-1", status: "active", ownerId: "owner-1", requesterId: "requester-1", approverId: "approver-1"
    }] },
    policy: { schemaVersion: 1, missingCount: 0, mutated: false, rules: {
      requiredEvidenceTypes: ["risk-review"], requirePayload: true,
      requireIndependentAttestation: true, requireEvidenceForActiveExceptions: true,
      requireFreshEvidence: true, maxEvidenceAgeDays: 30
    } }
  };
  const good = evaluate({ ...base, now });
  if (good.status !== "PASS") throw new Error("valid evidence fixture did not pass");
  const tampered = structuredClone(base);
  tampered.evidence.records[0].payload = "tampered";
  if (evaluate({ ...tampered, now }).findings.every(x => x.code !== "EVIDENCE_DIGEST_MISMATCH"))
    throw new Error("payload tampering was not blocked");
  const dependent = structuredClone(base);
  dependent.evidence.records[0].attestation.signerId = "owner-1";
  if (evaluate({ ...dependent, now }).findings.every(x => x.code !== "ATTESTER_NOT_INDEPENDENT"))
    throw new Error("dependent attestation was not blocked");
  const missing = structuredClone(base);
  missing.evidence.records = [];
  if (evaluate({ ...missing, now }).findings.every(x => x.code !== "REQUIRED_EVIDENCE_TYPE_MISSING"))
    throw new Error("missing required evidence was not blocked");
  return { status: "PASS", cases: 4 };
}

function readJson(file) {
  const resolved = path.resolve(ROOT, file);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("input path must remain inside repository");
  return JSON.parse(fs.readFileSync(resolved, "utf8"));
}
function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
if (process.argv.includes("--self-test")) {
  try { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); }
  catch (error) { process.stderr.write(String(error.stack || error) + "\n"); process.exitCode = 1; }
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const evidence = readJson(arg("--evidence", "governance/phase236-evidence.json"));
    const exceptions = readJson(arg("--exceptions", "governance/phase236-exceptions.json"));
    const policy = readJson(arg("--policy", "governance/phase236-policy.json"));
    const report = evaluate({ evidence, exceptions, policy, now: arg("--now", new Date().toISOString()) });
    const output = arg("--out", "");
    if (output) {
      const resolved = path.resolve(ROOT, output);
      if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("output path must remain inside repository");
      fs.writeFileSync(resolved, JSON.stringify(report, null, 2) + "\n");
    } else process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 2;
  } catch (error) { process.stderr.write(String(error.stack || error) + "\n"); process.exitCode = 1; }
}

#!/usr/bin/env node
/**
 * Phase 310 — Supplier continuity evidence integrity, backup/restore and DR audit.
 * Read-only register audit. No network, filesystem writes, or control changes.
 */
import fs from "node:fs";

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => {
  if (!str(v)) return NaN;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : NaN;
};
const add = (issues, code, severity, message, recordId = null) =>
  issues.push({ code, severity, message, ...(recordId ? { recordId } : {}) });

export function evaluate(input = {}, nowValue = Date.now()) {
  const issues = [];
  const backups = arr(input.backups);
  const policies = arr(input.backupPolicies);
  const copies = arr(input.protectedCopies);
  const restores = arr(input.restoreTests);
  const exceptions = arr(input.backupExceptions);
  const evidence = arr(input.evidenceRecords);
  const byId = (items) => new Map(items.filter(x => str(x?.id)).map(x => [str(x.id), x]));
  const policyMap = byId(policies);
  const evidenceMap = byId(evidence);
  const backupMap = byId(backups);
  const now = Number.isFinite(Number(nowValue)) ? Number(nowValue) : Date.now();
  const seen = (items, label) => {
    const ids = new Set();
    for (const item of items) {
      const id = str(item?.id);
      if (!id) add(issues, "MISSING_ID", "ERROR", label + " record has no id");
      else if (ids.has(id)) add(issues, "DUPLICATE_ID", "ERROR", label + " id is duplicated", id);
      else ids.add(id);
    }
  };
  seen(policies, "Backup policy"); seen(evidence, "Evidence");
  seen(backups, "Backup"); seen(copies, "Protected copy");
  seen(restores, "Restore test"); seen(exceptions, "Exception");

  for (const e of evidence) {
    if (!str(e?.id)) continue;
    if (!str(e?.backupPolicyId) || !policyMap.has(str(e.backupPolicyId)))
      add(issues, "EVIDENCE_POLICY_MISSING", "ERROR", "Evidence has no valid backup policy reference", e.id);
    const matching = backups.filter(b => arr(b?.evidenceRecordIds).map(str).includes(str(e.id)));
    if (!matching.length) add(issues, "EVIDENCE_BACKUP_GAP", "ERROR", "No backup execution covers this evidence record", e.id);
  }

  for (const b of backups) {
    if (!str(b?.id)) continue;
    const policy = policyMap.get(str(b?.policyId));
    if (!policy) add(issues, "BACKUP_POLICY_UNRESOLVED", "ERROR", "Backup references an unknown policy", b.id);
    if (!date(b?.startedAt) || !date(b?.completedAt) || date(b.completedAt) < date(b.startedAt))
      add(issues, "BACKUP_TIMESTAMPS_INVALID", "ERROR", "Backup start/completion timestamps are missing or invalid", b.id);
    if (str(b?.status).toLowerCase() !== "success")
      add(issues, "BACKUP_NOT_SUCCESSFUL", "ERROR", "Backup execution did not report success", b.id);
    const expected = policy?.frequencyDays;
    if (Number.isFinite(expected) && expected > 0 && date(b?.completedAt) &&
        now - date(b.completedAt) > expected * 86400000)
      add(issues, "BACKUP_STALE", "ERROR", "Latest recorded backup exceeds the policy frequency", b.id);
    if (!arr(b?.evidenceRecordIds).length)
      add(issues, "BACKUP_EMPTY_SCOPE", "WARNING", "Backup has no evidence record coverage list", b.id);
    for (const eid of arr(b?.evidenceRecordIds).map(str))
      if (!evidenceMap.has(eid)) add(issues, "BACKUP_UNKNOWN_EVIDENCE", "ERROR", "Backup references unknown evidence", b.id);
  }

  for (const c of copies) {
    if (!str(c?.id)) continue;
    if (!backupMap.has(str(c?.backupId)))
      add(issues, "COPY_BACKUP_UNRESOLVED", "ERROR", "Protected copy references an unknown backup", c.id);
    if (str(c?.storageClass).toLowerCase() !== "immutable" && c?.immutable !== true)
      add(issues, "COPY_NOT_IMMUTABLE", "WARNING", "Copy is not identified as immutable", c.id);
    if (!str(c?.location) || c?.separateFromPrimary !== true)
      add(issues, "COPY_SEPARATION_UNPROVEN", "ERROR", "Copy location or separation from primary is not evidenced", c.id);
    if (str(c?.status).toLowerCase() !== "available")
      add(issues, "COPY_UNAVAILABLE", "ERROR", "Protected copy is not reported available", c.id);
  }

  for (const r of restores) {
    if (!str(r?.id)) continue;
    if (!backupMap.has(str(r?.backupId)))
      add(issues, "RESTORE_BACKUP_UNRESOLVED", "ERROR", "Restore test references an unknown backup", r.id);
    if (!date(r?.testedAt) || !str(r?.tester))
      add(issues, "RESTORE_TEST_METADATA_MISSING", "ERROR", "Restore test requires a valid date and named tester", r.id);
    if (str(r?.outcome).toLowerCase() !== "pass")
      add(issues, "RESTORE_TEST_FAILED", "ERROR", "Restore test did not pass", r.id);
    if (r?.integrityVerified !== true || r?.metadataPreserved !== true || r?.auditTrailPreserved !== true)
      add(issues, "RESTORE_INTEGRITY_UNPROVEN", "ERROR", "Restored evidence integrity, metadata, and audit trail must all be verified", r.id);
    const rpo = Number(r?.actualRpoMinutes), rto = Number(r?.actualRtoMinutes);
    const targetRpo = Number(r?.targetRpoMinutes), targetRto = Number(r?.targetRtoMinutes);
    if (![rpo, rto, targetRpo, targetRto].every(Number.isFinite) || [rpo, rto, targetRpo, targetRto].some(x => x < 0))
      add(issues, "RECOVERY_METRICS_INVALID", "ERROR", "Actual and target RPO/RTO minutes must be non-negative numbers", r.id);
    else {
      if (rpo > targetRpo) add(issues, "RPO_OBJECTIVE_BREACH", "ERROR", "Actual recovery point exceeds target", r.id);
      if (rto > targetRto) add(issues, "RTO_OBJECTIVE_BREACH", "ERROR", "Actual recovery time exceeds target", r.id);
    }
    if (!str(r?.integrityCheckReference) || !str(r?.reconciliationReference))
      add(issues, "RESTORE_RECONCILIATION_MISSING", "ERROR", "Integrity check and source-to-restored reconciliation references are required", r.id);
  }

  for (const x of exceptions) {
    if (!str(x?.id)) continue;
    if (!str(x?.owner) || !str(x?.remediation))
      add(issues, "EXCEPTION_REMEDIATION_INCOMPLETE", "ERROR", "Exception requires an owner and remediation plan", x.id);
    const due = date(x?.dueAt);
    if (!due) add(issues, "EXCEPTION_DUE_DATE_MISSING", "ERROR", "Exception requires a valid due date", x.id);
    else if (due < now && str(x?.status).toLowerCase() !== "closed")
      add(issues, "EXCEPTION_OVERDUE", "ERROR", "Open backup exception is overdue", x.id);
    if (str(x?.status).toLowerCase() === "closed" && (!date(x?.closedAt) || !str(x?.closureEvidenceReference)))
      add(issues, "EXCEPTION_CLOSURE_UNPROVEN", "ERROR", "Closed exception requires closure date and evidence reference", x.id);
  }

  const errors = issues.filter(x => x.severity === "ERROR").length;
  const warnings = issues.filter(x => x.severity === "WARNING").length;
  return {
    schemaVersion: 1, readOnly: true, mutated: false,
    status: errors ? "BLOCKED" : warnings ? "REVIEW" : "PASS",
    issues,
    summary: { evidenceRecords: evidence.length, backupPolicies: policies.length, backups: backups.length,
      protectedCopies: copies.length, restoreTests: restores.length, backupExceptions: exceptions.length,
      errors, warnings }
  };
}

function selfTest() {
  const good = evaluate({
    backupPolicies:[{id:"p1",frequencyDays:30}],
    evidenceRecords:[{id:"e1",backupPolicyId:"p1"}],
    backups:[{id:"b1",policyId:"p1",startedAt:"2026-12-01T00:00:00Z",completedAt:"2026-12-01T00:05:00Z",status:"success",evidenceRecordIds:["e1"]}],
    protectedCopies:[{id:"c1",backupId:"b1",storageClass:"immutable",location:"offsite-vault",separateFromPrimary:true,status:"available"}],
    restoreTests:[{id:"r1",backupId:"b1",testedAt:"2026-12-02T00:00:00Z",tester:"auditor",outcome:"pass",integrityVerified:true,metadataPreserved:true,auditTrailPreserved:true,actualRpoMinutes:5,targetRpoMinutes:10,actualRtoMinutes:20,targetRtoMinutes:30,integrityCheckReference:"sha256-report",reconciliationReference:"reconcile-1"}],
    backupExceptions:[]
  }, Date.parse("2026-12-03T00:00:00Z"));
  if (good.status !== "PASS") throw new Error("Expected valid fixture to PASS");
  const bad = evaluate({ evidenceRecords:[{id:"e2"}], backups:[], restoreTests:[{id:"r2",outcome:"fail"}] }, Date.parse("2026-12-03T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.length) throw new Error("Expected invalid fixture to BLOCK");
  return { status:"PASS", assertions:2 };
}

function main(argv) {
  if (argv.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n"); return; }
  const get = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null; };
  const inputPath = get("--input"), outputPath = get("--output");
  if (!inputPath) throw new Error("Usage: node phase310-...mjs --input <register.json> [--output <report.json>] [--self-test]");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  const serialized = JSON.stringify(report, null, 2) + "\n";
  if (outputPath) fs.writeFileSync(outputPath, serialized);
  else process.stdout.write(serialized);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (import.meta.url === new URL(process.argv[1], "file:").href) main(process.argv.slice(2));

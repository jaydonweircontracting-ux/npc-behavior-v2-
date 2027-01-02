#!/usr/bin/env node
/**
 * Phase 316 — Supplier continuity policy governance audit.
 * Deterministic, read-only register audit. No network or runtime mutation.
 */
import fs from "node:fs";

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => {
  if (!str(v)) return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const add = (issues, code, severity, message, ref = null) =>
  issues.push({ code, severity, message, ...(ref ? { ref } : {}) });

export function evaluate(input = {}, nowValue = Date.now()) {
  const issues = [];
  const policies = arr(input.policies);
  const versions = arr(input.versions);
  const approvals = arr(input.approvals);
  const reviews = arr(input.reviews);
  const mappings = arr(input.mappings);
  const exceptions = arr(input.exceptions);
  const distributions = arr(input.distributions);
  const acknowledgements = arr(input.acknowledgements);
  const controls = new Set(arr(input.controlIds).map(str).filter(Boolean));
  const evidence = new Set(arr(input.evidenceIds).map(str).filter(Boolean));
  const policyIds = new Set();
  const versionIds = new Set();
  const approvalIds = new Set();
  const exceptionIds = new Set();
  const policyById = new Map();
  const versionById = new Map();
  const now = Number.isFinite(Number(nowValue)) ? Number(nowValue) : Date.now();

  for (const p of policies) {
    const id = str(p.id);
    if (!id) { add(issues, "POLICY_ID_MISSING", "ERROR", "Policy has no identifier."); continue; }
    if (policyIds.has(id)) add(issues, "POLICY_ID_DUPLICATE", "ERROR", "Policy identifier is duplicated.", id);
    policyIds.add(id); policyById.set(id, p);
    if (!str(p.title)) add(issues, "POLICY_TITLE_MISSING", "ERROR", "Policy title is missing.", id);
    if (!str(p.scope)) add(issues, "POLICY_SCOPE_MISSING", "ERROR", "Policy scope is missing.", id);
    if (!str(p.owner)) add(issues, "POLICY_OWNER_MISSING", "ERROR", "Accountable policy owner is missing.", id);
    if (!["draft","active","retired","superseded"].includes(str(p.status).toLowerCase()))
      add(issues, "POLICY_STATUS_INVALID", "ERROR", "Policy status must be draft, active, retired or superseded.", id);
    if (p.status === "active" && !str(p.currentVersionId))
      add(issues, "ACTIVE_VERSION_MISSING", "ERROR", "Active policy has no current version reference.", id);
    if (p.status === "superseded" && !str(p.supersededByPolicyId))
      add(issues, "SUPERSESSION_TARGET_MISSING", "ERROR", "Superseded policy has no successor reference.", id);
  }

  for (const v of versions) {
    const id = str(v.id), pid = str(v.policyId);
    if (!id) { add(issues, "VERSION_ID_MISSING", "ERROR", "Policy version has no identifier."); continue; }
    if (versionIds.has(id)) add(issues, "VERSION_ID_DUPLICATE", "ERROR", "Policy version identifier is duplicated.", id);
    versionIds.add(id); versionById.set(id, v);
    if (!policyById.has(pid)) add(issues, "VERSION_POLICY_DANGLING", "ERROR", "Version references an unknown policy.", id);
    const effective = date(v.effectiveAt), expiry = date(v.expiresAt);
    if (!effective) add(issues, "VERSION_EFFECTIVE_DATE_INVALID", "ERROR", "Version effective date is missing or invalid.", id);
    if (v.expiresAt && !expiry) add(issues, "VERSION_EXPIRY_INVALID", "ERROR", "Version expiry date is invalid.", id);
    if (effective && expiry && expiry <= effective) add(issues, "VERSION_DATE_ORDER", "ERROR", "Version expiry must follow its effective date.", id);
    if (str(v.supersedesVersionId) && !versions.some(x => str(x.id) === str(v.supersedesVersionId)))
      add(issues, "VERSION_SUPERSEDES_DANGLING", "ERROR", "Version supersedes an unknown version.", id);
    if (expiry && expiry < now && v.status === "current")
      add(issues, "CURRENT_VERSION_EXPIRED", "ERROR", "Version is marked current after its expiry date.", id);
  }

  for (const p of policies) {
    const id = str(p.id), current = str(p.currentVersionId);
    if (current && (!versionById.has(current) || str(versionById.get(current).policyId) !== id))
      add(issues, "CURRENT_VERSION_MISMATCH", "ERROR", "Current version is missing or belongs to another policy.", id);
    const successor = str(p.supersededByPolicyId);
    if (successor && !policyById.has(successor))
      add(issues, "POLICY_SUCCESSOR_DANGLING", "ERROR", "Supersession target policy does not exist.", id);
  }

  for (const a of approvals) {
    const id = str(a.id), vid = str(a.versionId);
    if (!id) { add(issues, "APPROVAL_ID_MISSING", "ERROR", "Approval record has no identifier."); continue; }
    if (approvalIds.has(id)) add(issues, "APPROVAL_ID_DUPLICATE", "ERROR", "Approval identifier is duplicated.", id);
    approvalIds.add(id);
    if (!versionById.has(vid)) add(issues, "APPROVAL_VERSION_DANGLING", "ERROR", "Approval references an unknown version.", id);
    if (!str(a.approver)) add(issues, "APPROVER_MISSING", "ERROR", "Approval has no named approver.", id);
    if (!date(a.approvedAt)) add(issues, "APPROVAL_DATE_INVALID", "ERROR", "Approval date is missing or invalid.", id);
    if (!str(a.evidenceId) || (evidence.size && !evidence.has(str(a.evidenceId))))
      add(issues, "APPROVAL_EVIDENCE_MISSING", "ERROR", "Approval evidence reference is absent or unresolved.", id);
    if (a.decision !== "approved") add(issues, "APPROVAL_NOT_GRANTED", "REVIEW", "Version does not have an approved decision.", id);
  }

  for (const r of reviews) {
    const id = str(r.id), pid = str(r.policyId), due = date(r.dueAt), completed = date(r.completedAt);
    if (!policyById.has(pid)) add(issues, "REVIEW_POLICY_DANGLING", "ERROR", "Review references an unknown policy.", id || null);
    if (!due) add(issues, "REVIEW_DUE_INVALID", "ERROR", "Review due date is missing or invalid.", id || null);
    if (!str(r.reviewer)) add(issues, "REVIEWER_MISSING", "ERROR", "Review has no assigned reviewer.", id || null);
    if (!completed && due && due < now) add(issues, "REVIEW_OVERDUE", "ERROR", "Policy review is overdue.", id || pid || null);
    if (completed && due && completed > due) add(issues, "REVIEW_COMPLETED_LATE", "REVIEW", "Policy review was completed after its due date.", id || pid || null);
    if (completed && !str(r.outcome)) add(issues, "REVIEW_OUTCOME_MISSING", "ERROR", "Completed review has no recorded outcome.", id || null);
  }

  for (const m of mappings) {
    const id = str(m.id);
    if (!policyById.has(str(m.policyId))) add(issues, "MAPPING_POLICY_DANGLING", "ERROR", "Mapping references an unknown policy.", id || null);
    if (m.targetType === "control" && (!str(m.targetId) || (controls.size && !controls.has(str(m.targetId)))))
      add(issues, "MAPPING_CONTROL_DANGLING", "ERROR", "Policy-to-control mapping target is unresolved.", id || null);
    if (m.targetType === "evidence" && (!str(m.targetId) || (evidence.size && !evidence.has(str(m.targetId)))))
      add(issues, "MAPPING_EVIDENCE_DANGLING", "ERROR", "Policy-to-evidence mapping target is unresolved.", id || null);
    if (!["control","evidence"].includes(str(m.targetType)))
      add(issues, "MAPPING_TYPE_INVALID", "ERROR", "Mapping targetType must be control or evidence.", id || null);
  }

  for (const e of exceptions) {
    const id = str(e.id), expiry = date(e.expiresAt);
    if (!id) { add(issues, "EXCEPTION_ID_MISSING", "ERROR", "Policy exception has no identifier."); continue; }
    if (exceptionIds.has(id)) add(issues, "EXCEPTION_ID_DUPLICATE", "ERROR", "Exception identifier is duplicated.", id);
    exceptionIds.add(id);
    if (!policyById.has(str(e.policyId))) add(issues, "EXCEPTION_POLICY_DANGLING", "ERROR", "Exception references an unknown policy.", id);
    if (!str(e.riskAcceptanceOwner)) add(issues, "RISK_ACCEPTANCE_OWNER_MISSING", "ERROR", "Exception has no risk acceptance owner.", id);
    if (!date(e.approvedAt)) add(issues, "EXCEPTION_APPROVAL_MISSING", "ERROR", "Exception approval date is missing or invalid.", id);
    if (!expiry) add(issues, "EXCEPTION_EXPIRY_MISSING", "ERROR", "Exception expiry is missing or invalid.", id);
    else if (expiry < now && e.status === "active") add(issues, "EXCEPTION_EXPIRED_ACTIVE", "ERROR", "Expired exception remains active.", id);
    if (!str(e.compensatingControl)) add(issues, "COMPENSATING_CONTROL_MISSING", "ERROR", "Exception has no compensating control reference.", id);
  }

  for (const d of distributions) {
    const id = str(d.id);
    if (!versionById.has(str(d.versionId))) add(issues, "DISTRIBUTION_VERSION_DANGLING", "ERROR", "Distribution references an unknown version.", id || null);
    if (!str(d.recipient)) add(issues, "DISTRIBUTION_RECIPIENT_MISSING", "ERROR", "Distribution recipient is missing.", id || null);
    if (!date(d.distributedAt)) add(issues, "DISTRIBUTION_DATE_INVALID", "ERROR", "Distribution date is missing or invalid.", id || null);
  }
  for (const a of acknowledgements) {
    const id = str(a.id);
    if (!distributions.some(d => str(d.id) === str(a.distributionId)))
      add(issues, "ACK_DISTRIBUTION_DANGLING", "ERROR", "Acknowledgement references an unknown distribution.", id || null);
    if (!str(a.recipient)) add(issues, "ACK_RECIPIENT_MISSING", "ERROR", "Acknowledgement recipient is missing.", id || null);
    if (!date(a.acknowledgedAt) && a.status === "acknowledged")
      add(issues, "ACK_DATE_MISSING", "ERROR", "Acknowledged record has no acknowledgement date.", id || null);
  }

  const errors = issues.filter(x => x.severity === "ERROR").length;
  const reviewsCount = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1, readOnly: true, mutated: false,
    status: errors ? "BLOCKED" : reviewsCount ? "REVIEW" : "PASS",
    issues,
    summary: {
      policies: policies.length, versions: versions.length, approvals: approvals.length,
      reviews: reviews.length, mappings: mappings.length, exceptions: exceptions.length,
      distributions: distributions.length, acknowledgements: acknowledgements.length,
      errors, reviewItems: reviewsCount
    }
  };
}

function selfTest() {
  const result = evaluate({policies:[{id:"p1",title:"Continuity",scope:"suppliers",owner:"Owner",status:"active",currentVersionId:"v1"}],
    versions:[{id:"v1",policyId:"p1",effectiveAt:"2026-01-01",status:"current"}],
    approvals:[{id:"a1",versionId:"v1",approver:"Approver",approvedAt:"2026-01-02",evidenceId:"ev1",decision:"approved"}],
    controlIds:[],evidenceIds:[]}, Date.parse("2026-02-01"));
  if (result.status !== "PASS") throw new Error(JSON.stringify(result));
  return result;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { selfTest(); process.stdout.write("PASS self-test\n"); return; }
  const at = args.indexOf("--input");
  if (at < 0 || !args[at+1]) throw new Error("Usage: node phase316-*.mjs --input register.json [--output report.json] | --self-test");
  const input = JSON.parse(fs.readFileSync(args[at+1], "utf8"));
  const report = evaluate(input);
  const out = args.indexOf("--output");
  const json = JSON.stringify(report, null, 2) + "\n";
  if (out >= 0 && args[out+1]) fs.writeFileSync(args[out+1], json);
  else process.stdout.write(json);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (import.meta.url === new URL(process.argv[1], "file:").href) main();

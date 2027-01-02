#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const validDate = v => Number.isFinite(Date.parse(v));
const present = v => typeof v === "string" && v.trim().length > 0;
function issue(list, code, severity, message, ref) { list.push({ code, severity, message, ...(ref ? { ref } : {}) }); }

export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  }
  const people = Array.isArray(input.identities) ? input.identities : [];
  const grants = Array.isArray(input.accessGrants) ? input.accessGrants : [];
  const reviews = Array.isArray(input.accessReviews) ? input.accessReviews : [];
  const serviceAccounts = Array.isArray(input.serviceAccounts) ? input.serviceAccounts : [];
  const sessions = Array.isArray(input.privilegedSessions) ? input.privilegedSessions : [];
  const exceptions = Array.isArray(input.exceptions) ? input.exceptions : [];
  if (!people.length) issue(issues, "IDENTITY_REGISTER_EMPTY", "critical", "No identity records were supplied.");
  const ids = new Set();
  for (const p of people) {
    if (!present(p?.id)) { issue(issues, "IDENTITY_ID_MISSING", "high", "Identity lacks a stable identifier."); continue; }
    if (ids.has(p.id)) issue(issues, "IDENTITY_ID_DUPLICATE", "high", "Identity identifier is duplicated.", p.id);
    ids.add(p.id);
    if (p.status === "terminated" && !validDate(p.terminatedAt)) issue(issues, "TERMINATION_DATE_MISSING", "high", "Terminated identity lacks termination timestamp.", p.id);
  }
  const grantIds = new Set();
  for (const g of grants) {
    if (!present(g?.id)) issue(issues, "GRANT_ID_MISSING", "high", "Access grant lacks a stable identifier.");
    else if (grantIds.has(g.id)) issue(issues, "GRANT_ID_DUPLICATE", "high", "Access grant identifier is duplicated.", g.id);
    else grantIds.add(g.id);
    if (!ids.has(g?.identityId)) issue(issues, "GRANT_IDENTITY_UNKNOWN", "high", "Access grant references an unknown identity.", g?.id);
    if (g?.privileged === true && g?.mfaEnforced !== true) issue(issues, "PRIVILEGED_MFA_MISSING", "critical", "Privileged access is not explicitly protected by MFA.", g?.id);
    if (g?.privileged === true && !present(g?.approvalRef)) issue(issues, "PRIVILEGED_APPROVAL_MISSING", "high", "Privileged grant lacks approval evidence.", g?.id);
    const expiry = Date.parse(g?.expiresAt);
    if (g?.expiresAt && Number.isFinite(expiry) && expiry <= at.getTime() && g?.status === "active") issue(issues, "EXPIRED_GRANT_ACTIVE", "high", "Expired access grant remains active.", g?.id);
    const person = people.find(p => p?.id === g?.identityId);
    if (person?.status === "terminated" && g?.status === "active") issue(issues, "TERMINATED_IDENTITY_ACCESS_ACTIVE", "critical", "Terminated identity retains an active grant.", g?.id);
  }
  for (const r of reviews) {
    if (!present(r?.identityId) || !ids.has(r.identityId)) issue(issues, "REVIEW_IDENTITY_UNKNOWN", "high", "Access review references an unknown identity.", r?.id);
    if (!validDate(r?.reviewedAt)) issue(issues, "ACCESS_REVIEW_DATE_MISSING", "high", "Access review has no valid completion timestamp.", r?.identityId);
    if (!present(r?.reviewer) || r?.reviewer === r?.identityOwner) issue(issues, "ACCESS_REVIEW_INDEPENDENCE", "high", "Reviewer is missing or is the identity owner.", r?.identityId);
    if (r?.outcome !== "approved" && r?.outcome !== "revoked") issue(issues, "ACCESS_REVIEW_OUTCOME_INVALID", "high", "Review outcome must be approved or revoked.", r?.identityId);
    if (r?.outcome === "revoked" && !present(r?.revocationEvidenceRef)) issue(issues, "REVOCATION_EVIDENCE_MISSING", "high", "Revoked access review lacks execution evidence.", r?.identityId);
  }
  const cadence = Number(input.reviewCadenceDays ?? 90);
  for (const p of people) {
    const rs = reviews.filter(r => r?.identityId === p?.id && validDate(r?.reviewedAt));
    if (!rs.length) issue(issues, "ACCESS_REVIEW_MISSING", "high", "Identity has no completed access review.", p?.id);
    else if (rs.every(r => at.getTime() - Date.parse(r.reviewedAt) > cadence * 86400000)) issue(issues, "ACCESS_REVIEW_OVERDUE", "high", "Identity access review is outside the configured cadence.", p?.id);
  }
  for (const s of serviceAccounts) {
    if (!present(s?.id) || !present(s?.owner)) issue(issues, "SERVICE_ACCOUNT_OWNERSHIP_MISSING", "high", "Service account lacks identifier or accountable owner.", s?.id);
    if (s?.interactiveLogin === true) issue(issues, "SERVICE_ACCOUNT_INTERACTIVE_LOGIN", "high", "Service account permits interactive login.", s?.id);
    if (!validDate(s?.credentialRotatedAt)) issue(issues, "SERVICE_CREDENTIAL_ROTATION_MISSING", "high", "Service account credential rotation evidence is missing.", s?.id);
    else if (at.getTime() - Date.parse(s.credentialRotatedAt) > Number(s.rotationCadenceDays ?? 180) * 86400000) issue(issues, "SERVICE_CREDENTIAL_ROTATION_OVERDUE", "high", "Service account credential rotation is overdue.", s?.id);
  }
  for (const s of sessions) {
    if (!present(s?.actorId) || !ids.has(s.actorId)) issue(issues, "PRIVILEGED_SESSION_ACTOR_UNKNOWN", "high", "Privileged session references an unknown actor.", s?.id);
    if (!validDate(s?.startedAt) || !validDate(s?.endedAt)) issue(issues, "PRIVILEGED_SESSION_TIMESTAMPS_MISSING", "high", "Privileged session lacks start or end timestamp.", s?.id);
    else if (Date.parse(s.endedAt) < Date.parse(s.startedAt)) issue(issues, "PRIVILEGED_SESSION_CHRONOLOGY_INVALID", "critical", "Privileged session ends before it starts.", s?.id);
    if (!present(s?.auditEvidenceRef)) issue(issues, "PRIVILEGED_SESSION_AUDIT_GAP", "high", "Privileged session lacks audit evidence reference.", s?.id);
  }
  for (const e of exceptions) {
    if (!present(e?.owner) || !present(e?.approver) || !present(e?.reason)) issue(issues, "ACCESS_EXCEPTION_APPROVAL_INCOMPLETE", "high", "Access exception lacks owner, approver, or rationale.", e?.id);
    if (!validDate(e?.expiresAt)) issue(issues, "ACCESS_EXCEPTION_EXPIRY_MISSING", "high", "Access exception lacks valid expiry.", e?.id);
    else if (Date.parse(e.expiresAt) <= at.getTime()) issue(issues, "ACCESS_EXCEPTION_EXPIRED", "high", "Access exception is expired.", e?.id);
  }
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { identities: people.length, accessGrants: grants.length, accessReviews: reviews.length, serviceAccounts: serviceAccounts.length, privilegedSessions: sessions.length, exceptions: exceptions.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const fixture = {
    identities: [{ id: "u1", status: "active" }],
    accessGrants: [{ id: "g1", identityId: "u1", privileged: true, mfaEnforced: true, approvalRef: "approval/1", status: "active" }],
    accessReviews: [{ id: "r1", identityId: "u1", reviewedAt: "2026-12-31T00:00:00Z", reviewer: "auditor", identityOwner: "owner", outcome: "approved" }]
  };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS") throw new Error("valid fixture failed");
  const bad = evaluate({ identities: [{ id: "u2", status: "terminated", terminatedAt: "2026-12-01T00:00:00Z" }], accessGrants: [{ id: "g2", identityId: "u2", privileged: true, mfaEnforced: false, status: "active" }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "TERMINATED_IDENTITY_ACCESS_ACTIVE")) throw new Error("negative fixture failed");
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
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase272-governance-privileged-identity-access-review-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

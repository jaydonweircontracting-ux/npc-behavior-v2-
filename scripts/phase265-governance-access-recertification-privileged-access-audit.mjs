#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function validDate(v) {
  if (typeof v !== "string" || !DATE.test(v)) return false;
  const d = new Date(v + "T00:00:00.000Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
function add(out, code, severity, grantId, message) {
  out.push({ code, severity, grantId: grantId ?? null, message });
}
export function evaluate(input, now = new Date().toISOString().slice(0, 10)) {
  if (!validDate(now)) throw new Error("now must be a valid YYYY-MM-DD date");
  if (!input || typeof input !== "object" || !Array.isArray(input.accessGrants)) {
    throw new Error("input.accessGrants must be an array");
  }
  const issues = [], ids = new Set(), byPrincipalResource = new Map();
  for (const [index, g] of input.accessGrants.entries()) {
    const id = typeof g?.grantId === "string" && g.grantId.trim() ? g.grantId.trim() : null;
    if (!id) add(issues, "GRANT_ID_MISSING", "high", null, "Access grant has no identifier at index " + index + ".");
    else if (ids.has(id)) add(issues, "GRANT_ID_DUPLICATE", "high", id, "Grant identifier is duplicated.");
    else ids.add(id);
    if (!g || typeof g !== "object") continue;
    if (!g.principalId || !g.resource || !g.role) add(issues, "GRANT_SCOPE_INCOMPLETE", "high", id, "Principal, resource and role are required.");
    if (g.enabled !== false && g.expiresAt != null) {
      if (!validDate(g.expiresAt)) add(issues, "GRANT_EXPIRY_INVALID", "high", id, "expiresAt must be a valid date.");
      else if (g.expiresAt < now) add(issues, "ACTIVE_GRANT_EXPIRED", "high", id, "Grant is enabled beyond its expiry date.");
    }
    if (g.enabled !== false && !validDate(g.reviewDueDate)) {
      add(issues, "ACCESS_REVIEW_DATE_MISSING", "medium", id, "Enabled grants require a valid reviewDueDate.");
    } else if (g.enabled !== false && g.reviewDueDate < now) {
      add(issues, "ACCESS_REVIEW_OVERDUE", "high", id, "Enabled grant has passed its review due date.");
    }
    if (g.lastReviewedAt != null && !validDate(g.lastReviewedAt)) {
      add(issues, "LAST_REVIEW_DATE_INVALID", "medium", id, "lastReviewedAt must be a valid date when supplied.");
    }
    if (g.lastReviewedAt && g.grantedAt && validDate(g.lastReviewedAt) && validDate(g.grantedAt) && g.lastReviewedAt < g.grantedAt) {
      add(issues, "REVIEW_PRECEDES_GRANT", "medium", id, "Last review date precedes grant date.");
    }
    if (g.enabled !== false && !g.lastReviewedAt) add(issues, "ACCESS_REVIEW_MISSING", "high", id, "Enabled grant has no recorded review.");
    if (g.reviewerId && g.reviewerId === g.principalId) add(issues, "SELF_REVIEW", "high", id, "Access holder is recorded as their own reviewer.");
    if (g.privileged === true) {
      if (!g.approverId || g.approverId === g.principalId) add(issues, "PRIVILEGED_APPROVAL_INVALID", "critical", id, "Privileged grant requires a distinct recorded approver.");
      if (g.mfaRequired !== true) add(issues, "PRIVILEGED_MFA_NOT_REQUIRED", "high", id, "Privileged grant must require MFA.");
      if (!validDate(g.expiresAt)) add(issues, "PRIVILEGED_EXPIRY_MISSING", "high", id, "Privileged grant requires a valid expiry date.");
      if (g.enabled !== false && !g.justification) add(issues, "PRIVILEGED_JUSTIFICATION_MISSING", "medium", id, "Enabled privileged grant lacks a business justification.");
    }
    if (g.enabled !== false && g.principalId && g.resource && g.role) {
      const key = g.principalId + "\u0000" + g.resource;
      if (!byPrincipalResource.has(key)) byPrincipalResource.set(key, []);
      byPrincipalResource.get(key).push(g);
    }
  }
  const pairs = Array.isArray(input.policy?.conflictingRolePairs) ? input.policy.conflictingRolePairs : [];
  for (const [key, grants] of byPrincipalResource) {
    for (let i = 0; i < grants.length; i++) for (let j = i + 1; j < grants.length; j++) {
      const a = grants[i], b = grants[j];
      const conflict = pairs.some(p => Array.isArray(p) && p.length === 2 &&
        ((p[0] === a.role && p[1] === b.role) || (p[1] === a.role && p[0] === b.role)));
      if (!conflict) continue;
      const exception = (Array.isArray(input.exceptions) ? input.exceptions : []).find(e =>
        e?.principalId === a.principalId && e?.resource === a.resource &&
        Array.isArray(e.roles) && e.roles.includes(a.role) && e.roles.includes(b.role));
      const validException = exception && exception.approvedBy && exception.approvedBy !== a.principalId &&
        exception.rationale && validDate(exception.expiresAt) && exception.expiresAt >= now;
      if (!validException) add(issues, "SEGREGATION_OF_DUTIES_CONFLICT", "critical", a.grantId,
        "Conflicting roles are simultaneously enabled for one principal and resource without a current approved exception.");
    }
  }
  const counts = issues.reduce((a, x) => (a[x.severity] = (a[x.severity] || 0) + 1, a), {});
  const blocked = issues.some(x => x.severity === "critical" || x.severity === "high");
  return { schemaVersion: 1, readOnly: true, mutated: false,
    status: blocked ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    evaluatedAt: now, grantsEvaluated: input.accessGrants.length,
    issueCount: issues.length, severityCounts: counts, issues };
}
function selfTest() {
  const clean = { accessGrants: [{
    grantId: "G-1", principalId: "user-1", resource: "repo", role: "reader",
    enabled: true, grantedAt: "2026-01-01", lastReviewedAt: "2026-12-01",
    reviewDueDate: "2027-02-01", reviewerId: "manager-1"
  }] };
  const unsafe = { policy: { conflictingRolePairs: [["admin", "approver"]] }, accessGrants: [{
    grantId: "G-2", principalId: "user-2", resource: "ledger", role: "admin",
    enabled: true, privileged: true, mfaRequired: false, grantedAt: "2026-01-01",
    reviewDueDate: "2026-12-01", reviewerId: "user-2"
  }, {
    grantId: "G-3", principalId: "user-2", resource: "ledger", role: "approver",
    enabled: true, grantedAt: "2026-01-01", lastReviewedAt: "2026-12-01",
    reviewDueDate: "2027-02-01", reviewerId: "manager-2"
  }] };
  const a = evaluate(clean, "2027-01-01"), b = evaluate(unsafe, "2027-01-01");
  if (a.status !== "PASS" || b.status !== "BLOCKED" ||
      !b.issues.some(x => x.code === "SEGREGATION_OF_DUTIES_CONFLICT")) throw new Error("Self-test failed.");
  return { status: "PASS", cases: 2 };
}
function confinedFile(arg) {
  const resolved = path.resolve(ROOT, arg);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root.");
  return resolved;
}
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
else {
  const args = process.argv.slice(2), i = args.indexOf("--input"), o = args.indexOf("--output");
  if (i < 0 || !args[i + 1]) {
    process.stderr.write("Usage: node scripts/phase265-governance-access-recertification-privileged-access-audit.mjs --input <access-register.json> [--output <report.json>]\n");
    process.exit(2);
  }
  try {
    const report = evaluate(JSON.parse(fs.readFileSync(confinedFile(args[i + 1]), "utf8")));
    const json = JSON.stringify(report, null, 2) + "\n";
    if (o >= 0 && args[o + 1]) fs.writeFileSync(confinedFile(args[o + 1]), json);
    else process.stdout.write(json);
    if (report.status === "BLOCKED") process.exitCode = 1;
  } catch (e) { process.stderr.write(String(e?.message || e) + "\n"); process.exitCode = 2; }
}
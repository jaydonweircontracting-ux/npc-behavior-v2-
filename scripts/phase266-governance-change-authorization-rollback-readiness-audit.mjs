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
function add(issues, code, severity, changeId, message) {
  issues.push({ code, severity, changeId: changeId ?? null, message });
}
export function evaluate(input, now = new Date().toISOString().slice(0, 10)) {
  if (!validDate(now)) throw new Error("now must be a valid YYYY-MM-DD date");
  if (!input || typeof input !== "object" || !Array.isArray(input.changes)) throw new Error("input.changes must be an array");
  const issues = [], ids = new Set();
  const retrospectiveDays = Number.isInteger(input.policy?.emergencyRetrospectiveDays) && input.policy.emergencyRetrospectiveDays >= 0
    ? input.policy.emergencyRetrospectiveDays : 2;
  for (const [index, c] of input.changes.entries()) {
    const id = typeof c?.changeId === "string" && c.changeId.trim() ? c.changeId.trim() : null;
    if (!id) add(issues, "CHANGE_ID_MISSING", "high", null, "Change record at index " + index + " has no identifier.");
    else if (ids.has(id)) add(issues, "CHANGE_ID_DUPLICATE", "high", id, "Change identifier is duplicated.");
    else ids.add(id);
    if (!c || typeof c !== "object") continue;
    if (!c.requestedBy || !c.changeType || !c.riskLevel || !c.affectedServices) {
      add(issues, "CHANGE_SCOPE_INCOMPLETE", "high", id, "Requester, change type, risk level and affected services are required.");
    }
    const deployed = ["implemented", "completed", "deployed"].includes(c.status);
    const emergency = c.emergency === true;
    if (deployed) {
      if (!c.approvedBy || !validDate(c.approvedAt)) add(issues, "CHANGE_APPROVAL_MISSING", "critical", id, "Implemented change lacks a recorded approver and approval date.");
      if (c.approvedBy && c.requestedBy && c.approvedBy === c.requestedBy) add(issues, "CHANGE_SELF_APPROVAL", "critical", id, "Requester and approver are the same person.");
      if (!validDate(c.scheduledAt) || !validDate(c.implementedAt)) add(issues, "CHANGE_TIMELINE_INCOMPLETE", "high", id, "Implemented change requires valid scheduledAt and implementedAt dates.");
      if (validDate(c.approvedAt) && validDate(c.implementedAt) && c.approvedAt > c.implementedAt && !emergency) {
        add(issues, "CHANGE_IMPLEMENTED_BEFORE_APPROVAL", "critical", id, "Non-emergency change was implemented before approval.");
      }
      if (!c.testing?.plan || !c.testing?.evidence || !["pass", "passed"].includes(String(c.testing?.outcome || "").toLowerCase())) {
        add(issues, "PRE_DEPLOYMENT_TEST_EVIDENCE_INCOMPLETE", "high", id, "Implemented change requires a test plan, evidence reference and passing outcome.");
      }
      if (!c.rollback?.plan || !c.rollback?.owner || !c.rollback?.evidence || !validDate(c.rollback?.testedAt)) {
        add(issues, "ROLLBACK_READINESS_INCOMPLETE", "high", id, "Implemented change requires rollback plan, owner, test date and evidence reference.");
      }
      if (!c.communication?.audience || !c.communication?.evidence) {
        add(issues, "CHANGE_COMMUNICATION_EVIDENCE_MISSING", "medium", id, "Implemented change lacks communication audience or evidence reference.");
      }
      if (!c.postImplementationReview?.owner || !validDate(c.postImplementationReview?.dueDate)) {
        add(issues, "POST_IMPLEMENTATION_REVIEW_UNSCHEDULED", "medium", id, "Post-implementation review owner and due date are required.");
      }
    }
    if (emergency && deployed) {
      if (!validDate(c.retrospective?.approvedAt) || !c.retrospective?.reviewer || !c.retrospective?.evidence) {
        add(issues, "EMERGENCY_RETROSPECTIVE_MISSING", "high", id, "Emergency change requires retrospective approval/review date, reviewer and evidence.");
      } else if (validDate(c.implementedAt)) {
        const elapsed = (Date.parse(c.retrospective.approvedAt + "T00:00:00Z") - Date.parse(c.implementedAt + "T00:00:00Z")) / 86400000;
        if (elapsed < 0 || elapsed > retrospectiveDays) add(issues, "EMERGENCY_RETROSPECTIVE_LATE", "high", id, "Emergency retrospective falls outside the configured completion window.");
      }
    }
    if (c.status && !["proposed", "approved", "scheduled", "implemented", "completed", "deployed", "rejected", "cancelled"].includes(c.status)) {
      add(issues, "CHANGE_STATUS_UNKNOWN", "medium", id, "Change status is not in the supported lifecycle set.");
    }
  }
  const counts = issues.reduce((a, x) => (a[x.severity] = (a[x.severity] || 0) + 1, a), {});
  const blocked = issues.some(x => x.severity === "critical" || x.severity === "high");
  return { schemaVersion: 1, readOnly: true, mutated: false,
    status: blocked ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    evaluatedAt: now, changesEvaluated: input.changes.length,
    issueCount: issues.length, severityCounts: counts, issues };
}
function selfTest() {
  const clean = { changes: [{
    changeId: "CH-1", requestedBy: "engineer", changeType: "routine", riskLevel: "low",
    affectedServices: ["web"], status: "implemented", approvedBy: "manager", approvedAt: "2026-12-01",
    scheduledAt: "2026-12-02", implementedAt: "2026-12-02",
    testing: { plan: "smoke", evidence: "TEST-1", outcome: "passed" },
    rollback: { plan: "restore", owner: "operator", testedAt: "2026-12-01", evidence: "RB-1" },
    communication: { audience: "users", evidence: "COM-1" },
    postImplementationReview: { owner: "reviewer", dueDate: "2027-01-05" }
  }] };
  const bad = { changes: [{
    changeId: "CH-2", requestedBy: "same", changeType: "production", riskLevel: "high",
    affectedServices: ["api"], status: "deployed", approvedBy: "same", approvedAt: "2026-12-05",
    scheduledAt: "2026-12-06", implementedAt: "2026-12-04"
  }] };
  const a = evaluate(clean, "2027-01-01"), b = evaluate(bad, "2027-01-01");
  if (a.status !== "PASS" || b.status !== "BLOCKED" ||
      !b.issues.some(x => x.code === "CHANGE_SELF_APPROVAL")) throw new Error("Self-test failed.");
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
    process.stderr.write("Usage: node scripts/phase266-governance-change-authorization-rollback-readiness-audit.mjs --input <change-register.json> [--output <report.json>]\n");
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
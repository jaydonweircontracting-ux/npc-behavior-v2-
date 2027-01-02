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
function add(issues, code, severity, planId, message) {
  issues.push({ code, severity, planId: planId ?? null, message });
}
function positiveNumber(v) {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}
export function evaluate(input, now = new Date().toISOString().slice(0, 10)) {
  if (!validDate(now)) throw new Error("now must be a valid YYYY-MM-DD date");
  if (!input || typeof input !== "object" || !Array.isArray(input.plans)) {
    throw new Error("input.plans must be an array");
  }
  const issues = [], ids = new Set();
  for (const [index, p] of input.plans.entries()) {
    const id = typeof p?.planId === "string" && p.planId.trim() ? p.planId.trim() : null;
    if (!id) add(issues, "PLAN_ID_MISSING", "high", null, "Recovery plan at index " + index + " has no identifier.");
    else if (ids.has(id)) add(issues, "PLAN_ID_DUPLICATE", "high", id, "Recovery plan identifier is duplicated.");
    else ids.add(id);
    if (!p || typeof p !== "object") continue;
    const critical = ["critical", "high"].includes(String(p.criticality || "").toLowerCase());
    if (!p.service || !p.owner || !p.criticality) add(issues, "PLAN_SCOPE_INCOMPLETE", "high", id, "Service, accountable owner and criticality are required.");
    const objectives = p.objectives || {};
    if (!positiveNumber(objectives.rtoHours) || !positiveNumber(objectives.rpoHours)) {
      add(issues, "RECOVERY_OBJECTIVES_MISSING", "high", id, "Non-negative numeric RTO and RPO objectives are required.");
    }
    if (!p.dependencies || !Array.isArray(p.dependencies) || p.dependencies.length === 0) {
      add(issues, "DEPENDENCY_REGISTER_MISSING", critical ? "high" : "medium", id, "Dependency register is missing or empty; confirm whether dependencies were assessed.");
    }
    const backup = p.backup || {};
    if (backup.required !== false) {
      if (!backup.evidence || !validDate(backup.lastVerifiedAt)) {
        add(issues, "BACKUP_VERIFICATION_MISSING", critical ? "high" : "medium", id, "Backup evidence and a valid lastVerifiedAt date are required.");
      } else if (backup.maxAgeDays != null && Number.isInteger(backup.maxAgeDays) && backup.maxAgeDays >= 0) {
        const age = (Date.parse(now + "T00:00:00Z") - Date.parse(backup.lastVerifiedAt + "T00:00:00Z")) / 86400000;
        if (age > backup.maxAgeDays) add(issues, "BACKUP_VERIFICATION_STALE", critical ? "high" : "medium", id, "Backup verification is older than the configured maximum age.");
      }
    }
    const restore = p.restoreTest || {};
    if (!restore.evidence || !validDate(restore.testedAt) || !["pass", "passed"].includes(String(restore.outcome || "").toLowerCase())) {
      add(issues, "RESTORE_TEST_INCOMPLETE", critical ? "high" : "medium", id, "Successful restoration test requires date, evidence and passing outcome.");
    }
    if (restore.maxAgeDays != null && Number.isInteger(restore.maxAgeDays) && restore.maxAgeDays >= 0 && validDate(restore.testedAt)) {
      const age = (Date.parse(now + "T00:00:00Z") - Date.parse(restore.testedAt + "T00:00:00Z")) / 86400000;
      if (age > restore.maxAgeDays) add(issues, "RESTORE_TEST_STALE", critical ? "high" : "medium", id, "Restoration test is older than the configured maximum age.");
    }
    if (positiveNumber(objectives.rtoHours) && positiveNumber(restore.actualRecoveryHours) && restore.actualRecoveryHours > objectives.rtoHours) {
      add(issues, "RTO_OBJECTIVE_NOT_MET", critical ? "high" : "medium", id, "Recorded recovery duration exceeds the stated RTO.");
    }
    if (positiveNumber(objectives.rpoHours) && positiveNumber(restore.actualDataLossHours) && restore.actualDataLossHours > objectives.rpoHours) {
      add(issues, "RPO_OBJECTIVE_NOT_MET", critical ? "high" : "medium", id, "Recorded data-loss window exceeds the stated RPO.");
    }
    const exercise = p.exercise || {};
    if (!exercise.evidence || !validDate(exercise.lastExercisedAt) || !exercise.scenario) {
      add(issues, "DISASTER_EXERCISE_INCOMPLETE", critical ? "high" : "medium", id, "Exercise requires scenario, date and evidence reference.");
    }
    if (exercise.maxAgeDays != null && Number.isInteger(exercise.maxAgeDays) && exercise.maxAgeDays >= 0 && validDate(exercise.lastExercisedAt)) {
      const age = (Date.parse(now + "T00:00:00Z") - Date.parse(exercise.lastExercisedAt + "T00:00:00Z")) / 86400000;
      if (age > exercise.maxAgeDays) add(issues, "DISASTER_EXERCISE_STALE", critical ? "high" : "medium", id, "Disaster recovery exercise is older than the configured maximum age.");
    }
    if (!p.alternateLocation || !p.recoveryOwner || !p.communicationPlan?.evidence) {
      add(issues, "RECOVERY_ARRANGEMENTS_INCOMPLETE", critical ? "high" : "medium", id, "Alternate recovery location, recovery owner and communication-plan evidence are required.");
    }
    if (Array.isArray(p.correctiveActions)) {
      for (const action of p.correctiveActions) {
        if (!action?.actionId || !action?.owner || !validDate(action?.dueDate)) {
          add(issues, "CORRECTIVE_ACTION_TRACEABILITY_INCOMPLETE", "medium", id, "Each continuity corrective action requires an ID, owner and valid due date.");
        } else if (action.status !== "closed" && action.dueDate < now) {
          add(issues, "CORRECTIVE_ACTION_OVERDUE", critical ? "high" : "medium", id, "An open continuity corrective action is overdue.");
        }
      }
    } else if (p.correctiveActions != null) {
      add(issues, "CORRECTIVE_ACTION_REGISTER_INVALID", "medium", id, "correctiveActions must be an array when supplied.");
    }
    if (p.status && !["draft", "approved", "active", "under_review", "retired"].includes(p.status)) {
      add(issues, "PLAN_STATUS_UNKNOWN", "medium", id, "Recovery plan status is not in the supported lifecycle set.");
    }
  }
  const counts = issues.reduce((a, x) => (a[x.severity] = (a[x.severity] || 0) + 1, a), {});
  const blocked = issues.some(x => x.severity === "critical" || x.severity === "high");
  return { schemaVersion: 1, readOnly: true, mutated: false,
    status: blocked ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    evaluatedAt: now, plansEvaluated: input.plans.length,
    issueCount: issues.length, severityCounts: counts, issues };
}
function selfTest() {
  const clean = { plans: [{
    planId: "BC-1", service: "identity", owner: "ops-owner", criticality: "critical", status: "active",
    objectives: { rtoHours: 4, rpoHours: 1 }, dependencies: ["database"],
    backup: { evidence: "BKP-1", lastVerifiedAt: "2026-12-20", maxAgeDays: 30 },
    restoreTest: { evidence: "RST-1", testedAt: "2026-12-15", outcome: "passed", actualRecoveryHours: 2, actualDataLossHours: 0.5, maxAgeDays: 90 },
    exercise: { evidence: "EX-1", lastExercisedAt: "2026-11-01", scenario: "regional outage", maxAgeDays: 180 },
    alternateLocation: "region-b", recoveryOwner: "recovery-lead", communicationPlan: { evidence: "COM-1" },
    correctiveActions: []
  }] };
  const bad = { plans: [{
    planId: "BC-2", service: "payments", owner: "owner", criticality: "critical",
    objectives: { rtoHours: 2, rpoHours: 1 }, dependencies: ["database"],
    backup: { evidence: "BKP-2", lastVerifiedAt: "2026-01-01", maxAgeDays: 30 },
    restoreTest: { evidence: "RST-2", testedAt: "2026-01-01", outcome: "failed", actualRecoveryHours: 8 },
    exercise: { evidence: "EX-2", lastExercisedAt: "2026-01-01", scenario: "outage", maxAgeDays: 30 }
  }] };
  const a = evaluate(clean, "2027-01-01"), b = evaluate(bad, "2027-01-01");
  if (a.status !== "PASS" || b.status !== "BLOCKED" ||
      !b.issues.some(x => x.code === "RTO_OBJECTIVE_NOT_MET") ||
      !b.issues.some(x => x.code === "BACKUP_VERIFICATION_STALE")) throw new Error("Self-test failed.");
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
    process.stderr.write("Usage: node scripts/phase268-governance-business-continuity-disaster-recovery-audit.mjs --input <continuity-register.json> [--output <report.json>]\n");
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
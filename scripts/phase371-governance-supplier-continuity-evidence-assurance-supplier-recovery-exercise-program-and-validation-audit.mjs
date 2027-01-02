#!/usr/bin/env node
/**
 * Phase 371 — Supplier Recovery Exercise Program and Validation
 * Read-only metadata audit. It does not execute exercises or validate evidence contents.
 */
import fs from "node:fs";

const asArray = value => Array.isArray(value) ? value : [];
const text = value => typeof value === "string" ? value.trim() : "";
const date = value => {
  if (!text(value)) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
};
const add = (issues, severity, code, path, message) =>
  issues.push({ severity, code, path, message });

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new Error("nowValue must be a valid date");
  const issues = [];
  const suppliers = asArray(input?.suppliers);
  if (!suppliers.length) add(issues, "REVIEW", "NO_SUPPLIERS", "suppliers", "No supplier exercise records were supplied.");

  suppliers.forEach((s, i) => {
    const p = `suppliers[${i}]`;
    if (!text(s?.supplierId)) add(issues, "BLOCKER", "SUPPLIER_ID_MISSING", p, "Supplier identifier is required.");
    if (!text(s?.criticality)) add(issues, "REVIEW", "CRITICALITY_MISSING", p, "Supplier criticality is not classified.");
    const exercises = asArray(s?.exercises);
    if (!exercises.length) add(issues, "REVIEW", "EXERCISE_MISSING", p + ".exercises", "No recovery exercise is recorded.");

    exercises.forEach((e, j) => {
      const q = `${p}.exercises[${j}]`;
      if (!text(e?.exerciseId)) add(issues, "BLOCKER", "EXERCISE_ID_MISSING", q, "Exercise identifier is required.");
      if (!text(e?.scenario)) add(issues, "REVIEW", "SCENARIO_MISSING", q, "Scenario and disruption assumptions are not described.");
      if (!date(e?.plannedDate) && !date(e?.completedDate)) add(issues, "REVIEW", "EXERCISE_DATE_MISSING", q, "A planned or completed date is required.");
      if (date(e?.plannedDate) && date(e?.plannedDate) < now && !date(e?.completedDate))
        add(issues, "BLOCKER", "EXERCISE_OVERDUE", q, "Planned exercise date has passed without a completion date.");
      if (date(e?.completedDate) && date(e?.completedDate) > now)
        add(issues, "REVIEW", "COMPLETION_IN_FUTURE", q, "Completion date is in the future.");

      if (!asArray(e?.participants).length) add(issues, "REVIEW", "PARTICIPANTS_MISSING", q + ".participants", "Supplier and internal participant roles are not recorded.");
      if (!asArray(e?.objectives).length) add(issues, "REVIEW", "OBJECTIVES_MISSING", q + ".objectives", "Exercise objectives and success criteria are missing.");
      if (!text(e?.scope)) add(issues, "REVIEW", "SCOPE_MISSING", q, "Systems, services, locations, or dependencies in scope are not identified.");

      const targets = asArray(e?.recoveryTargets);
      if (!targets.length) add(issues, "REVIEW", "RECOVERY_TARGETS_MISSING", q + ".recoveryTargets", "RTO/RPO targets are not linked to the exercise.");
      targets.forEach((t, k) => {
        if (!text(t?.dependency) || t?.rtoMinutes == null || t?.rpoMinutes == null)
          add(issues, "REVIEW", "RECOVERY_TARGET_INCOMPLETE", `${q}.recoveryTargets[${k}]`, "Dependency, RTO minutes, and RPO minutes should be recorded.");
        for (const field of ["rtoMinutes", "rpoMinutes"]) {
          if (t?.[field] != null && (!Number.isFinite(Number(t[field])) || Number(t[field]) < 0))
            add(issues, "BLOCKER", "RECOVERY_TARGET_INVALID", `${q}.recoveryTargets[${k}].${field}`, "Recovery target must be a non-negative number.");
        }
      });

      if (!asArray(e?.observedResults).length) add(issues, "REVIEW", "OBSERVED_RESULTS_MISSING", q + ".observedResults", "Measured recovery outcomes are not recorded.");
      if (!asArray(e?.evidenceRefs).length) add(issues, "REVIEW", "EVIDENCE_REFERENCES_MISSING", q + ".evidenceRefs", "Evidence references are missing.");
      if (e?.result === "PASS" && asArray(e?.findings).some(f => f?.severity === "BLOCKER"))
        add(issues, "BLOCKER", "PASS_WITH_BLOCKER_FINDING", q, "Exercise is marked PASS while a blocker finding remains.");

      asArray(e?.findings).forEach((f, k) => {
        const r = `${q}.findings[${k}]`;
        if (!text(f?.findingId) || !text(f?.description))
          add(issues, "REVIEW", "FINDING_INCOMPLETE", r, "Finding identifier and description are required.");
        if (!text(f?.owner) || !date(f?.dueDate))
          add(issues, "REVIEW", "FINDING_ACTION_UNASSIGNED", r, "Finding needs an accountable owner and due date.");
        if (f?.status !== "CLOSED" && date(f?.dueDate) && date(f?.dueDate) < now)
          add(issues, "BLOCKER", "FINDING_OVERDUE", r, "Open finding is past its due date.");
        if (f?.status === "CLOSED" && !text(f?.closureEvidenceRef))
          add(issues, "REVIEW", "CLOSURE_EVIDENCE_MISSING", r, "Closed finding lacks a closure evidence reference.");
        if (f?.requiresRetest === true && f?.retestStatus !== "PASSED")
          add(issues, "REVIEW", "RETEST_NOT_PASSED", r, "Required independent retest is not recorded as passed.");
      });
    });
  });

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const status = blockers ? "BLOCKED" : issues.length ? "REVIEW" : "PASS";
  return {
    schemaVersion: 1, phase: 371, audit: "supplier-recovery-exercise-program-and-validation",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(),
    status, issues,
    summary: { suppliers: suppliers.length, exercises: suppliers.reduce((n, s) => n + asArray(s.exercises).length, 0),
      blockers, reviews: issues.length - blockers }
  };
}

function selfTest() {
  const good = { suppliers: [{ supplierId: "S-1", criticality: "critical", exercises: [{
    exerciseId: "EX-1", scenario: "Primary hosting region unavailable", scope: "Production hosting",
    plannedDate: "2027-01-01", completedDate: "2027-01-01", participants: [{ role: "supplier recovery lead" }],
    objectives: [{ name: "Restore service", criterion: "Within target" }],
    recoveryTargets: [{ dependency: "hosting", rtoMinutes: 240, rpoMinutes: 30 }],
    observedResults: [{ dependency: "hosting", actualRtoMinutes: 180, actualRpoMinutes: 10 }],
    evidenceRefs: ["evidence://exercise-1"], result: "PASS", findings: []
  }] }] };
  if (evaluate(good).status !== "PASS") throw new Error("valid fixture should PASS");
  const bad = { suppliers: [{ supplierId: "S-2", exercises: [{ exerciseId: "EX-2", plannedDate: "2026-12-01" }] }] };
  if (evaluate(bad).status !== "BLOCKED") throw new Error("overdue incomplete fixture should be BLOCKED");
  return { validFixture: "PASS", overdueFixture: "BLOCKED" };
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else {
  const arg = process.argv.indexOf("--input");
  if (arg < 0 || !process.argv[arg + 1]) {
    console.error("Usage: node phase371-...mjs --input register.json [--output report.json] [--self-test]");
    process.exit(2);
  }
  const input = JSON.parse(fs.readFileSync(process.argv[arg + 1], "utf8"));
  const report = evaluate(input);
  const out = JSON.stringify(report, null, 2) + "\n";
  const outputArg = process.argv.indexOf("--output");
  if (outputArg >= 0 && process.argv[outputArg + 1]) fs.writeFileSync(process.argv[outputArg + 1], out);
  else process.stdout.write(out);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}

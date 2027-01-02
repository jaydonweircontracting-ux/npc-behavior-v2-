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
function add(issues, code, severity, incidentId, message) {
  issues.push({ code, severity, incidentId: incidentId ?? null, message });
}
function elapsedDays(a, b) {
  return (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000;
}
export function evaluate(input, now = new Date().toISOString().slice(0, 10)) {
  if (!validDate(now)) throw new Error("now must be a valid YYYY-MM-DD date");
  if (!input || typeof input !== "object" || !Array.isArray(input.incidents)) throw new Error("input.incidents must be an array");
  const issues = [], ids = new Set();
  for (const [index, x] of input.incidents.entries()) {
    const id = typeof x?.incidentId === "string" && x.incidentId.trim() ? x.incidentId.trim() : null;
    if (!id) add(issues, "INCIDENT_ID_MISSING", "high", null, "Incident at index " + index + " has no identifier.");
    else if (ids.has(id)) add(issues, "INCIDENT_ID_DUPLICATE", "high", id, "Incident identifier is duplicated.");
    else ids.add(id);
    if (!x || typeof x !== "object") continue;
    const severe = ["critical", "high", "sev1", "sev2"].includes(String(x.severity || "").toLowerCase());
    if (!x.reportedBy || !x.category || !x.severity || !x.affectedAssets) {
      add(issues, "INCIDENT_INTAKE_INCOMPLETE", "high", id, "Reporter, category, severity and affected assets are required.");
    }
    if (!validDate(x.detectedAt) || !validDate(x.reportedAt)) {
      add(issues, "INCIDENT_TIMELINE_INCOMPLETE", "high", id, "Valid detectedAt and reportedAt dates are required.");
    } else if (x.reportedAt < x.detectedAt) {
      add(issues, "INCIDENT_REPORT_PRECEDES_DETECTION", "high", id, "Reported date precedes detection date.");
    }
    if (x.status && !["open", "triaged", "contained", "eradicated", "recovered", "closed"].includes(x.status)) {
      add(issues, "INCIDENT_STATUS_UNKNOWN", "medium", id, "Incident status is not in the supported lifecycle set.");
    }
    if (["contained", "eradicated", "recovered", "closed"].includes(x.status) && (!x.containment?.owner || !validDate(x.containment?.at) || !x.containment?.evidence)) {
      add(issues, "CONTAINMENT_EVIDENCE_INCOMPLETE", severe ? "high" : "medium", id, "Progressed incident requires containment owner, date and evidence reference.");
    }
    if (["eradicated", "recovered", "closed"].includes(x.status) && (!x.eradication?.evidence || !validDate(x.eradication?.completedAt))) {
      add(issues, "ERADICATION_EVIDENCE_INCOMPLETE", severe ? "high" : "medium", id, "Eradication requires completion date and evidence reference.");
    }
    if (["recovered", "closed"].includes(x.status) && (!x.recovery?.owner || !validDate(x.recovery?.completedAt) || !x.recovery?.validationEvidence)) {
      add(issues, "RECOVERY_VALIDATION_INCOMPLETE", severe ? "high" : "medium", id, "Recovery requires owner, completion date and validation evidence.");
    }
    if (severe && x.status !== "closed") {
      if (!x.incidentLead || !x.escalation?.evidence) add(issues, "SEVERE_INCIDENT_ESCALATION_MISSING", "high", id, "Severe incident requires an incident lead and escalation evidence.");
      if (!x.externalNotification?.assessment) add(issues, "NOTIFICATION_ASSESSMENT_MISSING", "high", id, "Severe incident requires a documented external/regulatory notification assessment, including a reason if not applicable.");
    }
    const review = x.postIncidentReview || {};
    if (x.status === "closed") {
      if (!review.owner || !validDate(review.completedAt) || !review.evidence) {
        add(issues, "POST_INCIDENT_REVIEW_MISSING", severe ? "high" : "medium", id, "Closed incident requires post-incident review owner, completion date and evidence.");
      }
      if (!Array.isArray(x.correctiveActions)) {
        add(issues, "INCIDENT_ACTION_REGISTER_MISSING", "medium", id, "Closed incident requires a corrective-action register, including an empty array when none are identified.");
      }
    }
    if (Array.isArray(x.correctiveActions)) {
      for (const action of x.correctiveActions) {
        if (!action?.actionId || !action?.owner || !validDate(action?.dueDate)) {
          add(issues, "INCIDENT_ACTION_TRACEABILITY_INCOMPLETE", "medium", id, "Each corrective action requires an ID, owner and valid due date.");
        } else if (action.status !== "closed" && action.dueDate < now) {
          add(issues, "INCIDENT_ACTION_OVERDUE", severe ? "high" : "medium", id, "Open incident corrective action is overdue.");
        }
      }
    }
    const sla = input.policy?.reportingSlaHours;
    if (Number.isFinite(sla) && sla >= 0 && validDate(x.detectedAt) && validDate(x.reportedAt)) {
      const actualHours = elapsedDays(x.detectedAt, x.reportedAt) * 24;
      if (actualHours > sla) add(issues, "INCIDENT_REPORTING_SLA_BREACH", severe ? "high" : "medium", id, "Incident report time exceeds the configured reporting SLA.");
    }
  }
  const counts = issues.reduce((a, x) => (a[x.severity] = (a[x.severity] || 0) + 1, a), {});
  const blocked = issues.some(x => x.severity === "critical" || x.severity === "high");
  return { schemaVersion: 1, readOnly: true, mutated: false,
    status: blocked ? "BLOCKED" : issues.length ? "REVIEW" : "PASS",
    evaluatedAt: now, incidentsEvaluated: input.incidents.length,
    issueCount: issues.length, severityCounts: counts, issues };
}
function selfTest() {
  const clean = { policy: { reportingSlaHours: 24 }, incidents: [{
    incidentId: "INC-1", reportedBy: "analyst", category: "availability", severity: "medium",
    affectedAssets: ["service-a"], detectedAt: "2026-12-01", reportedAt: "2026-12-01",
    status: "closed", containment: { owner: "ops", at: "2026-12-01", evidence: "C-1" },
    eradication: { completedAt: "2026-12-02", evidence: "E-1" },
    recovery: { owner: "ops", completedAt: "2026-12-03", validationEvidence: "R-1" },
    postIncidentReview: { owner: "reviewer", completedAt: "2026-12-05", evidence: "PIR-1" },
    correctiveActions: []
  }] };
  const bad = { incidents: [{
    incidentId: "INC-2", reportedBy: "analyst", category: "security", severity: "critical",
    affectedAssets: ["identity"], detectedAt: "2026-12-01", reportedAt: "2026-12-02", status: "open"
  }] };
  const a = evaluate(clean, "2027-01-01"), b = evaluate(bad, "2027-01-01");
  if (a.status !== "PASS" || b.status !== "BLOCKED" ||
      !b.issues.some(x => x.code === "NOTIFICATION_ASSESSMENT_MISSING")) throw new Error("Self-test failed.");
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
    process.stderr.write("Usage: node scripts/phase269-governance-security-incident-response-lessons-audit.mjs --input <incident-register.json> [--output <report.json>]\n");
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
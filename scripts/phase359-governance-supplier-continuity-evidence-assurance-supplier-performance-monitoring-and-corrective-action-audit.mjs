#!/usr/bin/env node
/**
 * Phase 359 — Supplier performance monitoring and corrective action audit.
 * Read-only register metadata audit; it does not contact suppliers or validate source evidence.
 */
import fs from "node:fs";

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = date(nowValue);
  if (now === null) throw new Error("nowValue must be a valid date");
  const suppliers = arr(input?.suppliers);
  const metrics = arr(input?.performanceMetrics);
  const reviews = arr(input?.serviceReviews);
  const actions = arr(input?.correctiveActions);
  const incidents = arr(input?.serviceIncidents);
  const issues = [];
  const add = (severity, code, path, message) => issues.push({ severity, code, path, message });
  const ids = new Set();
  for (const [i, s] of suppliers.entries()) {
    const p = `suppliers[${i}]`;
    if (!str(s?.id)) add("BLOCKER", "SUPPLIER_ID_MISSING", p, "Supplier record has no stable id.");
    else if (ids.has(s.id)) add("BLOCKER", "SUPPLIER_ID_DUPLICATE", p, "Supplier id is duplicated.");
    else ids.add(s.id);
    if (!str(s?.owner)) add("REVIEW", "SUPPLIER_OWNER_MISSING", p, "Supplier performance owner is not recorded.");
    if (s?.criticality === "critical" && !str(s?.monitoringPlanRef))
      add("BLOCKER", "CRITICAL_MONITORING_PLAN_MISSING", p, "Critical supplier has no monitoring-plan reference.");
  }
  const metricIds = new Set();
  for (const [i, m] of metrics.entries()) {
    const p = `performanceMetrics[${i}]`;
    if (!str(m?.id) || metricIds.has(m.id)) add("BLOCKER", "METRIC_ID_INVALID", p, "Metric id is missing or duplicated.");
    else metricIds.add(m.id);
    if (!str(m?.supplierId) || !ids.has(m.supplierId)) add("BLOCKER", "METRIC_SUPPLIER_UNRESOLVED", p, "Metric does not link to a known supplier.");
    if (!str(m?.name) || !str(m?.target)) add("REVIEW", "METRIC_DEFINITION_INCOMPLETE", p, "Metric name or target is missing.");
    if (!str(m?.measurementFrequency)) add("REVIEW", "METRIC_FREQUENCY_MISSING", p, "Measurement frequency is not recorded.");
    const measured = date(m?.measuredAt);
    if (measured === null) add("REVIEW", "METRIC_MEASUREMENT_DATE_MISSING", p, "Metric measurement date is missing or invalid.");
    else if (measured > now) add("BLOCKER", "METRIC_MEASUREMENT_FUTURE", p, "Metric measurement date is in the future.");
    if (m?.targetMet === false && !str(m?.correctiveActionId))
      add("BLOCKER", "MISSED_TARGET_WITHOUT_ACTION", p, "A missed target has no linked corrective action.");
    if (m?.targetMet === false && !str(m?.breachIncidentId))
      add("REVIEW", "MISSED_TARGET_WITHOUT_INCIDENT_LINK", p, "A missed target has no linked incident or breach record.");
  }
  const actionIds = new Set();
  for (const [i, a] of actions.entries()) {
    const p = `correctiveActions[${i}]`;
    if (!str(a?.id) || actionIds.has(a.id)) add("BLOCKER", "ACTION_ID_INVALID", p, "Corrective-action id is missing or duplicated.");
    else actionIds.add(a.id);
    if (!str(a?.supplierId) || !ids.has(a.supplierId)) add("BLOCKER", "ACTION_SUPPLIER_UNRESOLVED", p, "Corrective action does not link to a known supplier.");
    for (const field of ["owner", "rootCause", "remediation", "dueAt"])
      if (!str(a?.[field])) add("REVIEW", "ACTION_FIELD_MISSING", p, `Corrective action field ${field} is missing.`);
    const due = date(a?.dueAt);
    if (due !== null && due < now && a?.status !== "closed")
      add("BLOCKER", "ACTION_OVERDUE", p, "Corrective action is overdue and not closed.");
    if (a?.status === "closed" && !str(a?.effectivenessEvidenceRef))
      add("BLOCKER", "CLOSED_ACTION_UNVERIFIED", p, "Closed action lacks effectiveness evidence reference.");
    if (a?.status === "closed" && !date(a?.effectivenessCheckedAt))
      add("REVIEW", "EFFECTIVENESS_CHECK_DATE_MISSING", p, "Closed action has no valid effectiveness-check date.");
  }
  for (const [i, m] of metrics.entries()) {
    if (str(m?.correctiveActionId) && !actionIds.has(m.correctiveActionId))
      add("BLOCKER", "METRIC_ACTION_UNRESOLVED", `performanceMetrics[${i}]`, "Metric references a corrective action that does not exist.");
  }
  for (const [i, r] of reviews.entries()) {
    const p = `serviceReviews[${i}]`;
    if (!str(r?.supplierId) || !ids.has(r.supplierId)) add("BLOCKER", "REVIEW_SUPPLIER_UNRESOLVED", p, "Service review does not link to a known supplier.");
    if (!date(r?.heldAt)) add("REVIEW", "SERVICE_REVIEW_DATE_MISSING", p, "Service review date is missing or invalid.");
    if (!str(r?.outcome) || !str(r?.minutesRef)) add("REVIEW", "SERVICE_REVIEW_EVIDENCE_MISSING", p, "Review outcome or minutes reference is missing.");
  }
  for (const [i, incident] of incidents.entries()) {
    const p = `serviceIncidents[${i}]`;
    if (!str(incident?.supplierId) || !ids.has(incident.supplierId)) add("BLOCKER", "INCIDENT_SUPPLIER_UNRESOLVED", p, "Service incident does not link to a known supplier.");
    if (incident?.repeat === true && !str(incident?.trendReviewRef))
      add("REVIEW", "REPEAT_INCIDENT_TREND_REVIEW_MISSING", p, "Repeat incident lacks a trend-review reference.");
  }
  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const status = blockers ? "BLOCKED" : issues.length ? "REVIEW" : "PASS";
  return {
    schemaVersion: 1, phase: 359, audit: "supplier-performance-monitoring-and-corrective-action",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(), status, issues,
    summary: { suppliers: suppliers.length, performanceMetrics: metrics.length, serviceReviews: reviews.length,
      correctiveActions: actions.length, serviceIncidents: incidents.length, blockers,
      reviews: issues.length - blockers }
  };
}

function selfTest() {
  const clean = evaluate({ suppliers:[{id:"s1",owner:"ops",criticality:"critical",monitoringPlanRef:"plan"}],
    performanceMetrics:[{id:"m1",supplierId:"s1",name:"availability",target:"99.9%",measurementFrequency:"monthly",measuredAt:"2027-01-01",targetMet:true}],
    serviceReviews:[{supplierId:"s1",heldAt:"2027-01-01",outcome:"stable",minutesRef:"minutes"}] });
  if (clean.status !== "PASS") throw new Error("clean fixture should PASS");
  const bad = evaluate({ suppliers:[{id:"s1",criticality:"critical"}],
    performanceMetrics:[{id:"m1",supplierId:"s1",targetMet:false,measuredAt:"2026-01-01"}],
    correctiveActions:[{id:"a1",supplierId:"s1",status:"open",dueAt:"2026-01-01"}] });
  if (bad.status !== "BLOCKED") throw new Error("adverse fixture should BLOCK");
  return { clean: clean.status, adverse: bad.status };
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else {
  const at = process.argv.indexOf("--input");
  if (at < 0 || !process.argv[at + 1]) {
    process.stderr.write("Usage: node phase359-...mjs --input register.json [--output report.json] [--self-test]\n");
    process.exitCode = 2;
  } else {
    const input = JSON.parse(fs.readFileSync(process.argv[at + 1], "utf8"));
    const report = evaluate(input);
    const output = JSON.stringify(report, null, 2) + "\n";
    const outAt = process.argv.indexOf("--output");
    if (outAt >= 0 && process.argv[outAt + 1]) fs.writeFileSync(process.argv[outAt + 1], output);
    else process.stdout.write(output);
    if (report.status === "BLOCKED") process.exitCode = 2;
    else if (report.status === "REVIEW") process.exitCode = 1;
  }
}

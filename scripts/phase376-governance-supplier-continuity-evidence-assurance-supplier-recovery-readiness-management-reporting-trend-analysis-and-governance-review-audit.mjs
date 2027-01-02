#!/usr/bin/env node
/**
 * Phase 376 — Supplier Recovery Readiness Management Reporting, Trend Analysis,
 * and Governance Review.
 * Read-only deterministic audit of supplied reporting metadata and time series.
 */
import fs from "node:fs";

const validDate = v => typeof v === "string" && v.trim() !== "" && Number.isFinite(Date.parse(v));
const has = v => v !== undefined && v !== null && String(v).trim() !== "";
const add = (issues, severity, code, path, message) => issues.push({severity, code, path, message});
const numeric = v => typeof v === "number" && Number.isFinite(v);

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  if (!validDate(nowValue)) throw new Error("nowValue must be a valid ISO date");
  const now = Date.parse(nowValue);
  const issues = [];
  const data = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  if (data !== input) add(issues, "BLOCKER", "INVALID_REGISTER", "$", "Input must be a JSON object.");

  const reports = Array.isArray(data.managementReports) ? data.managementReports : [];
  const metrics = Array.isArray(data.metricSnapshots) ? data.metricSnapshots : [];
  const reviews = Array.isArray(data.governanceReviews) ? data.governanceReviews : [];
  const actions = Array.isArray(data.governanceActions) ? data.governanceActions : [];
  const metricKeys = new Set();

  reports.forEach((r, i) => {
    const p = `managementReports[${i}]`;
    for (const field of ["id", "periodStart", "periodEnd", "preparedBy", "issuedAt", "audience", "status", "contentRef"]) {
      if (!has(r?.[field])) add(issues, "REVIEW", "REPORT_FIELD_MISSING", `${p}.${field}`, `Report field ${field} is missing.`);
    }
    if (has(r?.periodStart) && !validDate(r.periodStart)) add(issues, "BLOCKER", "REPORT_PERIOD_START_INVALID", `${p}.periodStart`, "Report period start is invalid.");
    if (has(r?.periodEnd) && !validDate(r.periodEnd)) add(issues, "BLOCKER", "REPORT_PERIOD_END_INVALID", `${p}.periodEnd`, "Report period end is invalid.");
    if (validDate(r?.periodStart) && validDate(r?.periodEnd) && Date.parse(r.periodEnd) < Date.parse(r.periodStart)) {
      add(issues, "BLOCKER", "REPORT_PERIOD_REVERSED", p, "Report period end precedes its start.");
    }
    if (has(r?.issuedAt) && !validDate(r.issuedAt)) add(issues, "BLOCKER", "REPORT_ISSUE_DATE_INVALID", `${p}.issuedAt`, "Report issue date is invalid.");
    else if (validDate(r?.issuedAt) && Date.parse(r.issuedAt) > now) add(issues, "REVIEW", "REPORT_FUTURE_DATED", p, "Report issue date is after the audit clock.");
    if (r?.status === "final" && !has(r?.approvalRecordRef)) add(issues, "REVIEW", "FINAL_REPORT_APPROVAL_REF_MISSING", `${p}.approvalRecordRef`, "Final report has no approval record reference.");
  });

  metrics.forEach((m, i) => {
    const p = `metricSnapshots[${i}]`;
    for (const field of ["metric", "period", "observedAt", "value", "unit", "sourceRef"]) {
      if (!has(m?.[field])) add(issues, "REVIEW", "METRIC_FIELD_MISSING", `${p}.${field}`, `Metric field ${field} is missing.`);
    }
    if (!has(m?.metric) || !has(m?.period)) return;
    const key = `${m.metric}::${m.period}`;
    if (metricKeys.has(key)) add(issues, "BLOCKER", "DUPLICATE_METRIC_PERIOD", p, "Metric has more than one snapshot for the same period.");
    metricKeys.add(key);
    if (has(m?.observedAt) && !validDate(m.observedAt)) add(issues, "BLOCKER", "METRIC_DATE_INVALID", `${p}.observedAt`, "Metric observation date is invalid.");
    if (has(m?.value) && !numeric(m.value)) add(issues, "BLOCKER", "METRIC_VALUE_NOT_NUMERIC", `${p}.value`, "Metric value must be a finite number for trend analysis.");
    if (numeric(m?.value) && numeric(m?.warningThreshold) && m.value > m.warningThreshold && m?.direction !== "lower-is-worse") {
      add(issues, "REVIEW", "METRIC_WARNING_THRESHOLD_EXCEEDED", p, "Metric exceeds its supplied warning threshold; confirm direction and response.");
    }
    if (numeric(m?.value) && numeric(m?.criticalThreshold) && m.value > m.criticalThreshold && m?.direction !== "lower-is-worse") {
      add(issues, "BLOCKER", "METRIC_CRITICAL_THRESHOLD_EXCEEDED", p, "Metric exceeds its supplied critical threshold; governance review is required.");
    }
    if (m?.direction === "lower-is-worse" && numeric(m?.value) && numeric(m?.warningThreshold) && m.value < m.warningThreshold) {
      add(issues, "REVIEW", "METRIC_WARNING_THRESHOLD_EXCEEDED", p, "Metric is below its supplied warning threshold.");
    }
    if (m?.direction === "lower-is-worse" && numeric(m?.value) && numeric(m?.criticalThreshold) && m.value < m.criticalThreshold) {
      add(issues, "BLOCKER", "METRIC_CRITICAL_THRESHOLD_EXCEEDED", p, "Metric is below its supplied critical threshold.");
    }
  });

  reviews.forEach((r, i) => {
    const p = `governanceReviews[${i}]`;
    for (const field of ["reviewedAt", "reviewer", "forum", "decision", "minutesRef", "reportId"]) {
      if (!has(r?.[field])) add(issues, "REVIEW", "GOVERNANCE_REVIEW_FIELD_MISSING", `${p}.${field}`, `Governance review field ${field} is missing.`);
    }
    if (has(r?.reviewedAt) && !validDate(r.reviewedAt)) add(issues, "BLOCKER", "GOVERNANCE_REVIEW_DATE_INVALID", `${p}.reviewedAt`, "Governance review date is invalid.");
    else if (validDate(r?.reviewedAt) && Date.parse(r.reviewedAt) > now) add(issues, "REVIEW", "GOVERNANCE_REVIEW_FUTURE_DATED", p, "Governance review is future-dated.");
    if (has(r?.reportId) && !reports.some(x => x?.id === r.reportId)) add(issues, "REVIEW", "REVIEW_REPORT_UNLINKED", p, "Governance review references no report in this register.");
  });

  actions.forEach((a, i) => {
    const p = `governanceActions[${i}]`;
    for (const field of ["id", "sourceReviewRef", "description", "owner", "dueAt", "status"]) {
      if (!has(a?.[field])) add(issues, "REVIEW", "GOVERNANCE_ACTION_FIELD_MISSING", `${p}.${field}`, `Governance action field ${field} is missing.`);
    }
    if (has(a?.dueAt) && !validDate(a.dueAt)) add(issues, "BLOCKER", "GOVERNANCE_ACTION_DUE_DATE_INVALID", `${p}.dueAt`, "Governance action due date is invalid.");
    else if (validDate(a?.dueAt) && Date.parse(a.dueAt) < now && a?.status !== "closed") add(issues, "BLOCKER", "GOVERNANCE_ACTION_OVERDUE", p, "Governance action is overdue and remains open.");
    if (a?.status === "closed" && !has(a?.closureEvidenceRef)) add(issues, "REVIEW", "GOVERNANCE_ACTION_CLOSURE_REF_MISSING", p, "Closed governance action has no closure evidence reference.");
  });

  if (reports.length === 0) add(issues, "REVIEW", "NO_MANAGEMENT_REPORTS", "managementReports", "No management reporting records were supplied.");
  if (metrics.length === 0) add(issues, "REVIEW", "NO_METRIC_SNAPSHOTS", "metricSnapshots", "No metric snapshots were supplied; trends cannot be assessed.");
  if (reviews.length === 0) add(issues, "REVIEW", "NO_GOVERNANCE_REVIEWS", "governanceReviews", "No governance review records were supplied.");

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviewItems = issues.filter(x => x.severity === "REVIEW").length;
  const trendGroups = new Map();
  for (const m of metrics) {
    if (has(m?.metric) && numeric(m?.value)) {
      if (!trendGroups.has(m.metric)) trendGroups.set(m.metric, []);
      trendGroups.get(m.metric).push({period: String(m.period ?? ""), value: m.value});
    }
  }
  const trendSummary = [...trendGroups.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([metric, rows]) => ({
    metric,
    observations: rows.length,
    min: Math.min(...rows.map(x => x.value)),
    max: Math.max(...rows.map(x => x.value)),
    latestByPeriod: rows.sort((a,b) => a.period.localeCompare(b.period)).at(-1)
  }));
  return {
    schemaVersion: 1,
    phase: 376,
    audit: "supplier-recovery-readiness-management-reporting-trend-analysis-governance-review",
    readOnly: true,
    mutated: false,
    evaluatedAt: new Date(now).toISOString(),
    status: blockers ? "BLOCKED" : reviewItems ? "REVIEW" : "PASS",
    issues,
    summary: {
      managementReports: reports.length,
      metricSnapshots: metrics.length,
      governanceReviews: reviews.length,
      governanceActions: actions.length,
      blockers,
      reviewItems,
      trendGroups: trendSummary
    }
  };
}

function selfTest() {
  const good = evaluate({
    managementReports: [{id:"M1",periodStart:"2026-12-01T00:00:00Z",periodEnd:"2026-12-31T00:00:00Z",preparedBy:"Analyst",issuedAt:"2027-01-01T00:00:00Z",audience:"Steering group",status:"final",contentRef:"r1",approvalRecordRef:"a1"}],
    metricSnapshots: [{metric:"recovery-test-success",period:"2026-Q4",observedAt:"2026-12-31T00:00:00Z",value:98,unit:"percent",sourceRef:"s1",warningThreshold:90,criticalThreshold:80}],
    governanceReviews: [{reviewedAt:"2027-01-01T00:00:00Z",reviewer:"Chair",forum:"Committee",decision:"accept",minutesRef:"min1",reportId:"M1"}],
    governanceActions: []
  });
  if (good.status !== "PASS") throw new Error("complete fixture should PASS");
  const bad = evaluate({governanceActions:[{id:"A1",sourceReviewRef:"r",description:"fix",owner:"owner",dueAt:"2026-12-01T00:00:00Z",status:"open"}]});
  if (!bad.issues.some(x => x.code === "GOVERNANCE_ACTION_OVERDUE")) throw new Error("overdue action must be flagged");
  return {passed:2};
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const args = process.argv.slice(2);
  const idx = args.indexOf("--input");
  if (idx < 0 || !args[idx + 1]) {
    process.stderr.write("Usage: node phase376-...mjs --input register.json [--output report.json] [--self-test]\n");
    process.exitCode = 2;
  } else {
    const report = evaluate(JSON.parse(fs.readFileSync(args[idx + 1], "utf8")));
    const json = JSON.stringify(report, null, 2) + "\n";
    const out = args.indexOf("--output");
    if (out >= 0 && args[out + 1]) fs.writeFileSync(args[out + 1], json);
    else process.stdout.write(json);
    if (report.status === "BLOCKED") process.exitCode = 1;
  }
}

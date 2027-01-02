#!/usr/bin/env node
/**
 * Phase304 — Supplier Continuity Performance Metrics, SLA Breach Trends and Assurance Reporting Audit
 * Read-only register audit. No network access and no source mutation.
 */
import fs from "node:fs";

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => {
  if (!str(v)) return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const issue = (issues, code, severity, path, message) =>
  issues.push({ code, severity, path, message });

export function evaluate(input) {
  const issues = [];
  const metrics = arr(input?.metrics);
  const breaches = arr(input?.breaches);
  const reports = arr(input?.reports);
  const reviews = arr(input?.managementReviews);
  const metricIds = new Set();

  metrics.forEach((m, i) => {
    const p = `metrics[${i}]`;
    const id = str(m?.id);
    if (!id) issue(issues, "METRIC_ID_MISSING", "high", p, "Metric has no stable identifier.");
    else if (metricIds.has(id)) issue(issues, "METRIC_ID_DUPLICATE", "high", p, `Duplicate metric identifier: ${id}.`);
    else metricIds.add(id);
    if (!str(m?.name)) issue(issues, "METRIC_NAME_MISSING", "medium", p, "Metric name is missing.");
    if (!str(m?.definition)) issue(issues, "METRIC_DEFINITION_MISSING", "high", p, "Metric calculation or operational definition is missing.");
    if (!str(m?.owner)) issue(issues, "METRIC_OWNER_MISSING", "medium", p, "Metric owner is not recorded.");
    if (!str(m?.unit)) issue(issues, "METRIC_UNIT_MISSING", "medium", p, "Metric unit is not recorded.");
    if (m?.target === undefined || m?.target === null) issue(issues, "METRIC_TARGET_MISSING", "medium", p, "No target or threshold is recorded.");
    if (!str(m?.periodicity)) issue(issues, "METRIC_PERIODICITY_MISSING", "medium", p, "Reporting cadence is missing.");
    if (!str(m?.source)) issue(issues, "METRIC_SOURCE_MISSING", "high", p, "Source system or evidence reference is missing.");
    const start = date(m?.periodStart), end = date(m?.periodEnd);
    if (!start || !end || start > end) issue(issues, "METRIC_PERIOD_INVALID", "high", p, "Measurement period is absent or invalid.");
    if (m?.actual === undefined || m?.actual === null) issue(issues, "METRIC_ACTUAL_MISSING", "high", p, "Actual result is missing.");
    if (m?.resultStatus && !["met","missed","not-applicable","under-review"].includes(m.resultStatus))
      issue(issues, "METRIC_STATUS_UNRECOGNIZED", "medium", p, "Metric result status is not a recognized value.");
    if (m?.resultStatus === "missed" && !str(m?.varianceExplanation))
      issue(issues, "MISSED_TARGET_UNEXPLAINED", "high", p, "Missed target has no variance explanation.");
  });

  breaches.forEach((b, i) => {
    const p = `breaches[${i}]`;
    if (!str(b?.id)) issue(issues, "BREACH_ID_MISSING", "high", p, "Breach record has no stable identifier.");
    if (!str(b?.supplierId)) issue(issues, "BREACH_SUPPLIER_MISSING", "high", p, "Breach is not linked to a supplier.");
    if (!str(b?.serviceLevelId)) issue(issues, "BREACH_SLA_MISSING", "high", p, "Breach is not linked to a service-level obligation.");
    if (!date(b?.detectedAt)) issue(issues, "BREACH_DETECTION_DATE_MISSING", "high", p, "Detection date is missing or invalid.");
    if (!str(b?.impact)) issue(issues, "BREACH_IMPACT_MISSING", "medium", p, "Business or service impact is not described.");
    if (!str(b?.rootCause)) issue(issues, "BREACH_ROOT_CAUSE_MISSING", "medium", p, "Root-cause assessment is missing.");
    if (!str(b?.owner)) issue(issues, "BREACH_OWNER_MISSING", "medium", p, "Breach owner is missing.");
    if (!str(b?.status)) issue(issues, "BREACH_STATUS_MISSING", "medium", p, "Breach status is missing.");
    if (["open","in-progress"].includes(b?.status) && !date(b?.nextReviewAt))
      issue(issues, "OPEN_BREACH_NO_REVIEW_DATE", "high", p, "Open breach has no next review date.");
    if (b?.recurrence === true && !str(b?.recurrenceAnalysis))
      issue(issues, "RECURRENCE_UNANALYZED", "high", p, "Recurring breach lacks recurrence analysis.");
    if (b?.status === "closed" && !str(b?.closureEvidence))
      issue(issues, "BREACH_CLOSURE_EVIDENCE_MISSING", "high", p, "Closed breach has no closure evidence reference.");
  });

  reports.forEach((r, i) => {
    const p = `reports[${i}]`;
    if (!str(r?.id)) issue(issues, "REPORT_ID_MISSING", "medium", p, "Report has no stable identifier.");
    if (!str(r?.period)) issue(issues, "REPORT_PERIOD_MISSING", "medium", p, "Reporting period is missing.");
    if (!date(r?.issuedAt)) issue(issues, "REPORT_DATE_MISSING", "medium", p, "Issue date is missing or invalid.");
    if (!str(r?.preparedBy) || !str(r?.reviewedBy))
      issue(issues, "REPORT_ACCOUNTABILITY_INCOMPLETE", "medium", p, "Preparer and independent reviewer must be recorded.");
    if (!str(r?.evidenceRef)) issue(issues, "REPORT_EVIDENCE_MISSING", "high", p, "Report has no supporting evidence reference.");
    if (!str(r?.trendAnalysis)) issue(issues, "REPORT_TREND_ANALYSIS_MISSING", "medium", p, "Trend analysis is not documented.");
    if (!str(r?.limitations)) issue(issues, "REPORT_LIMITATIONS_UNDISCLOSED", "low", p, "Data limitations or an explicit none-recorded statement is absent.");
  });

  reviews.forEach((r, i) => {
    const p = `managementReviews[${i}]`;
    if (!str(r?.reportId)) issue(issues, "REVIEW_REPORT_LINK_MISSING", "medium", p, "Management review is not linked to a report.");
    if (!date(r?.reviewedAt)) issue(issues, "REVIEW_DATE_MISSING", "medium", p, "Management review date is missing or invalid.");
    if (!str(r?.decision)) issue(issues, "REVIEW_DECISION_MISSING", "high", p, "Management decision or explicit no-action rationale is missing.");
    if (!str(r?.chairOrApprover)) issue(issues, "REVIEW_APPROVER_MISSING", "medium", p, "Review chair or approver is missing.");
    if (r?.actionRequired === true && (!str(r?.actionOwner) || !date(r?.dueAt)))
      issue(issues, "REVIEW_ACTION_UNOWNED", "high", p, "Required management action lacks an owner or due date.");
  });

  const high = issues.filter(x => x.severity === "high").length;
  const medium = issues.filter(x => x.severity === "medium").length;
  return {
    schemaVersion: 1, readOnly: true, mutated: false,
    status: high ? "BLOCKED" : medium ? "REVIEW" : "PASS",
    issues,
    summary: { metrics: metrics.length, breaches: breaches.length, reports: reports.length,
      managementReviews: reviews.length, high, medium, low: issues.length - high - medium }
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    const result = evaluate({metrics:[],breaches:[],reports:[],managementReviews:[]});
    if (result.status !== "PASS" || result.mutated !== false) process.exitCode = 1;
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const at = args.indexOf("--input");
  if (at < 0 || !args[at+1]) {
    console.error("Usage: node phase304-...mjs --input register.json [--output report.json] | --self-test");
    process.exitCode = 2; return;
  }
  const input = JSON.parse(fs.readFileSync(args[at+1], "utf8"));
  const result = evaluate(input);
  const outAt = args.indexOf("--output");
  const json = JSON.stringify(result, null, 2) + "\n";
  if (outAt >= 0 && args[outAt+1]) fs.writeFileSync(args[outAt+1], json);
  else process.stdout.write(json);
  if (result.status !== "PASS") process.exitCode = 1;
}
main();

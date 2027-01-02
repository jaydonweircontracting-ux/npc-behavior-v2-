#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REQUIRED_ARRAYS = ["incidents", "sloMeasurements"];
const text = (v) => typeof v === "string" ? v.trim() : "";
const time = (v) => {
  const n = typeof v === "number" ? v : Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const insideRoot = (p) => {
  const resolved = path.resolve(ROOT, p);
  return resolved === ROOT || resolved.startsWith(ROOT + path.sep);
};

export function evaluate(input) {
  const issues = [];
  const data = input && typeof input === "object" ? input : {};
  for (const key of REQUIRED_ARRAYS) {
    if (!Array.isArray(data[key])) issues.push({ code: "REGISTER_ARRAY_MISSING", path: key, severity: "BLOCKER" });
  }
  const incidents = Array.isArray(data.incidents) ? data.incidents : [];
  const measurements = Array.isArray(data.sloMeasurements) ? data.sloMeasurements : [];
  const incidentIds = new Set();
  const measurementIds = new Set();
  const normalizedIncidents = [];
  const normalizedMeasurements = [];

  incidents.forEach((item, index) => {
    const id = text(item && item.id);
    const started = time(item && (item.startedAt || item.startTime));
    const ended = time(item && (item.endedAt || item.endTime));
    const category = text(item && item.category);
    if (!id) issues.push({ code: "INCIDENT_ID_MISSING", path: "incidents[" + index + "].id", severity: "BLOCKER" });
    else if (incidentIds.has(id)) issues.push({ code: "INCIDENT_ID_DUPLICATE", path: "incidents[" + index + "].id", severity: "BLOCKER" });
    incidentIds.add(id);
    if (started === null) issues.push({ code: "INCIDENT_START_INVALID", path: "incidents[" + index + "].startedAt", severity: "BLOCKER" });
    if (ended !== null && started !== null && ended < started) issues.push({ code: "INCIDENT_TIME_ORDER_INVALID", path: "incidents[" + index + "]", severity: "BLOCKER" });
    if (!category) issues.push({ code: "INCIDENT_CATEGORY_MISSING", path: "incidents[" + index + "].category", severity: "WARNING" });
    normalizedIncidents.push({ id, started, ended, category, service: text(item && item.service), recurrenceOf: text(item && item.recurrenceOf), correctiveActionId: text(item && item.correctiveActionId) });
  });

  measurements.forEach((item, index) => {
    const id = text(item && item.id);
    const start = time(item && (item.windowStart || item.startedAt));
    const end = time(item && (item.windowEnd || item.endedAt));
    const breached = item && item.breached === true;
    if (!id) issues.push({ code: "MEASUREMENT_ID_MISSING", path: "sloMeasurements[" + index + "].id", severity: "BLOCKER" });
    else if (measurementIds.has(id)) issues.push({ code: "MEASUREMENT_ID_DUPLICATE", path: "sloMeasurements[" + index + "].id", severity: "BLOCKER" });
    measurementIds.add(id);
    if (start === null || end === null || end < start) issues.push({ code: "MEASUREMENT_WINDOW_INVALID", path: "sloMeasurements[" + index + "]", severity: "BLOCKER" });
    if (!text(item && item.service)) issues.push({ code: "MEASUREMENT_SERVICE_MISSING", path: "sloMeasurements[" + index + "].service", severity: "WARNING" });
    if (typeof (item && item.slo) !== "string" || !text(item.slo)) issues.push({ code: "MEASUREMENT_SLO_MISSING", path: "sloMeasurements[" + index + "].slo", severity: "WARNING" });
    normalizedMeasurements.push({ id, start, end, breached, service: text(item && item.service), slo: text(item && item.slo), incidentIds: Array.isArray(item && item.incidentIds) ? item.incidentIds.map(text).filter(Boolean) : [] });
  });

  const links = [];
  const correlatedIncidentIds = new Set();
  const breachedMeasurements = normalizedMeasurements.filter((m) => m.breached);
  for (const m of normalizedMeasurements) {
    for (const i of normalizedIncidents) {
      if (m.start !== null && m.end !== null && i.started !== null && i.started <= m.end && (i.ended === null || i.ended >= m.start) && (!m.service || !i.service || m.service === i.service)) {
        links.push({ incidentId: i.id, measurementId: m.id, basis: "time-window-and-service-overlap", breach: m.breached });
        correlatedIncidentIds.add(i.id);
      }
    }
    for (const id of m.incidentIds) {
      if (!incidentIds.has(id)) issues.push({ code: "MEASUREMENT_INCIDENT_REFERENCE_DANGLING", path: "sloMeasurements", severity: "BLOCKER", incidentId: id, measurementId: m.id });
    }
  }
  for (const i of normalizedIncidents) {
    if (i.id && !correlatedIncidentIds.has(i.id) && !normalizedMeasurements.some((m) => m.incidentIds.includes(i.id))) {
      issues.push({ code: "INCIDENT_MEASUREMENT_TRACEABILITY_MISSING", path: "incidents", severity: "WARNING", incidentId: i.id });
    }
    if (i.recurrenceOf && !incidentIds.has(i.recurrenceOf)) issues.push({ code: "RECURRENCE_REFERENCE_DANGLING", path: "incidents", severity: "BLOCKER", incidentId: i.id, recurrenceOf: i.recurrenceOf });
    if (i.correctiveActionId && !text(i.correctiveActionId)) issues.push({ code: "CORRECTIVE_ACTION_REFERENCE_INVALID", path: "incidents", severity: "WARNING", incidentId: i.id });
  }

  const recurrenceGroups = new Map();
  for (const i of normalizedIncidents) {
    const key = [i.service || "unknown-service", i.category || "uncategorized"].join("::");
    recurrenceGroups.set(key, (recurrenceGroups.get(key) || 0) + 1);
  }
  const repeatedPatterns = Array.from(recurrenceGroups.entries())
    .filter((entry) => entry[1] > 1)
    .map((entry) => ({ serviceAndCategory: entry[0], incidentCount: entry[1] }));
  const blockerCount = issues.filter((x) => x.severity === "BLOCKER").length;
  const warningCount = issues.filter((x) => x.severity === "WARNING").length;
  return {
    schemaVersion: 1,
    audit: "GOVERNANCE_INCIDENT_TREND_SLO_CORRELATION",
    status: blockerCount ? "BLOCKED" : "PASS",
    readOnly: true,
    mutated: false,
    summary: {
      incidentCount: incidents.length,
      measurementCount: measurements.length,
      breachedMeasurementCount: breachedMeasurements.length,
      correlatedPairCount: links.length,
      repeatedPatternCount: repeatedPatterns.length,
      missingCount: issues.length,
      blockerCount,
      warningCount
    },
    correlations: links,
    repeatedPatterns,
    issues
  };
}

function selfTest() {
  const valid = evaluate({
    incidents: [{ id: "INC-1", startedAt: "2026-01-01T00:00:00Z", endedAt: "2026-01-01T01:00:00Z", category: "latency", service: "api" }],
    sloMeasurements: [{ id: "SLO-1", windowStart: "2026-01-01T00:30:00Z", windowEnd: "2026-01-01T01:30:00Z", breached: true, service: "api", slo: "availability" }]
  });
  if (valid.status !== "PASS" || valid.summary.correlatedPairCount !== 1) throw new Error("valid fixture failed");
  const invalid = evaluate({ incidents: [], sloMeasurements: [{ id: "S", windowStart: "bad", windowEnd: "bad", incidentIds: ["missing"] }] });
  if (invalid.status !== "BLOCKED") throw new Error("negative fixture failed");
  return { status: "PASS", validFixture: valid.status, negativeFixture: invalid.status };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
    return;
  }
  const inputIndex = args.indexOf("--input");
  const outputIndex = args.indexOf("--output");
  if (inputIndex < 0 || !args[inputIndex + 1]) throw new Error("usage: node scripts/phase260-governance-incident-trend-correlation-audit.mjs --input <register.json> [--output <report.json>]");
  const inputPath = path.resolve(ROOT, args[inputIndex + 1]);
  if (!insideRoot(inputPath)) throw new Error("input path must remain inside repository root");
  const report = evaluate(JSON.parse(fs.readFileSync(inputPath, "utf8")));
  const serialized = JSON.stringify(report, null, 2) + "\n";
  if (outputIndex >= 0 && args[outputIndex + 1]) {
    const outputPath = path.resolve(ROOT, args[outputIndex + 1]);
    if (!insideRoot(outputPath)) throw new Error("output path must remain inside repository root");
    fs.writeFileSync(outputPath, serialized, "utf8");
  } else process.stdout.write(serialized);
  if (report.status !== "PASS") process.exitCode = 2;
}

main();

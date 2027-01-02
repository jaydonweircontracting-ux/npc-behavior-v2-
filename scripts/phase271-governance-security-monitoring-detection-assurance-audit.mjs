#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const now = new Date();

function nonempty(v) { return typeof v === "string" && v.trim().length > 0; }
function dateValue(v) { const n = Date.parse(v); return Number.isFinite(n) ? n : null; }
function add(issues, code, severity, message, ref) {
  issues.push({ code, severity, message, ...(ref ? { ref } : {}) });
}
function evaluate(input, at = now) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  }
  const assets = Array.isArray(input.assets) ? input.assets : [];
  const detections = Array.isArray(input.detections) ? input.detections : [];
  const tests = Array.isArray(input.tests) ? input.tests : [];
  const alerts = Array.isArray(input.alerts) ? input.alerts : [];
  const slas = Array.isArray(input.responseSlas) ? input.responseSlas : [];
  const exceptions = Array.isArray(input.suppressions) ? input.suppressions : [];
  const actions = Array.isArray(input.correctiveActions) ? input.correctiveActions : [];
  if (!assets.length) add(issues, "ASSET_REGISTER_EMPTY", "critical", "No monitored assets or services were supplied.");
  if (!detections.length) add(issues, "DETECTION_REGISTER_EMPTY", "critical", "No detection rules were supplied.");

  const assetIds = new Set();
  for (const a of assets) {
    const id = a?.id;
    if (!nonempty(id)) { add(issues, "ASSET_ID_MISSING", "high", "A monitored asset has no stable identifier."); continue; }
    if (assetIds.has(id)) add(issues, "ASSET_ID_DUPLICATE", "high", "Monitored asset identifier is duplicated.", id);
    assetIds.add(id);
    if (a.criticality === "critical" && a.monitoringRequired !== true) add(issues, "CRITICAL_ASSET_MONITORING_GAP", "critical", "Critical asset is not explicitly marked as monitored.", id);
    if (a.monitoringRequired === true && !nonempty(a.owner)) add(issues, "ASSET_OWNER_MISSING", "high", "Monitored asset has no accountable owner.", id);
  }

  const detectionIds = new Set();
  for (const d of detections) {
    const id = d?.id;
    if (!nonempty(id)) { add(issues, "DETECTION_ID_MISSING", "high", "A detection rule has no stable identifier."); continue; }
    if (detectionIds.has(id)) add(issues, "DETECTION_ID_DUPLICATE", "high", "Detection identifier is duplicated.", id);
    detectionIds.add(id);
    if (!nonempty(d.owner)) add(issues, "DETECTION_OWNER_MISSING", "high", "Detection rule has no owner.", id);
    if (!Array.isArray(d.assetIds) || !d.assetIds.length) add(issues, "DETECTION_ASSET_SCOPE_MISSING", "high", "Detection rule has no declared asset scope.", id);
    else for (const assetId of d.assetIds) if (!assetIds.has(assetId)) add(issues, "DETECTION_ASSET_UNKNOWN", "high", "Detection rule references an asset absent from the asset register.", id + ":" + assetId);
    if (!nonempty(d.severity) || !nonempty(d.routingDestination)) add(issues, "DETECTION_ROUTING_INCOMPLETE", "high", "Detection severity or response routing destination is missing.", id);
    if (!nonempty(d.thresholdRationale)) add(issues, "DETECTION_THRESHOLD_UNJUSTIFIED", "medium", "Detection threshold has no documented rationale.", id);
    const fresh = dateValue(d.lastSourceHealthAt);
    if (!fresh) add(issues, "SOURCE_HEALTH_EVIDENCE_MISSING", "high", "Log/source ingestion health timestamp is missing or invalid.", id);
    else if (at.getTime() - fresh > (Number(input.sourceFreshnessDays ?? 2) * 86400000)) add(issues, "SOURCE_HEALTH_STALE", "high", "Log/source ingestion health evidence exceeds the configured freshness window.", id);
  }

  for (const t of tests) {
    if (!nonempty(t.detectionId) || !detectionIds.has(t.detectionId)) add(issues, "TEST_DETECTION_UNKNOWN", "high", "Detection test references an unknown detection rule.");
    if (!dateValue(t.testedAt)) add(issues, "DETECTION_TEST_DATE_MISSING", "high", "Detection test has no valid test date.", t.detectionId);
    if (t.outcome !== "pass") add(issues, "DETECTION_TEST_NOT_PASSING", "high", "Detection test outcome is not recorded as pass.", t.detectionId);
    if (!nonempty(t.evidenceRef)) add(issues, "DETECTION_TEST_EVIDENCE_MISSING", "high", "Detection test lacks an evidence reference.", t.detectionId);
  }
  for (const d of detections) {
    const matching = tests.filter(t => t?.detectionId === d?.id);
    if (!matching.length) add(issues, "DETECTION_UNTESTED", "high", "Detection rule has no test record.", d?.id);
    else if (matching.every(t => !dateValue(t.testedAt) || at.getTime() - dateValue(t.testedAt) > Number(d.testCadenceDays ?? 90) * 86400000)) add(issues, "DETECTION_TEST_OVERDUE", "high", "No detection test is within its stated test cadence.", d?.id);
  }

  for (const alert of alerts) {
    const ack = dateValue(alert.acknowledgedAt);
    const created = dateValue(alert.createdAt);
    if (!created) add(issues, "ALERT_CREATED_TIME_MISSING", "medium", "Alert creation timestamp is missing or invalid.", alert?.id);
    if (alert.status === "closed" && !nonempty(alert.resolutionEvidenceRef)) add(issues, "ALERT_CLOSURE_EVIDENCE_MISSING", "high", "Closed alert has no resolution evidence.", alert?.id);
    if (alert.status !== "closed" && created && at.getTime() - created > Number(input.openAlertAgeDays ?? 7) * 86400000) add(issues, "ALERT_AGING", "high", "Alert remains open beyond the configured age threshold.", alert?.id);
    if (ack && created && ack < created) add(issues, "ALERT_ACK_BEFORE_CREATED", "critical", "Acknowledgement predates alert creation.", alert?.id);
  }

  for (const sla of slas) {
    const alert = alerts.find(a => a?.id === sla?.alertId);
    if (!alert) { add(issues, "SLA_ALERT_UNKNOWN", "high", "Response SLA references an unknown alert.", sla?.alertId); continue; }
    const created = dateValue(alert.createdAt), ack = dateValue(alert.acknowledgedAt), triage = dateValue(alert.triagedAt);
    if (!Number.isFinite(sla.acknowledgementMinutes) || sla.acknowledgementMinutes < 0 || !Number.isFinite(sla.triageMinutes) || sla.triageMinutes < 0) add(issues, "SLA_TARGET_INVALID", "high", "Acknowledgement or triage target is missing or invalid.", sla.alertId);
    if (created && ack && Number.isFinite(sla.acknowledgementMinutes) && (ack-created)/60000 > sla.acknowledgementMinutes) add(issues, "ACKNOWLEDGEMENT_SLA_BREACH", "high", "Recorded acknowledgement exceeded its target.", sla.alertId);
    if (created && triage && Number.isFinite(sla.triageMinutes) && (triage-created)/60000 > sla.triageMinutes) add(issues, "TRIAGE_SLA_BREACH", "high", "Recorded triage exceeded its target.", sla.alertId);
    if (alert.status === "closed" && (!ack || !triage)) add(issues, "ALERT_RESPONSE_TIMESTAMPS_INCOMPLETE", "high", "Closed alert lacks acknowledgement or triage timestamp.", sla.alertId);
  }

  for (const s of exceptions) {
    if (!nonempty(s.owner) || !nonempty(s.approver) || !dateValue(s.approvedAt)) add(issues, "SUPPRESSION_APPROVAL_INCOMPLETE", "high", "Suppression lacks owner, approver, or approval timestamp.", s?.id);
    const expiry = dateValue(s.expiresAt);
    if (!expiry) add(issues, "SUPPRESSION_EXPIRY_MISSING", "high", "Suppression has no valid expiry.", s?.id);
    else if (expiry <= at.getTime()) add(issues, "SUPPRESSION_EXPIRED", "high", "Suppression is expired and requires review.", s?.id);
  }
  for (const a of actions) {
    if (a.status !== "closed" && dateValue(a.dueAt) && dateValue(a.dueAt) < at.getTime()) add(issues, "DETECTION_ACTION_OVERDUE", "high", "Detection engineering corrective action is overdue.", a?.id);
    if (a.status === "closed" && !nonempty(a.effectivenessEvidenceRef)) add(issues, "DETECTION_ACTION_CLOSURE_UNVERIFIED", "medium", "Closed corrective action lacks effectiveness evidence.", a?.id);
  }

  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return {
    schemaVersion: 1, readOnly: true, mutated: false,
    status: critical || high ? "BLOCKED" : "PASS",
    evaluatedAt: at.toISOString(),
    summary: { assets: assets.length, detections: detections.length, tests: tests.length, alerts: alerts.length, responseSlas: slas.length, suppressions: exceptions.length, correctiveActions: actions.length, issues: issues.length, critical, high },
    issues
  };
}

function selfTest() {
  const fixture = {
    assets: [{ id: "svc-a", criticality: "high", monitoringRequired: true, owner: "ops" }],
    detections: [{ id: "det-a", owner: "secops", assetIds: ["svc-a"], severity: "high", routingDestination: "on-call", thresholdRationale: "baseline deviation", lastSourceHealthAt: "2026-12-31T00:00:00Z", testCadenceDays: 90 }],
    tests: [{ detectionId: "det-a", testedAt: "2026-12-31T00:00:00Z", outcome: "pass", evidenceRef: "evidence/test-1" }],
    alerts: [{ id: "alert-a", createdAt: "2026-12-31T10:00:00Z", acknowledgedAt: "2026-12-31T10:05:00Z", triagedAt: "2026-12-31T10:10:00Z", status: "closed", resolutionEvidenceRef: "evidence/alert-a" }],
    responseSlas: [{ alertId: "alert-a", acknowledgementMinutes: 15, triageMinutes: 30 }]
  };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ assets: [], detections: [] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "ASSET_REGISTER_EMPTY")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}

function confined(arg) {
  const resolved = path.resolve(ROOT, arg);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root.");
  return resolved;
}
if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
} else {
  const inputIndex = process.argv.indexOf("--input");
  if (inputIndex < 0 || !process.argv[inputIndex + 1]) {
    process.stderr.write("Usage: node scripts/phase271-governance-security-monitoring-detection-assurance-audit.mjs --input <register.json> [--output <report.json>]\n");
    process.exitCode = 2;
  } else {
    try {
      const inputPath = confined(process.argv[inputIndex + 1]);
      const data = JSON.parse(fs.readFileSync(inputPath, "utf8"));
      const report = evaluate(data);
      const outputIndex = process.argv.indexOf("--output");
      if (outputIndex >= 0 && process.argv[outputIndex + 1]) fs.writeFileSync(confined(process.argv[outputIndex + 1]), JSON.stringify(report, null, 2) + "\n");
      process.stdout.write(JSON.stringify(report, null, 2) + "\n");
      if (report.status !== "PASS") process.exitCode = 1;
    } catch (error) {
      process.stderr.write(String(error?.stack || error) + "\n");
      process.exitCode = 2;
    }
  }
}

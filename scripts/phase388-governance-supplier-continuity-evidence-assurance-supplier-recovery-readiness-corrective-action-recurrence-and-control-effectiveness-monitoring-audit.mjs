#!/usr/bin/env node
/**
 * Phase 388 — Corrective Action Recurrence and Control Effectiveness Monitoring.
 * Read-only deterministic audit of supplied findings and monitoring metadata.
 */
import fs from "node:fs";

const instant = value => {
  if (typeof value !== "string" || !value.trim()) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
};
const present = value => typeof value === "string" && value.trim().length > 0;
const rows = value => Array.isArray(value) ? value : [];
const add = (issues, severity, code, path, message) =>
  issues.push({ severity, code, path, message });
const day = 86400000;

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = instant(nowValue);
  if (now === null) throw new Error("nowValue must be a valid ISO date");
  const issues = [];
  if (!Array.isArray(input?.findings)) add(issues, "BLOCKER", "FINDINGS_MISSING", "findings", "A findings array is required.");
  const findings = rows(input?.findings);
  const idSet = new Set();
  const recurrence = new Map();
  const summary = { findings: findings.length, recurrenceGroups: 0, recurrenceBreaches: 0,
    controlMonitoringRecords: 0, monitoringBreaches: 0, staleMonitoring: 0,
    missingControlOwners: 0, missingEvidenceReferences: 0, blockers: 0, reviews: 0 };

  for (let i = 0; i < findings.length; i++) {
    const f = findings[i] ?? {};
    const p = `findings[${i}]`;
    if (!present(f.id)) add(issues, "BLOCKER", "FINDING_ID_MISSING", p + ".id", "Finding requires a stable ID.");
    else if (idSet.has(f.id)) add(issues, "BLOCKER", "FINDING_ID_DUPLICATE", p + ".id", "Finding ID is duplicated.");
    else idSet.add(f.id);

    const occurred = instant(f.occurredAt);
    if (occurred === null) add(issues, "REVIEW", "OCCURRENCE_DATE_INVALID", p + ".occurredAt", "Finding needs a valid occurrence date.");
    else if (occurred > now) add(issues, "REVIEW", "OCCURRENCE_DATE_FUTURE", p + ".occurredAt", "Finding occurrence is future-dated.");

    if (!present(f.rootCauseKey)) add(issues, "REVIEW", "ROOT_CAUSE_KEY_MISSING", p + ".rootCauseKey", "A normalized root-cause key is needed for recurrence analysis.");
    if (!present(f.controlId)) add(issues, "REVIEW", "CONTROL_ID_MISSING", p + ".controlId", "Finding is not linked to a control identifier.");
    if (present(f.rootCauseKey) && present(f.controlId) && occurred !== null && occurred <= now) {
      const key = f.controlId + "::" + f.rootCauseKey;
      if (!recurrence.has(key)) recurrence.set(key, []);
      recurrence.get(key).push({ id:f.id, at:occurred, path:p });
    }

    const action = f.correctiveAction ?? {};
    if (["closed", "complete"].includes(action.status) && !present(action.effectivenessEvidence))
      add(issues, "REVIEW", "ACTION_EFFECTIVENESS_EVIDENCE_MISSING", p + ".correctiveAction.effectivenessEvidence", "Closed action has no effectiveness evidence reference.");
    if (action.effectiveness === "ineffective" || action.effectiveness === "failed")
      add(issues, "BLOCKER", "ACTION_FAILED_EFFECTIVENESS", p + ".correctiveAction.effectiveness", "Corrective action is recorded as ineffective.");

    const monitor = f.controlMonitoring;
    if (monitor != null) {
      summary.controlMonitoringRecords++;
      const mp = p + ".controlMonitoring";
      if (!present(monitor.owner)) { summary.missingControlOwners++; add(issues, "REVIEW", "MONITORING_OWNER_MISSING", mp + ".owner", "Control monitoring has no accountable owner."); }
      const checked = instant(monitor.lastCheckedAt);
      if (checked === null) add(issues, "REVIEW", "MONITORING_DATE_INVALID", mp + ".lastCheckedAt", "Monitoring record needs a valid last-checked date.");
      else {
        const maxAge = Number(monitor.maxAgeDays);
        if (!Number.isFinite(maxAge) || maxAge < 1) add(issues, "REVIEW", "MONITORING_MAX_AGE_INVALID", mp + ".maxAgeDays", "Monitoring maxAgeDays must be a positive number.");
        else if (checked > now || now - checked > maxAge * day) {
          summary.staleMonitoring++;
          add(issues, "REVIEW", "CONTROL_MONITORING_STALE", mp + ".lastCheckedAt", "Control monitoring is future-dated or older than its permitted interval.");
        }
      }
      if (!present(monitor.evidence)) { summary.missingEvidenceReferences++; add(issues, "REVIEW", "MONITORING_EVIDENCE_MISSING", mp + ".evidence", "Monitoring record has no evidence reference."); }
      const measured = Number(monitor.measuredValue), threshold = Number(monitor.failureThreshold);
      if (!Number.isFinite(measured) || !Number.isFinite(threshold) || !["max", "min"].includes(monitor.thresholdDirection)) {
        add(issues, "REVIEW", "MONITORING_THRESHOLD_INVALID", mp, "Provide numeric measuredValue/failureThreshold and thresholdDirection max or min.");
      } else {
        const breached = monitor.thresholdDirection === "max" ? measured > threshold : measured < threshold;
        if (breached) {
          summary.monitoringBreaches++;
          add(issues, "BLOCKER", "CONTROL_THRESHOLD_BREACHED", mp + ".measuredValue", "Measured control result breaches its configured failure threshold.");
        }
      }
    }
  }

  const windowDays = Number(input?.recurrencePolicy?.windowDays ?? 365);
  const threshold = Number(input?.recurrencePolicy?.threshold ?? 2);
  if (!Number.isFinite(windowDays) || windowDays < 1) add(issues, "BLOCKER", "RECURRENCE_WINDOW_INVALID", "recurrencePolicy.windowDays", "Recurrence window must be a positive number of days.");
  if (!Number.isInteger(threshold) || threshold < 2) add(issues, "BLOCKER", "RECURRENCE_THRESHOLD_INVALID", "recurrencePolicy.threshold", "Recurrence threshold must be an integer of at least two.");
  const windowMs = (Number.isFinite(windowDays) && windowDays > 0 ? windowDays : 365) * day;
  const minimum = Number.isInteger(threshold) && threshold >= 2 ? threshold : 2;

  for (const [key, events] of recurrence) {
    events.sort((a,b) => a.at-b.at || String(a.id).localeCompare(String(b.id)));
    let start = 0;
    for (let end = 0; end < events.length; end++) {
      while (start < end && events[end].at - events[start].at > windowMs) start++;
      const count = end - start + 1;
      if (count >= minimum) {
        const window = events.slice(start, end + 1);
        const marker = key + "::" + window[0].id + "::" + window.at(-1).id;
        if (!recurrence._reported) recurrence._reported = new Set();
        if (!recurrence._reported.has(marker)) {
          recurrence._reported.add(marker);
          summary.recurrenceBreaches++;
          add(issues, "BLOCKER", "RECURRING_ROOT_CAUSE", "findings", `Control/root-cause pair ${key} recurred ${count} times within ${windowDays} days (finding IDs: ${window.map(x=>x.id).join(", ")}).`);
        }
      }
    }
  }
  summary.recurrenceGroups = [...recurrence.keys()].length;
  summary.blockers = issues.filter(x => x.severity === "BLOCKER").length;
  summary.reviews = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion:1, phase:388, audit:"corrective-action-recurrence-control-effectiveness-monitoring",
    readOnly:true, mutated:false, evaluatedAt:new Date(now).toISOString(),
    status:summary.blockers ? "BLOCKED" : summary.reviews ? "REVIEW" : "PASS",
    summary, issues
  };
}

function selfTest() {
  const good = evaluate({ recurrencePolicy:{windowDays:90,threshold:2}, findings:[{
    id:"A", occurredAt:"2026-11-01", controlId:"C1", rootCauseKey:"RC1",
    correctiveAction:{status:"closed",effectivenessEvidence:"EV1"},
    controlMonitoring:{owner:"Ops",lastCheckedAt:"2026-12-20",maxAgeDays:30,evidence:"EV2",measuredValue:2,failureThreshold:5,thresholdDirection:"max"}
  }] });
  const bad = evaluate({ recurrencePolicy:{windowDays:90,threshold:2}, findings:[
    {id:"A",occurredAt:"2026-11-01",controlId:"C1",rootCauseKey:"RC1"},
    {id:"B",occurredAt:"2026-12-01",controlId:"C1",rootCauseKey:"RC1",
      controlMonitoring:{owner:"Ops",lastCheckedAt:"2026-01-01",maxAgeDays:10,evidence:"EV",measuredValue:9,failureThreshold:5,thresholdDirection:"max"}}
  ] });
  if (good.status !== "PASS" || bad.status !== "BLOCKED" || bad.summary.recurrenceBreaches !== 1 || bad.summary.monitoringBreaches !== 1)
    throw new Error("Phase 388 self-test failed");
  return {pass:true,cases:2};
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n"); return; }
  const i = args.indexOf("--input");
  if (i < 0 || !args[i+1]) throw new Error("Usage: node phase388...mjs --input register.json [--output report.json] [--self-test]");
  const report = evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8")));
  const output = JSON.stringify(report,null,2)+"\n";
  const o = args.indexOf("--output");
  if (o >= 0 && args[o+1]) fs.writeFileSync(args[o+1],output); else process.stdout.write(output);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1],"file:").href) main();

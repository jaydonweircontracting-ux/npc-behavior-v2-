#!/usr/bin/env node
/**
 * Phase 296 — supplier security-incident notification, cooperation and escalation audit.
 * Read-only evidence review. No network access and no repository mutation.
 */
import fs from "node:fs";

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => {
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};

export function evaluate(input) {
  const issues = [];
  const add = (code, severity, path, message) => issues.push({ code, severity, path, message });
  const suppliers = arr(input?.suppliers);
  const incidents = arr(input?.incidents);
  const supplierById = new Map(suppliers.filter(s => str(s?.id)).map(s => [str(s.id), s]));
  if (!suppliers.length) add("SUPPLIER_REGISTER_EMPTY", "REVIEW", "suppliers", "No supplier records were supplied.");
  if (!incidents.length) add("INCIDENT_REGISTER_EMPTY", "REVIEW", "incidents", "No supplier incident records were supplied.");

  for (const [i, s] of suppliers.entries()) {
    if (!str(s?.id)) add("SUPPLIER_ID_MISSING", "BLOCKED", `suppliers[${i}].id`, "Supplier identifier is required to link incident evidence.");
  }

  for (const [i, x] of incidents.entries()) {
    const p = `incidents[${i}]`;
    const id = str(x?.id);
    if (!id) add("INCIDENT_ID_MISSING", "BLOCKED", `${p}.id`, "Incident identifier is required.");
    if (!str(x?.supplierId) || !supplierById.has(str(x?.supplierId))) add("SUPPLIER_LINK_UNRESOLVED", "BLOCKED", `${p}.supplierId`, "Incident must link to a known supplier.");
    if (!str(x?.severity)) add("SEVERITY_UNRECORDED", "REVIEW", `${p}.severity`, "Record incident severity and rationale.");

    const obligation = x?.notificationObligation ?? {};
    if (obligation.required !== true && obligation.required !== false) add("NOTIFICATION_OBLIGATION_UNCLEAR", "REVIEW", `${p}.notificationObligation.required`, "Record whether supplier notification is contractually required.");
    if (obligation.required === true) {
      if (!str(obligation.deadlineRule) || !Number.isFinite(Number(obligation.deadlineHours)) || Number(obligation.deadlineHours) < 0)
        add("NOTIFICATION_DEADLINE_UNDEFINED", "BLOCKED", `${p}.notificationObligation`, "Required notification needs a documented deadline rule and non-negative deadlineHours.");
      const discovered = date(x.discoveredAt);
      const notified = date(x.notifiedAt);
      if (discovered === null) add("DISCOVERY_TIMESTAMP_MISSING", "BLOCKED", `${p}.discoveredAt`, "Record when the supplier or organization discovered the incident.");
      if (notified === null) add("NOTIFICATION_TIMESTAMP_MISSING", "BLOCKED", `${p}.notifiedAt`, "Record when notification was sent, or document why it is absent.");
      if (discovered !== null && notified !== null) {
        if (notified < discovered) add("NOTIFICATION_PRECEDES_DISCOVERY", "BLOCKED", `${p}.notifiedAt`, "Notification timestamp precedes discovery timestamp.");
        const hours = (notified - discovered) / 3600000;
        if (Number.isFinite(Number(obligation.deadlineHours)) && hours > Number(obligation.deadlineHours))
          add("NOTIFICATION_LATE", "REVIEW", `${p}.notifiedAt`, `Elapsed notification time (${hours.toFixed(2)}h) exceeds recorded contractual window (${Number(obligation.deadlineHours)}h).`);
      }
    }

    const details = x?.notificationDetails ?? {};
    for (const key of ["incidentSummary", "affectedServices", "dataTypes", "knownImpact", "containmentStatus", "contact"]) {
      if (!str(details[key])) add("NOTIFICATION_DETAIL_MISSING", "REVIEW", `${p}.notificationDetails.${key}`, `Notification evidence should include ${key}.`);
    }
    if (!arr(x?.evidence).some(e => str(e?.uri) || str(e?.reference)))
      add("INCIDENT_EVIDENCE_MISSING", "REVIEW", `${p}.evidence`, "Attach traceable notification, forensic, or incident evidence references.");

    const cooperation = x?.cooperation ?? {};
    for (const key of ["investigationSupport", "evidencePreservation", "statusUpdates", "namedContact"]) {
      if (cooperation[key] !== true && !str(cooperation[key]))
        add("COOPERATION_EVIDENCE_MISSING", "REVIEW", `${p}.cooperation.${key}`, `Record supplier cooperation evidence for ${key}.`);
    }

    const escalations = arr(x?.escalations);
    if (!escalations.length) add("ESCALATION_RECORDS_MISSING", "REVIEW", `${p}.escalations`, "Record applicable internal, customer, privacy, legal, insurer, and regulatory escalation decisions, including not-applicable rationale.");
    for (const [j, e] of escalations.entries()) {
      if (!str(e?.recipient) || !str(e?.decision) || !str(e?.at))
        add("ESCALATION_RECORD_INCOMPLETE", "REVIEW", `${p}.escalations[${j}]`, "Escalation record needs recipient, decision/rationale, and timestamp.");
      if (e?.required === true && !date(e.at))
        add("REQUIRED_ESCALATION_TIMESTAMP_INVALID", "BLOCKED", `${p}.escalations[${j}].at`, "Required escalation timestamp is missing or invalid.");
    }

    const response = x?.response ?? {};
    for (const key of ["containmentOwner", "containmentActions", "remediationOwner", "remediationPlan"]) {
      if (!str(response[key]) && !arr(response[key]).length)
        add("RESPONSE_COORDINATION_GAP", "REVIEW", `${p}.response.${key}`, `Record ${key} and its accountable owner/evidence.`);
    }
    if (x?.status === "closed") {
      if (!date(x.closedAt)) add("CLOSURE_TIMESTAMP_MISSING", "BLOCKED", `${p}.closedAt`, "Closed incident needs a valid closure timestamp.");
      if (!str(x.closureRationale)) add("CLOSURE_RATIONALE_MISSING", "REVIEW", `${p}.closureRationale`, "Document closure rationale and residual risk acceptance.");
      if (!arr(x.lessonsLearned).length) add("LESSONS_LEARNED_MISSING", "REVIEW", `${p}.lessonsLearned`, "Record lessons learned or an explicit not-applicable rationale.");
    }
  }

  const blocked = issues.some(x => x.severity === "BLOCKED");
  const review = issues.some(x => x.severity === "REVIEW");
  return {
    schemaVersion: 1, phase: 296, readOnly: true, mutated: false,
    status: blocked ? "BLOCKED" : review ? "REVIEW" : "PASS",
    summary: { suppliers: suppliers.length, incidents: incidents.length, issueCount: issues.length,
      blockedCount: issues.filter(x => x.severity === "BLOCKED").length,
      reviewCount: issues.filter(x => x.severity === "REVIEW").length },
    issues
  };
}

function selfTest() {
  const report = evaluate({suppliers:[{id:"s1"}],incidents:[{id:"i1",supplierId:"s1",severity:"high",
    notificationObligation:{required:true,deadlineRule:"within 24 hours",deadlineHours:24},
    discoveredAt:"2026-01-01T00:00:00Z",notifiedAt:"2026-01-01T01:00:00Z",
    notificationDetails:{incidentSummary:"x",affectedServices:"x",dataTypes:"x",knownImpact:"x",containmentStatus:"x",contact:"x"},
    evidence:[{uri:"evidence://notice"}],
    cooperation:{investigationSupport:true,evidencePreservation:true,statusUpdates:true,namedContact:"A"},
    escalations:[{recipient:"security lead",decision:"notified",at:"2026-01-01T02:00:00Z"}],
    response:{containmentOwner:"A",containmentActions:["isolated"],remediationOwner:"B",remediationPlan:"patch"},
    status:"closed",closedAt:"2026-01-02T00:00:00Z",closureRationale:"verified",lessonsLearned:["update playbook"]}]});
  if (report.status !== "PASS" || report.issues.length) throw new Error("Phase 296 self-test failed");
  return {status:"PASS",checks:1};
}

function main(argv) {
  if (argv.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(), null, 2)+"\n"); return; }
  const get = (flag) => { const i=argv.indexOf(flag); return i>=0 ? argv[i+1] : null; };
  const inputPath = get("--input");
  const outputPath = get("--output");
  if (!inputPath) throw new Error("Usage: node phase296-...mjs --input <register.json> [--output <report.json>] | --self-test");
  const raw = fs.readFileSync(inputPath, "utf8");
  const report = evaluate(JSON.parse(raw));
  const serialized = JSON.stringify(report, null, 2)+"\n";
  if (outputPath) fs.writeFileSync(outputPath, serialized); else process.stdout.write(serialized);
  if (report.status === "BLOCKED") process.exitCode = 2;
  else if (report.status === "REVIEW") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) main(process.argv.slice(2));

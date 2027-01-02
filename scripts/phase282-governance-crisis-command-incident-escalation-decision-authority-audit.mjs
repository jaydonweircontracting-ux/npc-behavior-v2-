#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const present = v => typeof v === "string" && v.trim().length > 0;
const dateOk = v => Number.isFinite(Date.parse(v));
const add = (issues, code, severity, message, ref) => issues.push({ code, severity, message, ...(ref ? { ref } : {}) });
export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  const incidents = Array.isArray(input.incidents) ? input.incidents : [];
  const commandRoles = Array.isArray(input.commandRoles) ? input.commandRoles : [];
  const escalationRules = Array.isArray(input.escalationRules) ? input.escalationRules : [];
  const decisions = Array.isArray(input.decisions) ? input.decisions : [];
  const handoffs = Array.isArray(input.handoffs) ? input.handoffs : [];
  const exercises = Array.isArray(input.commandExercises) ? input.commandExercises : [];
  const actions = Array.isArray(input.correctiveActions) ? input.correctiveActions : [];
  if (!incidents.length) add(issues, "INCIDENT_REGISTER_EMPTY", "critical", "No incident command records were supplied.");
  const incidentIds = new Set();
  for (const i of incidents) {
    if (!present(i?.id)) { add(issues, "INCIDENT_ID_MISSING", "high", "Incident lacks a stable identifier."); continue; }
    if (incidentIds.has(i.id)) add(issues, "INCIDENT_ID_DUPLICATE", "high", "Incident identifier is duplicated.", i.id);
    incidentIds.add(i.id);
    if (!present(i.severity) || !present(i.status) || !dateOk(i.openedAt)) add(issues, "INCIDENT_CLASSIFICATION_INCOMPLETE", "high", "Incident lacks severity, status, or opening timestamp.", i.id);
    if (i.severity === "critical" && (!present(i.commander) || !present(i.commandStructureRef))) add(issues, "CRITICAL_INCIDENT_COMMAND_MISSING", "critical", "Critical incident lacks an assigned commander or documented command structure.", i.id);
    if (i.status !== "closed" && dateOk(i.openedAt) && !present(i.currentSituationReportRef)) add(issues, "ACTIVE_INCIDENT_SITREP_MISSING", "high", "Active incident lacks a current situation-report evidence reference.", i.id);
    if (i.status === "closed" && (!dateOk(i.closedAt) || !present(i.closureApprovalRef))) add(issues, "INCIDENT_CLOSURE_EVIDENCE_MISSING", "high", "Closed incident lacks closure date or approval evidence.", i.id);
  }
  const roleIds = new Set();
  for (const r of commandRoles) {
    if (!present(r?.id)) { add(issues, "COMMAND_ROLE_ID_MISSING", "high", "Command role lacks a stable identifier."); continue; }
    if (roleIds.has(r.id)) add(issues, "COMMAND_ROLE_DUPLICATE", "high", "Command role identifier is duplicated.", r.id);
    roleIds.add(r.id);
    if (!present(r.roleName) || !present(r.primaryOwner) || !present(r.backupOwner)) add(issues, "COMMAND_ROLE_COVERAGE_INCOMPLETE", "high", "Command role lacks role name, primary owner, or backup owner.", r.id);
    if (!present(r.authorityRef)) add(issues, "COMMAND_ROLE_AUTHORITY_MISSING", "high", "Command role lacks documented authority reference.", r.id);
    if (r.critical === true && r.backupTested !== true) add(issues, "COMMAND_SUCCESSION_UNTESTED", "high", "Critical command-role succession has not been evidenced as tested.", r.id);
  }
  const ruleIds = new Set();
  for (const r of escalationRules) {
    if (!present(r?.id)) { add(issues, "ESCALATION_RULE_ID_MISSING", "high", "Escalation rule lacks a stable identifier."); continue; }
    if (ruleIds.has(r.id)) add(issues, "ESCALATION_RULE_DUPLICATE", "high", "Escalation rule identifier is duplicated.", r.id);
    ruleIds.add(r.id);
    if (!present(r.severity) || !present(r.thresholdDescription) || !present(r.targetRoleId)) add(issues, "ESCALATION_RULE_INCOMPLETE", "high", "Escalation rule lacks severity, threshold, or target role.", r.id);
    if (!roleIds.has(r.targetRoleId)) add(issues, "ESCALATION_TARGET_UNKNOWN", "high", "Escalation rule targets an unknown command role.", r.id);
    if (!Number.isFinite(Number(r.responseMinutes)) || Number(r.responseMinutes) <= 0) add(issues, "ESCALATION_RESPONSE_WINDOW_INVALID", "medium", "Escalation response window is missing or invalid.", r.id);
  }
  for (const i of incidents) {
    if (present(i?.escalationRuleId) && !ruleIds.has(i.escalationRuleId)) add(issues, "INCIDENT_ESCALATION_RULE_UNKNOWN", "high", "Incident references an unknown escalation rule.", i.id);
    if (i?.severity === "critical" && i?.status !== "closed" && i?.executiveNotified !== true) add(issues, "CRITICAL_EXECUTIVE_NOTIFICATION_MISSING", "high", "Active critical incident lacks evidence that executive notification occurred.", i.id);
  }
  const decisionIds = new Set();
  for (const d of decisions) {
    if (!present(d?.id)) { add(issues, "DECISION_ID_MISSING", "high", "Incident decision lacks a stable identifier."); continue; }
    if (decisionIds.has(d.id)) add(issues, "DECISION_ID_DUPLICATE", "high", "Decision identifier is duplicated.", d.id);
    decisionIds.add(d.id);
    if (!incidentIds.has(d.incidentId)) add(issues, "DECISION_INCIDENT_UNKNOWN", "high", "Decision references an unknown incident.", d.id);
    if (!present(d.decisionMaker) || !present(d.authorityRef) || !dateOk(d.decidedAt) || !present(d.decision)) add(issues, "DECISION_TRACEABILITY_INCOMPLETE", "high", "Decision lacks decision maker, authority, timestamp, or decision record.", d.id);
    if (!present(d.rationale) || !present(d.evidenceRef)) add(issues, "DECISION_RATIONALE_EVIDENCE_MISSING", "medium", "Decision lacks rationale or supporting evidence reference.", d.id);
    if (d.emergencyOverride === true && !present(d.postEventReviewRef)) add(issues, "EMERGENCY_OVERRIDE_REVIEW_MISSING", "high", "Emergency override lacks post-event review evidence.", d.id);
  }
  for (const h of handoffs) {
    if (!present(h?.id) || !incidentIds.has(h?.incidentId)) add(issues, "COMMAND_HANDOFF_LINK_INVALID", "high", "Handoff lacks identifier or references an unknown incident.", h?.id);
    if (!present(h.fromOwner) || !present(h.toOwner) || !dateOk(h.handedOffAt) || !present(h.acceptanceEvidenceRef)) add(issues, "COMMAND_HANDOFF_TRACEABILITY_MISSING", "high", "Handoff lacks source, recipient, timestamp, or acceptance evidence.", h?.id);
    if (h?.critical === true && !present(h.briefingEvidenceRef)) add(issues, "CRITICAL_HANDOFF_BRIEFING_MISSING", "high", "Critical handoff lacks briefing evidence.", h?.id);
  }
  for (const e of exercises) {
    if (!present(e?.id) || !present(e?.scenario) || !dateOk(e?.completedAt) || !present(e?.outcome)) add(issues, "COMMAND_EXERCISE_INCOMPLETE", "high", "Command exercise lacks identifier, scenario, date, or outcome.", e?.id);
    if (!present(e?.evidenceRef)) add(issues, "COMMAND_EXERCISE_EVIDENCE_MISSING", "high", "Command exercise lacks evidence reference.", e?.id);
    if (e?.outcome !== "passed" && !present(e?.findingsRef)) add(issues, "COMMAND_EXERCISE_FINDINGS_MISSING", "high", "Non-passing exercise lacks findings evidence.", e?.id);
    if (e?.criticalScenario === true && e?.outcome !== "passed") add(issues, "CRITICAL_COMMAND_EXERCISE_FAILED", "critical", "Critical command scenario did not pass.", e?.id);
  }
  for (const a of actions) {
    if (!present(a?.id) || !present(a?.owner) || !present(a?.status)) add(issues, "COMMAND_ACTION_INCOMPLETE", "high", "Command corrective action lacks identifier, owner, or status.", a?.id);
    if (a?.status !== "closed" && dateOk(a?.dueAt) && Date.parse(a.dueAt) < at.getTime()) add(issues, "COMMAND_ACTION_OVERDUE", "high", "Command corrective action is overdue.", a?.id);
    if (a?.status === "closed" && !present(a?.closureEvidenceRef)) add(issues, "COMMAND_ACTION_CLOSURE_EVIDENCE_MISSING", "medium", "Closed command corrective action lacks closure evidence.", a?.id);
  }
  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { incidents: incidents.length, commandRoles: commandRoles.length, escalationRules: escalationRules.length, decisions: decisions.length, handoffs: handoffs.length, commandExercises: exercises.length, correctiveActions: actions.length, issues: issues.length, critical, high }, issues };
}
function selfTest() {
  const goodInput = {
    incidents: [{ id: "inc-1", severity: "critical", status: "active", openedAt: "2026-12-20T00:00:00Z", commander: "lead-a", commandStructureRef: "ics/1", currentSituationReportRef: "sitrep/1", executiveNotified: true, escalationRuleId: "rule-1" }],
    commandRoles: [{ id: "role-1", roleName: "incident commander", primaryOwner: "lead-a", backupOwner: "lead-b", authorityRef: "authority/1", critical: true, backupTested: true }],
    escalationRules: [{ id: "rule-1", severity: "critical", thresholdDescription: "material service outage", targetRoleId: "role-1", responseMinutes: 10 }],
    decisions: [{ id: "decision-1", incidentId: "inc-1", decisionMaker: "lead-a", authorityRef: "authority/1", decidedAt: "2026-12-20T00:10:00Z", decision: "activate response", rationale: "service impact", evidenceRef: "evidence/1" }],
    handoffs: [{ id: "handoff-1", incidentId: "inc-1", fromOwner: "lead-a", toOwner: "lead-b", handedOffAt: "2026-12-20T01:00:00Z", acceptanceEvidenceRef: "acceptance/1", critical: true, briefingEvidenceRef: "briefing/1" }],
    commandExercises: [{ id: "exercise-1", scenario: "regional outage", completedAt: "2026-12-15T00:00:00Z", outcome: "passed", evidenceRef: "exercise/1", criticalScenario: true }],
    correctiveActions: [{ id: "action-1", owner: "continuity", status: "closed", closureEvidenceRef: "closure/1" }]
  };
  const good = evaluate(goodInput, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ incidents: [{ id: "inc-x", severity: "critical", status: "active", openedAt: "2026-12-01T00:00:00Z" }], commandExercises: [{ id: "ex-x", scenario: "critical event", completedAt: "2026-12-10T00:00:00Z", outcome: "failed", evidenceRef: "evidence/x", criticalScenario: true }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "CRITICAL_INCIDENT_COMMAND_MISSING") || !bad.issues.some(x => x.code === "CRITICAL_COMMAND_EXERCISE_FAILED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) { const p = path.resolve(ROOT, arg); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root."); return p; }
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase282-governance-crisis-command-incident-escalation-decision-authority-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}

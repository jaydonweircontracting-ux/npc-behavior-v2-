#!/usr/bin/env node
/**
 * Phase 413 — Evidence Retention Exception Escalation and Governance Decision Assurance Audit
 * Deterministic, read-only metadata audit. No network, filesystem writes, or mutation.
 */
import fs from "node:fs";

const asArray = value => Array.isArray(value) ? value : [];
const nonblank = value => typeof value === "string" && value.trim().length > 0;
const parseTime = value => {
  if (!nonblank(value)) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
};
const unique = values => new Set(values).size === values.length;

export function evaluate(input = {}, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = parseTime(nowValue);
  const issues = [];
  const add = (severity, code, path, message) => issues.push({ severity, code, path, message });
  if (now === null) add("BLOCKER", "INVALID_AUDIT_CLOCK", "now", "Audit clock must be a valid date-time.");
  const exceptions = asArray(input.exceptions);
  const escalations = asArray(input.escalations);
  const decisions = asArray(input.decisions);
  const policies = input.policy && typeof input.policy === "object" ? input.policy : {};
  const escalationSlaHours = Number.isFinite(policies.escalationSlaHours) && policies.escalationSlaHours >= 0 ? policies.escalationSlaHours : null;
  const acknowledgementSlaHours = Number.isFinite(policies.acknowledgementSlaHours) && policies.acknowledgementSlaHours >= 0 ? policies.acknowledgementSlaHours : null;
  const decisionSlaHours = Number.isFinite(policies.decisionSlaHours) && policies.decisionSlaHours >= 0 ? policies.decisionSlaHours : null;
  if (!Array.isArray(input.exceptions)) add("REVIEW", "EXCEPTIONS_NOT_ARRAY", "exceptions", "Exceptions collection is absent or not an array.");
  if (!Array.isArray(input.escalations)) add("REVIEW", "ESCALATIONS_NOT_ARRAY", "escalations", "Escalations collection is absent or not an array.");
  if (!Array.isArray(input.decisions)) add("REVIEW", "DECISIONS_NOT_ARRAY", "decisions", "Governance decisions collection is absent or not an array.");

  const exceptionIds = exceptions.map(x => x?.id).filter(nonblank);
  if (!unique(exceptionIds)) add("BLOCKER", "DUPLICATE_EXCEPTION_ID", "exceptions", "Exception identifiers must be unique.");
  const exceptionSet = new Set(exceptionIds);
  const escalationIds = escalations.map(x => x?.id).filter(nonblank);
  if (!unique(escalationIds)) add("BLOCKER", "DUPLICATE_ESCALATION_ID", "escalations", "Escalation identifiers must be unique.");
  const decisionIds = decisions.map(x => x?.id).filter(nonblank);
  if (!unique(decisionIds)) add("BLOCKER", "DUPLICATE_DECISION_ID", "decisions", "Decision identifiers must be unique.");

  const escalationByException = new Map();
  for (const [i, e] of escalations.entries()) {
    const p = `escalations[${i}]`;
    if (!nonblank(e?.id)) add("BLOCKER", "MISSING_ESCALATION_ID", p, "Escalation requires an identifier.");
    if (!nonblank(e?.exceptionId) || !exceptionSet.has(e.exceptionId)) add("BLOCKER", "ESCALATION_EXCEPTION_LINK_INVALID", p + ".exceptionId", "Escalation must link to a known exception.");
    else escalationByException.set(e.exceptionId, (escalationByException.get(e.exceptionId) || 0) + 1);
    if (!nonblank(e?.trigger)) add("REVIEW", "ESCALATION_TRIGGER_MISSING", p + ".trigger", "Record the trigger or reason for escalation.");
    if (!nonblank(e?.owner)) add("BLOCKER", "ESCALATION_OWNER_MISSING", p + ".owner", "Escalation requires an accountable owner.");
    if (!nonblank(e?.decisionAuthority)) add("REVIEW", "DECISION_AUTHORITY_MISSING", p + ".decisionAuthority", "Identify the role authorized to decide the escalation.");
    const raised = parseTime(e?.raisedAt);
    if (raised === null) add("BLOCKER", "ESCALATION_RAISED_AT_INVALID", p + ".raisedAt", "Escalation requires a valid raisedAt timestamp.");
    if (e?.acknowledgedAt != null) {
      const ack = parseTime(e.acknowledgedAt);
      if (ack === null) add("BLOCKER", "ACKNOWLEDGEMENT_TIME_INVALID", p + ".acknowledgedAt", "Acknowledgement timestamp is invalid.");
      else if (raised !== null && ack < raised) add("BLOCKER", "ACKNOWLEDGEMENT_PRECEDES_RAISE", p + ".acknowledgedAt", "Acknowledgement cannot precede escalation.");
    }
    if (e?.status === "acknowledged" && e?.acknowledgedAt == null) add("BLOCKER", "ACKNOWLEDGED_WITHOUT_TIMESTAMP", p, "Acknowledged status requires acknowledgedAt.");
    if (e?.status === "closed" && !nonblank(e?.closureEvidenceRef)) add("REVIEW", "ESCALATION_CLOSURE_EVIDENCE_MISSING", p + ".closureEvidenceRef", "Closed escalation should reference closure evidence.");
    if (e?.status === "decided" && !nonblank(e?.decisionId)) add("BLOCKER", "DECISION_LINK_MISSING", p + ".decisionId", "Decided escalation must link to a governance decision.");
    if (raised !== null && now !== null && e?.status !== "acknowledged" && e?.status !== "decided" && e?.status !== "closed" && acknowledgementSlaHours !== null && now - raised > acknowledgementSlaHours * 3600000)
      add("BLOCKER", "ACKNOWLEDGEMENT_OVERDUE", p, "Open escalation exceeded the configured acknowledgement SLA.");
    if (raised !== null && now !== null && escalationSlaHours !== null && now - raised > escalationSlaHours * 3600000 && !["decided","closed"].includes(e?.status))
      add("REVIEW", "ESCALATION_OPEN_BEYOND_SLA", p, "Escalation remains open beyond the configured escalation SLA.");
  }

  const decisionsById = new Map(decisions.filter(d => nonblank(d?.id)).map(d => [d.id, d]));
  for (const [i, d] of decisions.entries()) {
    const p = `decisions[${i}]`;
    if (!nonblank(d?.id)) add("BLOCKER", "MISSING_DECISION_ID", p, "Decision requires an identifier.");
    if (!nonblank(d?.escalationId) || !escalationIds.includes(d.escalationId)) add("BLOCKER", "DECISION_ESCALATION_LINK_INVALID", p + ".escalationId", "Decision must link to a known escalation.");
    if (!nonblank(d?.authority)) add("BLOCKER", "DECISION_AUTHORITY_MISSING", p + ".authority", "Decision authority must be recorded.");
    if (!nonblank(d?.outcome)) add("BLOCKER", "DECISION_OUTCOME_MISSING", p + ".outcome", "Decision outcome must be recorded.");
    if (!nonblank(d?.rationale)) add("REVIEW", "DECISION_RATIONALE_MISSING", p + ".rationale", "Decision rationale should be recorded.");
    if (!nonblank(d?.evidenceRef)) add("REVIEW", "DECISION_EVIDENCE_MISSING", p + ".evidenceRef", "Decision should reference supporting evidence.");
    const decided = parseTime(d?.decidedAt);
    if (decided === null) add("BLOCKER", "DECISION_TIME_INVALID", p + ".decidedAt", "Decision requires a valid decidedAt timestamp.");
    const escalation = escalations.find(e => e?.id === d?.escalationId);
    const raised = parseTime(escalation?.raisedAt);
    if (decided !== null && raised !== null && decided < raised) add("BLOCKER", "DECISION_PRECEDES_ESCALATION", p + ".decidedAt", "Decision cannot precede its escalation.");
    if (decided !== null && raised !== null && decisionSlaHours !== null && decided - raised > decisionSlaHours * 3600000)
      add("REVIEW", "DECISION_SLA_BREACHED", p, "Decision was recorded after the configured decision SLA.");
  }
  for (const [i, e] of escalations.entries()) {
    if (e?.decisionId && !decisionsById.has(e.decisionId)) add("BLOCKER", "ESCALATION_DECISION_LINK_INVALID", `escalations[${i}].decisionId`, "Escalation references a missing decision.");
    if (e?.status === "decided" && e?.decisionId && decisionsById.has(e.decisionId)) {
      const d = decisionsById.get(e.decisionId);
      if (d.escalationId !== e.id) add("BLOCKER", "DECISION_BACKLINK_MISMATCH", `escalations[${i}].decisionId`, "Decision backlink does not point to this escalation.");
    }
  }
  for (const [i, x] of exceptions.entries()) {
    const p = `exceptions[${i}]`;
    if (!nonblank(x?.id)) add("BLOCKER", "MISSING_EXCEPTION_ID", p, "Exception requires an identifier.");
    if (x?.status === "requires_escalation" && !escalationByException.has(x.id)) add("BLOCKER", "REQUIRED_ESCALATION_ABSENT", p, "Exception marked requires_escalation has no linked escalation.");
  }

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const reviews = issues.filter(x => x.severity === "REVIEW").length;
  return {
    schemaVersion: 1, phase: 413,
    audit: "evidence-retention-exception-escalation-and-governance-decision-assurance",
    readOnly: true, mutated: false, evaluatedAt: nowValue,
    status: blockers ? "BLOCKED" : reviews ? "REVIEW" : "PASS",
    issues,
    summary: {
      exceptionCount: exceptions.length, escalationCount: escalations.length, decisionCount: decisions.length,
      blockerCount: blockers, reviewCount: reviews,
      linkedEscalationExceptionCount: escalationByException.size,
      configuredSlaHours: { escalation: escalationSlaHours, acknowledgement: acknowledgementSlaHours, decision: decisionSlaHours }
    }
  };
}

function selfTest() {
  const clean = evaluate({
    exceptions: [{id:"EX-1",status:"requires_escalation"}],
    escalations: [{id:"ES-1",exceptionId:"EX-1",trigger:"retention hold conflict",owner:"Records lead",decisionAuthority:"Governance chair",raisedAt:"2027-01-01T00:00:00Z",acknowledgedAt:"2027-01-01T01:00:00Z",status:"decided",decisionId:"D-1"}],
    decisions: [{id:"D-1",escalationId:"ES-1",authority:"Governance chair",outcome:"renew",rationale:"Hold remains active",evidenceRef:"EV-1",decidedAt:"2027-01-01T02:00:00Z"}],
    policy:{acknowledgementSlaHours:4,decisionSlaHours:24}
  }, "2027-01-02T00:00:00Z");
  if (clean.status !== "PASS") throw new Error("clean fixture should pass");
  const bad = evaluate({
    exceptions:[{id:"EX-1",status:"requires_escalation"}],
    escalations:[{id:"ES-1",exceptionId:"EX-1",raisedAt:"2026-12-30T00:00:00Z",status:"open"}],
    decisions:[]
  }, "2027-01-02T00:00:00Z");
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "ESCALATION_OWNER_MISSING")) throw new Error("invalid fixture should block");
  return {clean:clean.status,invalid:bad.status,assertions:2};
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(), null, 2) + "\n");
} else {
  const args = process.argv.slice(2);
  const inputFlag = args.indexOf("--input");
  const outputFlag = args.indexOf("--output");
  const input = inputFlag >= 0 ? JSON.parse(fs.readFileSync(args[inputFlag + 1], "utf8")) : {};
  const result = evaluate(input, input.auditClock || "2027-01-02T00:00:00.000Z");
  const rendered = JSON.stringify(result, null, 2) + "\n";
  if (outputFlag >= 0) fs.writeFileSync(args[outputFlag + 1], rendered);
  else process.stdout.write(rendered);
}

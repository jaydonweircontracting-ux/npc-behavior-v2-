#!/usr/bin/env node
/** Phase 405 — Monitoring Escalation, Incident Response and Corrective Action Accountability Audit. */
import fs from "node:fs";

const str = v => typeof v === "string" ? v.trim() : "";
const list = v => Array.isArray(v) ? v : [];
const timestamp = v => {
  if (typeof v !== "string" || !v.trim()) return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const validId = v => !!str(v);
const add = (issues, severity, code, entityId, message) =>
  issues.push({ severity, code, entityId: str(entityId) || null, message });

export function evaluate(input = {}, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = timestamp(nowValue);
  if (now === null) throw new TypeError("nowValue must be a valid ISO date");
  const issues = [];
  const policies = list(input.escalationPolicies);
  const incidents = list(input.incidents);
  const acknowledgments = list(input.acknowledgments);
  const actions = list(input.correctiveActions);
  const evidence = list(input.evidence);
  const policyMap = new Map();
  const incidentMap = new Map();
  const actionMap = new Map();
  const evidenceRefs = new Set();
  const unique = (items, label) => {
    const seen = new Set();
    for (const item of items) {
      const id = str(item?.id);
      if (!id) add(issues, "BLOCKER", label + "_ID_MISSING", null, label + " record has no ID.");
      else if (seen.has(id)) add(issues, "BLOCKER", label + "_ID_DUPLICATE", id, "Duplicate " + label + " ID.");
      else seen.add(id);
    }
  };
  unique(policies, "POLICY");
  unique(incidents, "INCIDENT");
  unique(acknowledgments, "ACKNOWLEDGMENT");
  unique(actions, "ACTION");
  unique(evidence, "EVIDENCE");

  for (const p of policies) {
    const id = str(p.id);
    if (id) policyMap.set(id, p);
    if (!str(p.owner)) add(issues, "REVIEW", "POLICY_OWNER_MISSING", id, "Escalation policy has no accountable owner.");
    if (!str(p.status)) add(issues, "REVIEW", "POLICY_STATUS_MISSING", id, "Escalation policy status is missing.");
    if (!Array.isArray(p.levels) || p.levels.length === 0) {
      add(issues, "REVIEW", "POLICY_LEVELS_MISSING", id, "Escalation policy has no escalation levels.");
      continue;
    }
    const seenLevels = new Set();
    for (const level of p.levels) {
      if (!Number.isInteger(level.level) || level.level < 1 || seenLevels.has(level.level))
        add(issues, "REVIEW", "POLICY_LEVEL_INVALID", id, "Escalation levels must have unique positive integer numbers.");
      seenLevels.add(level.level);
      if (!str(level.owner) && !str(level.role))
        add(issues, "REVIEW", "POLICY_LEVEL_OWNER_MISSING", id, "An escalation level has no owner or responsible role.");
      if (!Number.isFinite(level.acknowledgmentMinutes) || level.acknowledgmentMinutes <= 0)
        add(issues, "REVIEW", "POLICY_ACK_WINDOW_INVALID", id, "Escalation acknowledgment window must be positive minutes.");
    }
  }

  for (const e of evidence) {
    const ref = str(e.reference);
    if (!ref) add(issues, "REVIEW", "EVIDENCE_REFERENCE_MISSING", e.id, "Evidence record has no reference.");
    else if (evidenceRefs.has(ref)) add(issues, "REVIEW", "EVIDENCE_REFERENCE_DUPLICATE", e.id, "Evidence reference is duplicated.");
    else evidenceRefs.add(ref);
    if (!timestamp(e.capturedAt)) add(issues, "REVIEW", "EVIDENCE_CAPTURE_DATE_INVALID", e.id, "Evidence capture date is missing or invalid.");
    else if (timestamp(e.capturedAt) > now) add(issues, "REVIEW", "EVIDENCE_CAPTURE_FUTURE", e.id, "Evidence capture date is in the future.");
    if (!str(e.kind)) add(issues, "REVIEW", "EVIDENCE_KIND_MISSING", e.id, "Evidence kind is missing.");
  }

  const ackByIncident = new Map();
  for (const a of acknowledgments) {
    const iid = str(a.incidentId);
    if (!str(a.acknowledger)) add(issues, "REVIEW", "ACKNOWLEDGER_MISSING", a.id, "Acknowledgment has no named responder.");
    const at = timestamp(a.acknowledgedAt);
    if (at === null) add(issues, "REVIEW", "ACKNOWLEDGMENT_DATE_INVALID", a.id, "Acknowledgment timestamp is missing or invalid.");
    else if (at > now) add(issues, "REVIEW", "ACKNOWLEDGMENT_FUTURE", a.id, "Acknowledgment is dated in the future.");
    if (!incidentMap.has(iid) && !incidents.some(x => str(x.id) === iid))
      add(issues, "BLOCKER", "ACK_INCIDENT_UNKNOWN", a.id, "Acknowledgment references an unknown incident.");
    const bucket = ackByIncident.get(iid) || [];
    bucket.push(a);
    ackByIncident.set(iid, bucket);
  }

  const actionByIncident = new Map();
  for (const action of actions) {
    const iid = str(action.incidentId);
    if (!incidents.some(x => str(x.id) === iid))
      add(issues, "BLOCKER", "ACTION_INCIDENT_UNKNOWN", action.id, "Corrective action references an unknown incident.");
    if (!str(action.owner)) add(issues, "REVIEW", "ACTION_OWNER_MISSING", action.id, "Corrective action has no accountable owner.");
    if (!str(action.status)) add(issues, "REVIEW", "ACTION_STATUS_MISSING", action.id, "Corrective action status is missing.");
    const due = timestamp(action.dueAt);
    if (due === null) add(issues, "REVIEW", "ACTION_DUE_DATE_INVALID", action.id, "Corrective action due date is missing or invalid.");
    const completed = timestamp(action.completedAt);
    if (str(action.status).toUpperCase() === "CLOSED" || str(action.status).toUpperCase() === "COMPLETE") {
      if (completed === null) add(issues, "REVIEW", "ACTION_COMPLETION_DATE_MISSING", action.id, "Closed corrective action has no completion date.");
      if (!str(action.evidenceRef)) add(issues, "REVIEW", "ACTION_CLOSURE_EVIDENCE_MISSING", action.id, "Closed corrective action has no closure evidence reference.");
      else if (!evidenceRefs.has(str(action.evidenceRef))) add(issues, "REVIEW", "ACTION_CLOSURE_EVIDENCE_UNREGISTERED", action.id, "Corrective action closure evidence is not registered.");
    } else if (due !== null && due < now) {
      add(issues, "REVIEW", "ACTION_OVERDUE", action.id, "Open corrective action is past its due date.");
    }
    const bucket = actionByIncident.get(iid) || [];
    bucket.push(action);
    actionByIncident.set(iid, bucket);
    if (completed !== null && completed > now) add(issues, "REVIEW", "ACTION_COMPLETION_FUTURE", action.id, "Corrective action completion is dated in the future.");
  }

  const incidentResults = [];
  for (const incident of incidents) {
    const id = str(incident.id);
    if (!id) continue;
    incidentMap.set(id, incident);
    const policyId = str(incident.policyId);
    const policy = policyMap.get(policyId);
    if (!policy) add(issues, "BLOCKER", "INCIDENT_POLICY_UNKNOWN", id, "Incident references an unknown escalation policy.");
    if (!str(incident.severity)) add(issues, "REVIEW", "INCIDENT_SEVERITY_MISSING", id, "Incident severity is missing.");
    if (!str(incident.status)) add(issues, "REVIEW", "INCIDENT_STATUS_MISSING", id, "Incident status is missing.");
    const opened = timestamp(incident.openedAt);
    if (opened === null) add(issues, "REVIEW", "INCIDENT_OPEN_DATE_INVALID", id, "Incident openedAt is missing or invalid.");
    else if (opened > now) add(issues, "REVIEW", "INCIDENT_OPEN_DATE_FUTURE", id, "Incident is dated in the future.");
    if (!str(incident.owner)) add(issues, "REVIEW", "INCIDENT_OWNER_MISSING", id, "Incident has no accountable owner.");
    const incidentAcks = (ackByIncident.get(id) || []).filter(a => timestamp(a.acknowledgedAt) !== null && timestamp(a.acknowledgedAt) <= now);
    const incidentActions = actionByIncident.get(id) || [];
    const isOpen = !["CLOSED", "RESOLVED"].includes(str(incident.status).toUpperCase());
    let acknowledgmentDeadline = null;
    let acknowledgmentOverdue = false;
    if (policy && Array.isArray(policy.levels) && policy.levels.length && opened !== null) {
      const first = [...policy.levels].sort((a,b) => a.level - b.level)[0];
      if (Number.isFinite(first.acknowledgmentMinutes) && first.acknowledgmentMinutes > 0) {
        acknowledgmentDeadline = opened + first.acknowledgmentMinutes * 60000;
        acknowledgmentOverdue = incidentAcks.length === 0 && isOpen && now > acknowledgmentDeadline;
        if (acknowledgmentOverdue) add(issues, "REVIEW", "INCIDENT_ACK_OVERDUE", id, "Open incident has no acknowledgment within the first escalation-level window.");
      }
    }
    if (isOpen && incidentActions.length === 0) add(issues, "REVIEW", "INCIDENT_NO_CORRECTIVE_ACTION", id, "Open incident has no linked corrective action.");
    if (!isOpen && incidentActions.some(a => !["CLOSED","COMPLETE"].includes(str(a.status).toUpperCase())))
      add(issues, "REVIEW", "INCIDENT_CLOSED_WITH_OPEN_ACTIONS", id, "Incident is closed while linked corrective actions remain open.");
    if (!isOpen && !str(incident.resolutionEvidenceRef)) add(issues, "REVIEW", "INCIDENT_RESOLUTION_EVIDENCE_MISSING", id, "Closed incident has no resolution evidence reference.");
    if (!isOpen && str(incident.resolutionEvidenceRef) && !evidenceRefs.has(str(incident.resolutionEvidenceRef)))
      add(issues, "REVIEW", "INCIDENT_RESOLUTION_EVIDENCE_UNREGISTERED", id, "Incident resolution evidence is not registered.");
    incidentResults.push({
      incidentId:id, policyId:policyId||null, status:str(incident.status)||null,
      acknowledgmentCount:incidentAcks.length, acknowledgmentDeadline:acknowledgmentDeadline===null?null:new Date(acknowledgmentDeadline).toISOString(),
      acknowledgmentOverdue, correctiveActionCount:incidentActions.length, openCorrectiveActions:incidentActions.filter(a=>!["CLOSED","COMPLETE"].includes(str(a.status).toUpperCase())).length
    });
  }
  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  return {
    schemaVersion:1, phase:405, audit:"monitoring-escalation-incident-response-corrective-action-accountability",
    readOnly:true, mutated:false, evaluatedAt:new Date(now).toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS", issues,
    summary:{
      escalationPolicies:policies.length, incidents:incidents.length, acknowledgments:acknowledgments.length,
      correctiveActions:actions.length, evidenceRecords:evidence.length,
      overdueAcknowledgments:incidentResults.filter(x=>x.acknowledgmentOverdue).length,
      openCorrectiveActions:actions.filter(a=>!["CLOSED","COMPLETE"].includes(str(a.status).toUpperCase())).length,
      blockers, reviewItems:issues.length-blockers
    },
    incidents:incidentResults
  };
}

export function selfTest() {
  const fixture = {
    escalationPolicies:[{id:"POL1",owner:"operations",status:"ACTIVE",levels:[
      {level:1,owner:"on-call",acknowledgmentMinutes:30},{level:2,role:"manager",acknowledgmentMinutes:120}
    ]}],
    incidents:[{id:"INC1",policyId:"POL1",severity:"HIGH",status:"OPEN",openedAt:"2027-01-01T00:00:00Z",owner:"incident-lead"}],
    acknowledgments:[{id:"ACK1",incidentId:"INC1",acknowledger:"on-call",acknowledgedAt:"2027-01-01T00:10:00Z"}],
    correctiveActions:[{id:"ACT1",incidentId:"INC1",owner:"engineer",status:"OPEN",dueAt:"2027-01-10T00:00:00Z"}],
    evidence:[]
  };
  const first=evaluate(fixture),second=evaluate(fixture);
  if(first.status!=="PASS"||JSON.stringify(first)!==JSON.stringify(second)||first.mutated!==false) throw new Error("clean deterministic fixture failed");
  const late={...fixture,acknowledgments:[]};
  const lateReport=evaluate(late);
  if(!lateReport.issues.some(x=>x.code==="INCIDENT_ACK_OVERDUE")) throw new Error("overdue acknowledgment was not detected");
  const invalid=evaluate({...fixture,incidents:[{...fixture.incidents[0],policyId:"MISSING"}]});
  if(invalid.status!=="BLOCKED"||!invalid.issues.some(x=>x.code==="INCIDENT_POLICY_UNKNOWN")) throw new Error("unknown escalation policy was not blocked");
  const closed=evaluate({...fixture,incidents:[{...fixture.incidents[0],status:"CLOSED",resolutionEvidenceRef:"NOPE"}]});
  if(!closed.issues.some(x=>x.code==="INCIDENT_RESOLUTION_EVIDENCE_UNREGISTERED")) throw new Error("unregistered closure evidence was not detected");
  const invalidClockThrows=(()=>{try{evaluate({}, "not-a-date");return false}catch(e){return e instanceof TypeError}})();
  if(!invalidClockThrows) throw new Error("invalid audit clock was accepted");
  return {phase:405,clean:first.status,lateAcknowledgment:lateReport.status,unknownPolicy:invalid.status,closedEvidence:closed.status,assertions:8,deterministic:true,readOnly:true};
}

const entry = process.argv[1] || "";
if (entry.endsWith("phase405-monitoring-escalation-incident-response-corrective-action-accountability-audit.mjs")) {
  if (process.argv.includes("--self-test")) {
    process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
  } else {
    const args=process.argv.slice(2), inputIndex=args.indexOf("--input");
    if(inputIndex<0||!args[inputIndex+1]) {
      process.stderr.write("Usage: node scripts/phase405-monitoring-escalation-incident-response-corrective-action-accountability-audit.mjs --input register.json [--output report.json] [--self-test]\n");
      process.exitCode=2;
    } else {
      const report=evaluate(JSON.parse(fs.readFileSync(args[inputIndex+1],"utf8")));
      const outputIndex=args.indexOf("--output"), json=JSON.stringify(report,null,2)+"\n";
      if(outputIndex>=0&&args[outputIndex+1]) fs.writeFileSync(args[outputIndex+1],json);
      else process.stdout.write(json);
      if(report.status==="BLOCKED") process.exitCode=2;
      else if(report.status==="REVIEW") process.exitCode=1;
    }
  }
}

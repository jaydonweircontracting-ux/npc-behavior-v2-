#!/usr/bin/env node
/**
 * Phase 389 — Control Remediation Prioritization and Escalation Effectiveness.
 * Read-only deterministic governance register audit.
 */
import fs from "node:fs";

const parseDate = value => {
  if (typeof value !== "string" || !value.trim()) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
};
const has = value => typeof value === "string" && value.trim().length > 0;
const array = value => Array.isArray(value) ? value : [];
const push = (issues, severity, code, path, message) =>
  issues.push({ severity, code, path, message });
const DAY = 86400000;

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = parseDate(nowValue);
  if (now === null) throw new Error("nowValue must be a valid ISO date");
  const issues = [];
  if (!Array.isArray(input?.remediations))
    push(issues, "BLOCKER", "REMEDIATIONS_MISSING", "remediations", "A remediation register array is required.");
  const remediations = array(input?.remediations);
  const ids = new Set();
  const summary = { remediations:remediations.length, priorityMismatches:0, overdueActions:0,
    escalationsRequired:0, escalationsLate:0, escalationAcknowledgementGaps:0,
    acceptedRisks:0, unapprovedAcceptances:0, blockers:0, reviews:0 };
  const policy = input?.policy ?? {};
  const weights = policy.weights ?? { impact:0.4, urgency:0.35, exposure:0.25 };
  const weightValues = [Number(weights.impact),Number(weights.urgency),Number(weights.exposure)];
  if (!weightValues.every(Number.isFinite) || weightValues.some(x=>x<0) ||
      Math.abs(weightValues.reduce((a,b)=>a+b,0)-1)>0.000001)
    push(issues,"BLOCKER","PRIORITY_WEIGHTS_INVALID","policy.weights","Priority weights must be nonnegative and sum to one.");
  const thresholds = policy.priorityThresholds ?? { critical:80, high:60, medium:35 };
  const escalationByPriority = policy.escalationHours ?? { critical:4, high:24, medium:72, low:168 };

  for (let i=0;i<remediations.length;i++) {
    const r=remediations[i] ?? {};
    const p=`remediations[${i}]`;
    if (!has(r.id)) push(issues,"BLOCKER","REMEDIATION_ID_MISSING",p+".id","Remediation requires a stable ID.");
    else if(ids.has(r.id)) push(issues,"BLOCKER","REMEDIATION_ID_DUPLICATE",p+".id","Remediation ID is duplicated.");
    else ids.add(r.id);
    if (!has(r.owner)) push(issues,"REVIEW","OWNER_MISSING",p+".owner","Remediation has no accountable owner.");
    if (!has(r.decisionMaker)) push(issues,"REVIEW","DECISION_MAKER_MISSING",p+".decisionMaker","No accountable prioritization/acceptance decision-maker is named.");
    if (!["open","in-progress","pending-escalation","pending-validation","closed","risk-accepted"].includes(r.status))
      push(issues,"REVIEW","STATUS_INVALID",p+".status","Remediation status is missing or unsupported.");

    const scores=[Number(r.impact),Number(r.urgency),Number(r.exposure)];
    if (!scores.every(Number.isFinite) || scores.some(x=>x<0||x>100)) {
      push(issues,"REVIEW","RISK_SCORE_INVALID",p,"Impact, urgency, and exposure must be numeric scores from 0 to 100.");
      continue;
    }
    const score=scores.reduce((sum,value,index)=>sum+value*(Number.isFinite(weightValues[index])?weightValues[index]:[0.4,0.35,0.25][index]),0);
    let expected="low";
    if(score>=Number(thresholds.critical)) expected="critical";
    else if(score>=Number(thresholds.high)) expected="high";
    else if(score>=Number(thresholds.medium)) expected="medium";
    if (!["critical","high","medium","low"].includes(r.priority))
      push(issues,"REVIEW","PRIORITY_INVALID",p+".priority","Priority must be critical, high, medium, or low.");
    else if(r.priority!==expected) {
      summary.priorityMismatches++;
      push(issues,"REVIEW","PRIORITY_SCORE_MISMATCH",p+".priority",`Recorded priority ${r.priority} differs from score-derived priority ${expected} (score ${score.toFixed(2)}).`);
    }

    const due=parseDate(r.dueAt);
    if(due===null) push(issues,"REVIEW","DUE_DATE_INVALID",p+".dueAt","A valid remediation due date is required.");
    else if(due<now && !["closed","risk-accepted"].includes(r.status)) {
      summary.overdueActions++;
      push(issues,"BLOCKER","REMEDIATION_OVERDUE",p+".dueAt","Remediation is overdue and unresolved.");
    }

    const escalationHours=Number(escalationByPriority[expected]);
    const detected=parseDate(r.detectedAt);
    if(detected===null) push(issues,"REVIEW","DETECTION_DATE_INVALID",p+".detectedAt","A valid detection timestamp is required to evaluate escalation.");
    else if(Number.isFinite(escalationHours)&&escalationHours>=0) {
      const requiredAt=detected+escalationHours*3600000;
      const needsEscalation=now>=requiredAt && !["closed","risk-accepted"].includes(r.status);
      if(needsEscalation) {
        summary.escalationsRequired++;
        const e=r.escalation ?? {};
        const sent=parseDate(e.sentAt), acknowledged=parseDate(e.acknowledgedAt);
        if(sent===null || sent>now || sent>requiredAt) {
          summary.escalationsLate++;
          push(issues,"BLOCKER","ESCALATION_MISSED_OR_LATE",p+".escalation.sentAt","Required escalation is missing or was sent after its deadline.");
        }
        if(sent!==null && (acknowledged===null || acknowledged<sent || acknowledged>now)) {
          summary.escalationAcknowledgementGaps++;
          push(issues,"REVIEW","ESCALATION_ACK_MISSING",p+".escalation.acknowledgedAt","Escalation has no valid acknowledgement.");
        }
        if(!has(e.recipient)) push(issues,"REVIEW","ESCALATION_RECIPIENT_MISSING",p+".escalation.recipient","Escalation recipient is not recorded.");
      }
    } else push(issues,"BLOCKER","ESCALATION_POLICY_INVALID", "policy.escalationHours."+expected,"Escalation hours must be a nonnegative number.");

    if(r.status==="risk-accepted") {
      summary.acceptedRisks++;
      const a=r.riskAcceptance ?? {};
      if(!has(a.approver)||!parseDate(a.approvedAt)||!has(a.rationale)||!parseDate(a.expiresAt)||parseDate(a.expiresAt)<=now) {
        summary.unapprovedAcceptances++;
        push(issues,"BLOCKER","RISK_ACCEPTANCE_INCOMPLETE",p+".riskAcceptance","Risk acceptance needs approver, approval date, rationale, and future expiry.");
      }
    }
    if(r.status==="closed" && !has(r.closureEvidence))
      push(issues,"BLOCKER","CLOSURE_EVIDENCE_MISSING",p+".closureEvidence","Closed remediation has no closure evidence reference.");
  }
  summary.blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  summary.reviews=issues.filter(x=>x.severity==="REVIEW").length;
  return {schemaVersion:1,phase:389,audit:"control-remediation-prioritization-escalation-effectiveness",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),
    status:summary.blockers?"BLOCKED":summary.reviews?"REVIEW":"PASS",summary,issues};
}

function selfTest() {
  const base={policy:{weights:{impact:0.4,urgency:0.35,exposure:0.25},priorityThresholds:{critical:80,high:60,medium:35},escalationHours:{critical:4,high:24,medium:72,low:168}},
    remediations:[{id:"R1",owner:"Lead",decisionMaker:"Director",status:"in-progress",impact:90,urgency:90,exposure:80,priority:"critical",detectedAt:"2027-01-01T00:00:00Z",dueAt:"2027-01-10T00:00:00Z",escalation:{sentAt:"2027-01-01T01:00:00Z",acknowledgedAt:"2027-01-01T02:00:00Z",recipient:"Director"}}]};
  const good=evaluate(base).status==="PASS";
  const bad=evaluate({remediations:[{id:"R2",status:"open",impact:100,urgency:100,exposure:100,priority:"low",detectedAt:"2026-12-01",dueAt:"2026-12-02"}]});
  if(!good||bad.status!=="BLOCKED"||bad.summary.overdueActions!==1||bad.summary.escalationsLate!==1)
    throw new Error("Phase 389 self-test failed");
  return {pass:true,cases:2};
}

function main(){
  const args=process.argv.slice(2);
  if(args.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
  const i=args.indexOf("--input");
  if(i<0||!args[i+1])throw new Error("Usage: node phase389...mjs --input remediation.json [--output report.json] [--self-test]");
  const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8")));
  const output=JSON.stringify(report,null,2)+"\n";
  const o=args.indexOf("--output");
  if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],output);else process.stdout.write(output);
  if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

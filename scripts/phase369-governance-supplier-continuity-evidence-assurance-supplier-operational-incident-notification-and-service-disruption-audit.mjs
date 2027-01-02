#!/usr/bin/env node
/**
 * Phase 369 — Supplier operational incident notification and service disruption.
 * Deterministic, read-only audit of supplied incident metadata.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const date=v=>{if(!str(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],suppliers=arr(input?.suppliers),incidents=arr(input?.incidents),actions=arr(input?.correctiveActions),supplierIds=new Set(suppliers.map(x=>str(x?.id)).filter(Boolean)),incidentIds=new Set();
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier records supplied.");
 for(const [i,x] of incidents.entries()){
  const p="incidents["+i+"]",id=str(x?.id),sid=str(x?.supplierId),severity=str(x?.severity).toLowerCase(),status=str(x?.status).toLowerCase();
  if(!id)add(issues,"BLOCKER","INCIDENT_ID_MISSING",p,"Incident ID missing.");
  else if(incidentIds.has(id))add(issues,"BLOCKER","INCIDENT_ID_DUPLICATE",p,"Incident ID duplicated.");else incidentIds.add(id);
  if(!supplierIds.has(sid))add(issues,"BLOCKER","INCIDENT_SUPPLIER_UNRESOLVED",p,"Incident supplier does not resolve.");
  if(!str(x?.title)||!str(x?.description))add(issues,"REVIEW","INCIDENT_DESCRIPTION_INCOMPLETE",p,"Incident title or description missing.");
  if(!["low","medium","high","critical"].includes(severity))add(issues,"BLOCKER","INCIDENT_SEVERITY_INVALID",p,"Severity is missing or unrecognized.");
  if(!date(x?.detectedAt))add(issues,"BLOCKER","DETECTION_TIME_MISSING",p,"Incident detection time missing.");
  if(!date(x?.startedAt))add(issues,"REVIEW","DISRUPTION_START_MISSING",p,"Service disruption start time missing.");
  if(x?.serviceDisrupted===true&&!date(x?.restoredAt)&&status==="resolved")add(issues,"REVIEW","RESTORATION_TIME_MISSING",p,"Resolved disruption has no restoration time.");
  if(date(x?.restoredAt)&&date(x?.startedAt)&&date(x.restoredAt)<date(x.startedAt))add(issues,"BLOCKER","RESTORATION_BEFORE_START",p,"Restoration precedes disruption start.");
  if(!str(x?.affectedServices))add(issues,"REVIEW","AFFECTED_SERVICES_MISSING",p,"Affected services/systems missing.");
  if(!str(x?.impactSummary))add(issues,"REVIEW","CUSTOMER_IMPACT_MISSING",p,"Customer/business impact summary missing.");
  if(!str(x?.incidentOwner))add(issues,"REVIEW","INCIDENT_OWNER_MISSING",p,"Incident response owner missing.");
  if(x?.notificationRequired===true){
   const notified=date(x?.notifiedAt),due=date(x?.notificationDueAt);
   if(!notified)add(issues,"BLOCKER","REQUIRED_NOTIFICATION_MISSING",p,"Required supplier incident notice has no sent date.");
   if(!str(x?.notificationEvidence))add(issues,"REVIEW","NOTIFICATION_EVIDENCE_MISSING",p,"Notification delivery evidence reference missing.");
   if(due&&notified&&notified>due)add(issues,"BLOCKER","CONTRACTUAL_NOTICE_LATE",p,"Notification is recorded after the contractual deadline.");
   if(due&& !notified&&due<now)add(issues,"BLOCKER","NOTIFICATION_DEADLINE_MISSED",p,"Required notification deadline passed without a recorded notice.");
  }
  if(["high","critical"].includes(severity)&&!str(x?.escalationReference))add(issues,"BLOCKER","SEVERE_INCIDENT_ESCALATION_MISSING",p,"High/critical incident lacks escalation reference.");
  if(x?.regulatoryAssessmentRequired===true&&!str(x?.regulatoryAssessmentReference))add(issues,"REVIEW","REGULATORY_ASSESSMENT_MISSING",p,"Required regulatory notification assessment reference missing.");
  if(x?.recoveryRequired===true){
   if(!date(x?.recoveryStartedAt))add(issues,"REVIEW","RECOVERY_START_MISSING",p,"Recovery start time missing.");
   if(!str(x?.recoveryMilestones))add(issues,"REVIEW","RECOVERY_MILESTONES_MISSING",p,"Recovery milestones missing.");
   if(status==="resolved"&&!str(x?.recoveryValidationReference))add(issues,"REVIEW","RECOVERY_VALIDATION_MISSING",p,"Resolved incident lacks recovery validation reference.");
  }
  if(status==="resolved"&&!date(x?.resolvedAt))add(issues,"REVIEW","RESOLUTION_DATE_MISSING",p,"Resolved incident lacks resolution date.");
  if(status!=="resolved"&&status!=="closed"&&date(x?.nextUpdateDueAt)&&date(x.nextUpdateDueAt)<now)
   add(issues,"BLOCKER","INCIDENT_UPDATE_OVERDUE",p,"Open incident's next update deadline is overdue.");
  if(status==="closed"&&!str(x?.postIncidentReviewReference))add(issues,"REVIEW","POST_INCIDENT_REVIEW_MISSING",p,"Closed incident lacks post-incident review reference.");
 }
 for(const [i,a] of actions.entries()){
  const p="correctiveActions["+i+"]",iid=str(a?.incidentId),status=str(a?.status).toLowerCase();
  if(!incidentIds.has(iid))add(issues,"BLOCKER","ACTION_INCIDENT_UNRESOLVED",p,"Corrective action does not resolve to an incident.");
  if(!str(a?.owner))add(issues,"REVIEW","ACTION_OWNER_MISSING",p,"Corrective action owner missing.");
  if(!date(a?.dueAt))add(issues,"REVIEW","ACTION_DUE_DATE_MISSING",p,"Corrective action due date missing.");
  else if(date(a.dueAt)<now&&status!=="closed")add(issues,"BLOCKER","CORRECTIVE_ACTION_OVERDUE",p,"Incident corrective action is overdue.");
  if(status==="closed"&&!str(a?.closureEvidence))add(issues,"REVIEW","ACTION_CLOSURE_EVIDENCE_MISSING",p,"Closed corrective action lacks closure evidence.");
  if(a?.repeatIncident===true&&!str(a?.rootCauseReference))add(issues,"REVIEW","REPEAT_INCIDENT_ROOT_CAUSE_MISSING",p,"Repeat incident lacks root-cause review reference.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:369,audit:"Supplier operational incident notification and service disruption",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,incidents:incidents.length,correctiveActions:actions.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1"}],incidents:[{id:"i1",supplierId:"s1",title:"Service outage",description:"Regional hosting outage",severity:"high",status:"resolved",detectedAt:"2026-12-01T10:00:00Z",startedAt:"2026-12-01T09:30:00Z",restoredAt:"2026-12-01T12:00:00Z",resolvedAt:"2026-12-01T13:00:00Z",serviceDisrupted:true,affectedServices:"API",impactSummary:"Customer requests failed",incidentOwner:"Operations",notificationRequired:true,notifiedAt:"2026-12-01T10:15:00Z",notificationDueAt:"2026-12-01T11:00:00Z",notificationEvidence:"notice/1",escalationReference:"escalation/1",recoveryRequired:true,recoveryStartedAt:"2026-12-01T10:30:00Z",recoveryMilestones:"restore; validate",recoveryValidationReference:"validation/1"}],correctiveActions:[]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.incidents[0].notifiedAt="2026-12-01T12:00:00Z";
 if(evaluate(bad).status!=="BLOCKED")throw new Error("late notification should BLOCK");
 return "2 self-tests passed";
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase369-audit.mjs --input register.json [--output report.json] [--self-test]");const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),v=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],v);else process.stdout.write(v);process.exitCode=r.status==="BLOCKED"?2:r.status==="REVIEW"?1:0;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

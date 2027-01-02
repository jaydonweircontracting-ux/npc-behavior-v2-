#!/usr/bin/env node
/**
 * Phase 398 — Remediation Sustainment Monitoring and Reopening Governance
 * Read-only deterministic audit of post-closure monitoring metadata.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(v===undefined||v===null||v==="")return null;const d=new Date(v);return Number.isFinite(d.getTime())?d:null;};
const add=(out,severity,code,message,records=[])=>out.push({severity,code,message,records:[...new Set(records)].sort()});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(!now)throw new TypeError("nowValue must be a valid date");
 const controls=Array.isArray(input?.controls)?input.controls:[],reviews=Array.isArray(input?.reviews)?input.reviews:[],events=Array.isArray(input?.events)?input.events:[],actions=Array.isArray(input?.actions)?input.actions:[];
 const issues=[],controlMap=new Map(),reviewIds=new Set(),actionIds=new Set();
 for(const [i,c0] of controls.entries()){
  const c=c0&&typeof c0==="object"?c0:{},id=str(c.id)||`control-${i+1}`;
  if(controlMap.has(id))add(issues,"BLOCKER","DUPLICATE_CONTROL_ID","Sustainment control identifier is duplicated.",[id]);else controlMap.set(id,c);
  if(c.status==="closed"||c.status==="sustainment"){
   if(!str(c.owner))add(issues,"REVIEW","SUSTAINMENT_OWNER_MISSING","Closed control has no sustainment owner.",[id]);
   if(!dt(c.lastValidatedAt))add(issues,"REVIEW","LAST_VALIDATION_MISSING","No valid last-validation date is recorded.",[id]);
   if(!dt(c.nextReviewAt))add(issues,"REVIEW","NEXT_REVIEW_MISSING","No next sustainment review date is recorded.",[id]);
   else if(dt(c.nextReviewAt)<=now)add(issues,"BLOCKER","SUSTAINMENT_REVIEW_OVERDUE","Sustainment review is due or overdue.",[id]);
   if(!str(c.monitoringEvidenceReference))add(issues,"REVIEW","MONITORING_EVIDENCE_MISSING","Monitoring evidence reference is missing.",[id]);
   if(dt(c.lastValidatedAt)&&c.evidenceFreshnessDays!==undefined){
    const n=Number(c.evidenceFreshnessDays);
    if(!Number.isFinite(n)||n<0)add(issues,"REVIEW","FRESHNESS_LIMIT_INVALID","Evidence freshness limit must be a non-negative number of days.",[id]);
    else if(now.getTime()-dt(c.lastValidatedAt).getTime()>n*86400000)add(issues,"BLOCKER","EVIDENCE_STALE","Last validation evidence exceeds the configured freshness limit.",[id]);
   }
  }
 }
 for(const [i,r0] of reviews.entries()){
  const r=r0&&typeof r0==="object"?r0:{},id=str(r.id)||`review-${i+1}`,cid=str(r.controlId),c=controlMap.get(cid);
  if(reviewIds.has(id))add(issues,"BLOCKER","DUPLICATE_REVIEW_ID","Monitoring review identifier is duplicated.",[id]);reviewIds.add(id);
  if(!c)add(issues,"REVIEW","REVIEW_CONTROL_UNLINKED","Monitoring review references an unknown control.",[id,cid||"MISSING_CONTROL_ID"]);
  if(!dt(r.reviewedAt))add(issues,"REVIEW","REVIEW_DATE_MISSING","Monitoring review date is missing or invalid.",[id]);
  if(!str(r.reviewer))add(issues,"REVIEW","REVIEWER_MISSING","Monitoring reviewer is missing.",[id]);
  if(!str(r.evidenceReference))add(issues,"REVIEW","REVIEW_EVIDENCE_MISSING","Monitoring review evidence reference is missing.",[id]);
  if(r.outcome==="breach"||r.outcome==="deteriorated")add(issues,"BLOCKER","SUSTAINMENT_THRESHOLD_BREACH","Monitoring review records a threshold breach or deterioration.",[id,cid]);
  if(r.outcome==="ineffective"&&c&&c.status!=="reopened")add(issues,"BLOCKER","INEFFECTIVE_CONTROL_NOT_REOPENED","Ineffective sustainment review has not moved its control to reopened status.",[id,cid]);
 }
 for(const [i,e0] of events.entries()){
  const e=e0&&typeof e0==="object"?e0:{},id=str(e.id)||`event-${i+1}`,cid=str(e.controlId),c=controlMap.get(cid);
  if(!c)add(issues,"REVIEW","EVENT_CONTROL_UNLINKED","Sustainment event references an unknown control.",[id,cid||"MISSING_CONTROL_ID"]);
  if(!dt(e.occurredAt))add(issues,"REVIEW","EVENT_DATE_MISSING","Sustainment event date is missing or invalid.",[id]);
  if(["threshold_breach","recurrence","material_change","ineffective_review"].includes(e.trigger)){
   if(!str(e.reopeningId))add(issues,"BLOCKER","REOPENING_TRIGGER_UNACTIONED","A defined reopening trigger has no reopening record identifier.",[id,cid]);
   else if(c&&c.status!=="reopened")add(issues,"BLOCKER","REOPENING_STATUS_MISMATCH","A triggered control is not marked reopened.",[id,cid]);
  }
 }
 for(const [i,a0] of actions.entries()){
  const a=a0&&typeof a0==="object"?a0:{},id=str(a.id)||`action-${i+1}`,cid=str(a.controlId);
  if(actionIds.has(id))add(issues,"BLOCKER","DUPLICATE_ACTION_ID","Supplemental action identifier is duplicated.",[id]);actionIds.add(id);
  if(!controlMap.has(cid))add(issues,"REVIEW","SUPPLEMENTAL_ACTION_UNLINKED","Supplemental remediation action references an unknown control.",[id,cid||"MISSING_CONTROL_ID"]);
  if(!str(a.owner))add(issues,"REVIEW","SUPPLEMENTAL_ACTION_OWNER_MISSING","Supplemental remediation action owner is missing.",[id]);
  if(!str(a.plan))add(issues,"REVIEW","SUPPLEMENTAL_ACTION_PLAN_MISSING","Supplemental remediation plan is missing.",[id]);
  if(!dt(a.dueAt))add(issues,"REVIEW","SUPPLEMENTAL_ACTION_DUE_MISSING","Supplemental remediation due date is missing or invalid.",[id]);
  else if(dt(a.dueAt)<=now&&a.status!=="closed")add(issues,"BLOCKER","SUPPLEMENTAL_ACTION_OVERDUE","Supplemental remediation action is overdue.",[id]);
 }
 const rank={BLOCKER:0,REVIEW:1};issues.sort((a,b)=>rank[a.severity]-rank[b.severity]||a.code.localeCompare(b.code)||a.records.join(",").localeCompare(b.records.join(",")));
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:398,audit:"remediation-sustainment-monitoring-and-reopening-governance",
  readOnly:true,mutated:false,evaluatedAt:now.toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
  summary:{controlCount:controls.length,reviewCount:reviews.length,eventCount:events.length,actionCount:actions.length,
   blockerCount:blockers,reviewIssueCount:issues.length-blockers},issues};
}
function selfTest(){
 const good={controls:[{id:"C1",status:"sustainment",owner:"owner",lastValidatedAt:"2026-12-20",
  nextReviewAt:"2027-02-01",monitoringEvidenceReference:"evidence://monitor",evidenceFreshnessDays:60}],
  reviews:[{id:"R1",controlId:"C1",reviewedAt:"2026-12-22",reviewer:"reviewer",evidenceReference:"evidence://r1",outcome:"effective"}],
  events:[],actions:[]};
 if(evaluate(good).status!=="PASS")throw new Error("Valid sustainment fixture should PASS");
 const bad={...good,controls:[{...good.controls[0],nextReviewAt:"2026-12-31"}],
  events:[{id:"E1",controlId:"C1",occurredAt:"2026-12-31",trigger:"threshold_breach"}]};
 const report=evaluate(bad);
 if(!report.issues.some(x=>x.code==="SUSTAINMENT_REVIEW_OVERDUE")||
  !report.issues.some(x=>x.code==="REOPENING_TRIGGER_UNACTIONED"))throw new Error("Expected overdue and reopening blockers");
 process.stdout.write("Phase 398 self-test: PASS\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
 const i=process.argv.indexOf("--input");
 if(i<0||!process.argv[i+1]){process.stderr.write("Usage: node audit.mjs --input register.json [--output report.json] [--self-test]\\n");process.exitCode=2;}
 else{
  const input=JSON.parse(fs.readFileSync(process.argv[i+1],"utf8")),report=evaluate(input,process.env.AUDIT_NOW||"2027-01-02T00:00:00.000Z");
  const output=JSON.stringify(report,null,2)+"\\n",o=process.argv.indexOf("--output");
  if(o>=0&&process.argv[o+1])fs.writeFileSync(process.argv[o+1],output);else process.stdout.write(output);
  if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
 }
}

#!/usr/bin/env node
/**
 * Phase 363 — Supplier remediation monitoring and contractual escalation.
 * Deterministic, read-only register metadata audit.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const time=v=>{if(!str(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
const add=(issues,severity,code,path,message)=>issues.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=time(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],suppliers=arr(input?.suppliers),actions=arr(input?.remediationActions),reviews=arr(input?.monitoringReviews),escalations=arr(input?.escalations);
 const supplierIds=new Set(suppliers.map(x=>str(x?.id)).filter(Boolean));
 const actionIds=new Set();
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier records supplied.");
 for(const [i,s] of suppliers.entries()){
  const p=`suppliers[${i}]`;
  if(!str(s?.id))add(issues,"BLOCKER","SUPPLIER_ID_MISSING",p,"Supplier ID missing.");
  if(!str(s?.owner))add(issues,"REVIEW","SUPPLIER_OWNER_MISSING",p,"Supplier relationship owner missing.");
 }
 for(const [i,a] of actions.entries()){
  const p=`remediationActions[${i}]`,id=str(a?.id),status=str(a?.status).toLowerCase();
  if(!id)add(issues,"BLOCKER","ACTION_ID_MISSING",p,"Remediation action ID missing.");
  else if(actionIds.has(id))add(issues,"BLOCKER","ACTION_ID_DUPLICATE",p,"Remediation action ID duplicated.");else actionIds.add(id);
  if(!supplierIds.has(str(a?.supplierId)))add(issues,"BLOCKER","ACTION_SUPPLIER_UNRESOLVED",p,"Action supplier reference does not resolve.");
  if(!str(a?.findingReference))add(issues,"REVIEW","FINDING_REFERENCE_MISSING",p,"Source finding or issue reference missing.");
  if(!str(a?.owner))add(issues,"REVIEW","ACTION_OWNER_MISSING",p,"Accountable remediation owner missing.");
  if(!str(a?.commitment))add(issues,"REVIEW","COMMITMENT_MISSING",p,"Required corrective commitment is not described.");
  const due=time(a?.dueAt);
  if(due===null)add(issues,"REVIEW","DUE_DATE_MISSING",p,"Remediation due date missing.");
  else if(due<now&&!["closed","accepted"].includes(status))add(issues,"BLOCKER","REMEDIATION_OVERDUE",p,"Open remediation action is past due.");
  if(status!=="closed"&&!str(a?.nextMilestoneAt))add(issues,"REVIEW","NEXT_MILESTONE_MISSING",p,"Open action has no next milestone date.");
  if(status==="closed"&&!str(a?.closureEvidence))add(issues,"REVIEW","CLOSURE_EVIDENCE_MISSING",p,"Closed action lacks closure evidence reference.");
  if(status==="accepted"&&(!str(a?.riskOwner)||!time(a?.acceptanceExpiresAt)))add(issues,"REVIEW","RISK_ACCEPTANCE_INCOMPLETE",p,"Accepted action lacks risk owner or acceptance expiry.");
  if(a?.repeatFinding===true&&a?.rootCauseReviewed!==true)add(issues,"REVIEW","REPEAT_FINDING_ROOT_CAUSE_UNREVIEWED",p,"Repeat finding lacks recorded root-cause review.");
  if(a?.contractualBreach===true&&!str(a?.escalationId))add(issues,"BLOCKER","BREACH_NOT_ESCALATED",p,"Contractual breach has no linked escalation record.");
 }
 for(const [i,r] of reviews.entries()){
  const p=`monitoringReviews[${i}]`;
  if(!supplierIds.has(str(r?.supplierId)))add(issues,"REVIEW","REVIEW_SUPPLIER_UNRESOLVED",p,"Monitoring review supplier reference does not resolve.");
  if(!str(r?.reviewer))add(issues,"REVIEW","REVIEWER_MISSING",p,"Monitoring reviewer missing.");
  if(!time(r?.reviewedAt))add(issues,"REVIEW","REVIEW_DATE_MISSING",p,"Monitoring review date missing.");
  if(!Array.isArray(r?.actionIds)||!r.actionIds.length)add(issues,"REVIEW","REVIEW_ACTION_LINKS_MISSING",p,"Review is not linked to remediation actions.");
  else for(const id of r.actionIds)if(!actionIds.has(str(id)))add(issues,"REVIEW","REVIEW_ACTION_UNRESOLVED",p,`Action reference '${str(id)}' does not resolve.`);
  if(r?.progressClaimed===true&&!str(r?.progressEvidence))add(issues,"REVIEW","PROGRESS_EVIDENCE_MISSING",p,"Progress is claimed without an evidence reference.");
  if(r?.milestoneMissed===true&&!str(r?.recoveryPlanReference))add(issues,"REVIEW","MISSED_MILESTONE_RECOVERY_MISSING",p,"Missed milestone has no recovery-plan reference.");
 }
 const escalationIds=new Set();
 for(const [i,e] of escalations.entries()){
  const p=`escalations[${i}]`,id=str(e?.id);
  if(!id)add(issues,"BLOCKER","ESCALATION_ID_MISSING",p,"Escalation ID missing.");
  else if(escalationIds.has(id))add(issues,"BLOCKER","ESCALATION_ID_DUPLICATE",p,"Escalation ID duplicated.");else escalationIds.add(id);
  if(!str(e?.trigger))add(issues,"REVIEW","ESCALATION_TRIGGER_MISSING",p,"Escalation trigger is not recorded.");
  if(!str(e?.decisionOwner))add(issues,"REVIEW","DECISION_OWNER_MISSING",p,"Escalation decision owner missing.");
  if(!time(e?.raisedAt))add(issues,"REVIEW","ESCALATION_DATE_MISSING",p,"Escalation date missing.");
  if(!str(e?.contractReference))add(issues,"REVIEW","CONTRACT_REFERENCE_MISSING",p,"Relevant contractual provision reference missing.");
  if(!str(e?.decision))add(issues,"REVIEW","ESCALATION_DECISION_MISSING",p,"Decision or current disposition missing.");
  if(str(e?.status).toLowerCase()==="resolved"&&!str(e?.resolutionEvidence))add(issues,"REVIEW","RESOLUTION_EVIDENCE_MISSING",p,"Resolved escalation lacks evidence reference.");
  if(str(e?.status).toLowerCase()!=="resolved"&&time(e?.responseDueAt)!==null&&time(e.responseDueAt)<now)add(issues,"BLOCKER","ESCALATION_RESPONSE_OVERDUE",p,"Escalation response deadline has passed.");
 }
 for(const [i,a] of actions.entries()){
  if(str(a?.escalationId)&&!escalationIds.has(str(a.escalationId)))add(issues,"REVIEW","ACTION_ESCALATION_UNRESOLVED",`remediationActions[${i}]`,"Linked escalation ID does not resolve.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:363,audit:"Supplier remediation monitoring and contractual escalation",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),
  status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,remediationActions:actions.length,monitoringReviews:reviews.length,escalations:escalations.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1",owner:"Vendor manager"}],remediationActions:[{id:"a1",supplierId:"s1",findingReference:"F-1",owner:"Ops",commitment:"Replace component",dueAt:"2027-02-01",nextMilestoneAt:"2027-01-15",status:"open"}],monitoringReviews:[],escalations:[]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.remediationActions[0].dueAt="2026-12-01";
 if(evaluate(bad).status!=="BLOCKED")throw new Error("overdue action should BLOCK");
 return "2 self-tests passed";
}
function main(){
 const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase363...mjs --input register.json [--output report.json] [--self-test]");
 const result=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),s=JSON.stringify(result,null,2)+"\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],s);else process.stdout.write(s);
 process.exitCode=result.status==="BLOCKED"?2:result.status==="REVIEW"?1:0;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

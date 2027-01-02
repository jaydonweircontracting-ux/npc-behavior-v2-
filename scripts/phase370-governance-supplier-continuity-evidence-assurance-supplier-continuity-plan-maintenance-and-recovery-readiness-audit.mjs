#!/usr/bin/env node
/**
 * Phase 370 — Supplier continuity plan maintenance and recovery readiness.
 * Deterministic, read-only audit of supplied continuity metadata.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const date=v=>{if(!str(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],suppliers=arr(input?.suppliers),plans=arr(input?.continuityPlans),dependencies=arr(input?.recoveryDependencies),exercises=arr(input?.recoveryExercises);
 const supplierIds=new Set(suppliers.map(x=>str(x?.id)).filter(Boolean)),planIds=new Set();
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier records supplied.");
 for(const [i,p] of plans.entries()){
  const path="continuityPlans["+i+"]",id=str(p?.id),sid=str(p?.supplierId),status=str(p?.status).toLowerCase();
  if(!id)add(issues,"BLOCKER","PLAN_ID_MISSING",path,"Continuity plan ID missing.");
  else if(planIds.has(id))add(issues,"BLOCKER","PLAN_ID_DUPLICATE",path,"Continuity plan ID duplicated.");else planIds.add(id);
  if(!supplierIds.has(sid))add(issues,"BLOCKER","PLAN_SUPPLIER_UNRESOLVED",path,"Plan supplier does not resolve.");
  if(!str(p?.owner))add(issues,"REVIEW","PLAN_OWNER_MISSING",path,"Continuity plan owner missing.");
  if(!date(p?.approvedAt)||!str(p?.approvedBy))add(issues,"REVIEW","PLAN_APPROVAL_INCOMPLETE",path,"Plan approval date or approver missing.");
  if(!date(p?.lastReviewedAt))add(issues,"REVIEW","PLAN_REVIEW_DATE_MISSING",path,"Last plan review date missing.");
  const due=date(p?.nextReviewDueAt);
  if(!due)add(issues,"REVIEW","PLAN_NEXT_REVIEW_MISSING",path,"Next plan review date missing.");
  else if(due<now)add(issues,"BLOCKER","PLAN_REVIEW_OVERDUE",path,"Continuity plan review is overdue.");
  if(!str(p?.version))add(issues,"REVIEW","PLAN_VERSION_MISSING",path,"Plan version missing.");
  if(!str(p?.scope))add(issues,"REVIEW","PLAN_SCOPE_MISSING",path,"Covered service/process scope missing.");
  if(!str(p?.activationCriteria))add(issues,"REVIEW","ACTIVATION_CRITERIA_MISSING",path,"Plan activation criteria missing.");
  if(!str(p?.escalationContacts))add(issues,"REVIEW","ESCALATION_CONTACTS_MISSING",path,"Recovery escalation contacts missing.");
  if(!str(p?.communicationsPlanReference))add(issues,"REVIEW","COMMUNICATIONS_PLAN_MISSING",path,"Communications plan reference missing.");
  if(!str(p?.recoveryResources))add(issues,"REVIEW","RECOVERY_RESOURCES_MISSING",path,"Recovery resources/capacity not documented.");
  if(!str(p?.alternateSiteOrMode))add(issues,"REVIEW","ALTERNATE_RECOVERY_MODE_MISSING",path,"Alternate site or recovery mode missing.");
  const rto=Number(p?.rtoMinutes),rpo=Number(p?.rpoMinutes);
  if(!Number.isFinite(rto)||rto<=0)add(issues,"BLOCKER","RTO_INVALID",path,"Positive numeric RTO in minutes is required.");
  if(!Number.isFinite(rpo)||rpo<0)add(issues,"BLOCKER","RPO_INVALID",path,"Non-negative numeric RPO in minutes is required.");
  if(status==="active"&&!str(p?.planEvidenceReference))add(issues,"REVIEW","PLAN_EVIDENCE_MISSING",path,"Active plan lacks a document/evidence reference.");
  if(p?.contactValidationRequired===true&&!date(p?.contactsLastValidatedAt))add(issues,"REVIEW","CONTACT_VALIDATION_MISSING",path,"Required contact validation has no date.");
  if(date(p?.contactsLastValidatedAt)&&p?.contactValidationMaxAgeDays>0){
   const age=(now-date(p.contactsLastValidatedAt))/86400000;
   if(age>p.contactValidationMaxAgeDays)add(issues,"BLOCKER","CONTACTS_STALE",path,"Recovery contacts exceed the configured maximum age.");
  }
  if(p?.rtoTargetMinutes!==undefined&&Number.isFinite(Number(p.rtoTargetMinutes))&&Number.isFinite(rto)&&rto>Number(p.rtoTargetMinutes))
   add(issues,"BLOCKER","RTO_EXCEEDS_TARGET",path,"Supplier RTO exceeds the required target.");
  if(p?.rpoTargetMinutes!==undefined&&Number.isFinite(Number(p.rpoTargetMinutes))&&Number.isFinite(rpo)&&rpo>Number(p.rpoTargetMinutes))
   add(issues,"BLOCKER","RPO_EXCEEDS_TARGET",path,"Supplier RPO exceeds the required target.");
 }
 for(const [i,d] of dependencies.entries()){
  const path="recoveryDependencies["+i+"]",pid=str(d?.planId);
  if(!planIds.has(pid))add(issues,"BLOCKER","DEPENDENCY_PLAN_UNRESOLVED",path,"Recovery dependency does not resolve to a continuity plan.");
  if(!str(d?.dependencyName))add(issues,"REVIEW","DEPENDENCY_NAME_MISSING",path,"Dependency name missing.");
  if(!str(d?.dependencyOwner))add(issues,"REVIEW","DEPENDENCY_OWNER_MISSING",path,"Dependency owner missing.");
  if(!str(d?.recoverySequence))add(issues,"REVIEW","RECOVERY_SEQUENCE_MISSING",path,"Dependency recovery sequence/order missing.");
  if(d?.critical===true&&!str(d?.fallbackReference))add(issues,"BLOCKER","CRITICAL_DEPENDENCY_FALLBACK_MISSING",path,"Critical recovery dependency has no fallback reference.");
 }
 for(const [i,e] of exercises.entries()){
  const path="recoveryExercises["+i+"]",pid=str(e?.planId),status=str(e?.status).toLowerCase();
  if(!planIds.has(pid))add(issues,"BLOCKER","EXERCISE_PLAN_UNRESOLVED",path,"Exercise does not resolve to a continuity plan.");
  if(!date(e?.performedAt))add(issues,"REVIEW","EXERCISE_DATE_MISSING",path,"Recovery exercise date missing.");
  if(!str(e?.scenario))add(issues,"REVIEW","EXERCISE_SCENARIO_MISSING",path,"Exercise scenario missing.");
  if(!str(e?.participants))add(issues,"REVIEW","EXERCISE_PARTICIPANTS_MISSING",path,"Exercise participants missing.");
  if(!str(e?.outcome))add(issues,"REVIEW","EXERCISE_OUTCOME_MISSING",path,"Exercise outcome missing.");
  if(status==="passed"&&(!str(e?.evidenceReference)||!str(e?.measuredRtoMinutes)||e?.measuredRpoMinutes===undefined))
   add(issues,"REVIEW","EXERCISE_MEASUREMENT_INCOMPLETE",path,"Passed exercise lacks evidence or measured recovery objectives.");
  if(typeof e?.measuredRtoMinutes==="number"&&typeof e?.requiredRtoMinutes==="number"&&e.measuredRtoMinutes>e.requiredRtoMinutes)
   add(issues,"BLOCKER","EXERCISE_RTO_FAILED",path,"Measured recovery time exceeded required RTO.");
  if(typeof e?.measuredRpoMinutes==="number"&&typeof e?.requiredRpoMinutes==="number"&&e.measuredRpoMinutes>e.requiredRpoMinutes)
   add(issues,"BLOCKER","EXERCISE_RPO_FAILED",path,"Measured recovery point exceeded required RPO.");
  if(status==="failed"&&!str(e?.remediationReference))add(issues,"REVIEW","FAILED_EXERCISE_REMEDIATION_MISSING",path,"Failed exercise lacks remediation reference.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:370,audit:"Supplier continuity plan maintenance and recovery readiness",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,continuityPlans:plans.length,recoveryDependencies:dependencies.length,recoveryExercises:exercises.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1"}],continuityPlans:[{id:"p1",supplierId:"s1",owner:"BCM lead",approvedAt:"2026-12-01",approvedBy:"Risk committee",lastReviewedAt:"2026-12-01",nextReviewDueAt:"2027-06-01",version:"3",scope:"Hosted service",activationCriteria:"Declared outage",escalationContacts:"contacts/1",communicationsPlanReference:"comms/1",recoveryResources:"Standby capacity",alternateSiteOrMode:"Secondary region",rtoMinutes:120,rpoMinutes:30,rtoTargetMinutes:180,rpoTargetMinutes:60,status:"active",planEvidenceReference:"plan/1",contactValidationRequired:true,contactsLastValidatedAt:"2026-12-20",contactValidationMaxAgeDays:90}],recoveryDependencies:[{planId:"p1",dependencyName:"Identity provider",dependencyOwner:"Security",recoverySequence:"1",critical:true,fallbackReference:"fallback/1"}],recoveryExercises:[{planId:"p1",performedAt:"2026-12-15",scenario:"Regional outage",participants:"Supplier and customer",outcome:"Recovered",status:"passed",evidenceReference:"exercise/1",measuredRtoMinutes:90,requiredRtoMinutes:120,measuredRpoMinutes:10,requiredRpoMinutes:30}]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.continuityPlans[0].nextReviewDueAt="2026-12-01";
 if(evaluate(bad).status!=="BLOCKED")throw new Error("overdue plan review should BLOCK");
 return "2 self-tests passed";
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase370-audit.mjs --input register.json [--output report.json] [--self-test]");const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),v=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],v);else process.stdout.write(v);process.exitCode=r.status==="BLOCKED"?2:r.status==="REVIEW"?1:0;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

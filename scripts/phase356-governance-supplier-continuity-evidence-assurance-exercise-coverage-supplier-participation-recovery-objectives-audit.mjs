#!/usr/bin/env node
/**
 * Phase 356 — Exercise coverage, supplier participation and recovery objectives.
 * Read-only metadata audit. Does not contact suppliers or execute recovery tests.
 */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(now===null)throw new Error("nowValue must be a valid date");
 const issues=[],suppliers=arr(input?.criticalSuppliers),risks=arr(input?.continuityRisks),objectives=arr(input?.recoveryObjectives),exercises=arr(input?.coverageExercises),participation=arr(input?.supplierParticipation);
 const sets={supplier:new Set(),risk:new Set(),objective:new Set(),exercise:new Set(),participation:new Set()};
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 const unique=(o,set,path,kind)=>{const id=s(o?.id);if(!id)add("BLOCKER",kind+"_ID_MISSING",path,"Record requires a stable identifier.");else if(set.has(id))add("BLOCKER",kind+"_ID_DUPLICATE",path,"Duplicate identifier: "+id+".");else set.add(id);return id;};
 const supplierIds=new Set(),riskIds=new Set(),objectiveIds=new Set(),exerciseIds=new Set();
 suppliers.forEach((x,i)=>{const p=`criticalSuppliers[${i}]`,id=unique(x,sets.supplier,p,"SUPPLIER");if(id)supplierIds.add(id);
  if(!s(x?.name)||!s(x?.criticality))add("REVIEW","SUPPLIER_PROFILE_INCOMPLETE",p,"Record supplier name and criticality tier.");
  if(!s(x?.businessService)||!s(x?.owner))add("REVIEW","SUPPLIER_SERVICE_OR_OWNER_MISSING",p,"Identify the supported business service and internal owner.");
  if(x?.critical===true&&!s(x?.continuityPlanRef))add("BLOCKER","CRITICAL_SUPPLIER_PLAN_MISSING",p,"Critical supplier lacks a continuity-plan reference.");
  if(!s(x?.lastReviewedAt)||dt(x.lastReviewedAt)===null)add("REVIEW","SUPPLIER_REVIEW_DATE_MISSING",p,"Record a valid continuity review date.");
  else if(dt(x.lastReviewedAt)<now-366*86400000)add("REVIEW","SUPPLIER_REVIEW_STALE",p,"Supplier continuity review is more than 366 days old.");
 });
 risks.forEach((r,i)=>{const p=`continuityRisks[${i}]`,id=unique(r,sets.risk,p,"RISK");if(id)riskIds.add(id);
  if(!s(r?.description)||!s(r?.impact))add("REVIEW","RISK_DESCRIPTION_OR_IMPACT_MISSING",p,"Describe the continuity risk and business impact.");
  if(!s(r?.supplierId)||!supplierIds.has(s(r.supplierId)))add("BLOCKER","RISK_SUPPLIER_UNRESOLVED",p,"Risk does not link to a registered critical supplier.");
  if(!s(r?.scenario))add("REVIEW","RISK_SCENARIO_MISSING",p,"Define an exercise scenario that tests this risk.");
  if(!s(r?.riskOwner))add("REVIEW","RISK_OWNER_MISSING",p,"Assign a continuity risk owner.");
 });
 objectives.forEach((o,i)=>{const p=`recoveryObjectives[${i}]`,id=unique(o,sets.objective,p,"OBJECTIVE");if(id)objectiveIds.add(id);
  if(!s(o?.supplierId)||!supplierIds.has(s(o.supplierId)))add("BLOCKER","OBJECTIVE_SUPPLIER_UNRESOLVED",p,"Recovery objective does not link to a known supplier.");
  for(const field of ["rtoMinutes","rpoMinutes"]){if(!Number.isFinite(Number(o?.[field]))||Number(o[field])<0)add("BLOCKER","RECOVERY_OBJECTIVE_INVALID",p,field+" must be a non-negative number.");}
  if(!s(o?.approvedBy)||!s(o?.approvalRef))add("BLOCKER","RECOVERY_OBJECTIVE_UNAPPROVED",p,"RTO/RPO objectives require an approver and approval reference.");
  if(!s(o?.measurementMethod))add("REVIEW","OBJECTIVE_MEASUREMENT_METHOD_MISSING",p,"Document how the recovery objective will be measured.");
  if(!s(o?.lastValidatedAt)||dt(o.lastValidatedAt)===null)add("REVIEW","OBJECTIVE_VALIDATION_DATE_MISSING",p,"Record the latest objective validation date.");
 });
 exercises.forEach((e,i)=>{const p=`coverageExercises[${i}]`,id=unique(e,sets.exercise,p,"EXERCISE");if(id)exerciseIds.add(id);
  if(!s(e?.scenario)||!s(e?.conductedAt)||dt(e.conductedAt)===null)add("REVIEW","EXERCISE_SCENARIO_OR_DATE_MISSING",p,"Record the scenario and a valid exercise date.");
  if(!s(e?.riskId)||!riskIds.has(s(e.riskId)))add("BLOCKER","EXERCISE_RISK_UNRESOLVED",p,"Exercise does not link to a known continuity risk.");
  if(!s(e?.supplierId)||!supplierIds.has(s(e.supplierId)))add("BLOCKER","EXERCISE_SUPPLIER_UNRESOLVED",p,"Exercise does not identify a registered supplier.");
  if(!s(e?.objectiveId)||!objectiveIds.has(s(e.objectiveId)))add("BLOCKER","EXERCISE_OBJECTIVE_UNRESOLVED",p,"Exercise does not link to an approved recovery objective.");
  if(!s(e?.scope)||!s(e?.result))add("REVIEW","EXERCISE_SCOPE_OR_RESULT_MISSING",p,"Record coverage scope and outcome.");
  if(e?.measuredRtoMinutes!==undefined&&(!Number.isFinite(Number(e.measuredRtoMinutes))||Number(e.measuredRtoMinutes)<0))add("REVIEW","MEASURED_RTO_INVALID",p,"Measured RTO must be non-negative.");
  if(e?.measuredRpoMinutes!==undefined&&(!Number.isFinite(Number(e.measuredRpoMinutes))||Number(e.measuredRpoMinutes)<0))add("REVIEW","MEASURED_RPO_INVALID",p,"Measured RPO must be non-negative.");
  if(e?.result==="pass"&&e?.measuredRtoMinutes!==undefined&&e?.objectiveRtoMinutes!==undefined&&Number(e.measuredRtoMinutes)>Number(e.objectiveRtoMinutes))add("BLOCKER","RTO_OBJECTIVE_MISSED",p,"Measured recovery time exceeds the stated RTO.");
  if(e?.result==="pass"&&e?.measuredRpoMinutes!==undefined&&e?.objectiveRpoMinutes!==undefined&&Number(e.measuredRpoMinutes)>Number(e.objectiveRpoMinutes))add("BLOCKER","RPO_OBJECTIVE_MISSED",p,"Measured recovery point exceeds the stated RPO.");
  if(!s(e?.evidenceRef))add("REVIEW","EXERCISE_EVIDENCE_MISSING",p,"Link exercise evidence and results.");
 });
 participation.forEach((p,i)=>{const path=`supplierParticipation[${i}]`;unique(p,sets.participation,path,"PARTICIPATION");
  if(!s(p?.exerciseId)||!exerciseIds.has(s(p.exerciseId)))add("BLOCKER","PARTICIPATION_EXERCISE_UNRESOLVED",path,"Supplier participation record references an unknown exercise.");
  if(!s(p?.supplierId)||!supplierIds.has(s(p.supplierId)))add("BLOCKER","PARTICIPATION_SUPPLIER_UNRESOLVED",path,"Participation record references an unknown supplier.");
  if(!s(p?.participationType))add("REVIEW","PARTICIPATION_TYPE_MISSING",path,"Describe supplier role, attendance or simulated participation.");
  if(!s(p?.representative)||!s(p?.evidenceRef))add("REVIEW","PARTICIPATION_EVIDENCE_INCOMPLETE",path,"Record supplier representative and participation evidence.");
  if(p?.required===true&&p?.participated!==true)add("BLOCKER","REQUIRED_SUPPLIER_ABSENT",path,"Required supplier did not participate in the exercise.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviews=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,phase:356,audit:"supplier-continuity-exercise-coverage-supplier-participation-recovery-objectives",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviews?"REVIEW":"PASS",summary:{criticalSuppliers:suppliers.length,continuityRisks:risks.length,recoveryObjectives:objectives.length,coverageExercises:exercises.length,supplierParticipation:participation.length,blockers,reviewItems:reviews},issues};
}
function selfTest(){
 const empty=evaluate({});if(empty.status!=="PASS"||empty.mutated!==false)throw new Error("empty-register test failed");
 const result=evaluate({criticalSuppliers:[{id:"s",name:"S",criticality:"high",businessService:"payments",owner:"ops",critical:true,continuityPlanRef:"plan",lastReviewedAt:"2027-01-01"}],continuityRisks:[{id:"r",supplierId:"s",description:"outage",impact:"service loss",scenario:"supplier unavailable",riskOwner:"ops"}],recoveryObjectives:[{id:"o",supplierId:"s",rtoMinutes:60,rpoMinutes:15,approvedBy:"owner",approvalRef:"approval",measurementMethod:"restore test",lastValidatedAt:"2027-01-01"}],coverageExercises:[{id:"e",scenario:"outage",conductedAt:"2027-01-01",riskId:"r",supplierId:"s",objectiveId:"o",scope:"full",result:"pass",measuredRtoMinutes:90,objectiveRtoMinutes:60,evidenceRef:"report"}]});
 if(result.status!=="BLOCKED"||!result.issues.some(x=>x.code==="RTO_OBJECTIVE_MISSED"))throw new Error("RTO breach test failed");
 return {passed:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1])throw new Error("Usage: node phase356...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

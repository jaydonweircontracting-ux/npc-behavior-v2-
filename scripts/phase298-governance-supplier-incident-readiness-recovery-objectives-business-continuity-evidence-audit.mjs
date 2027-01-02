#!/usr/bin/env node
/**
 * Phase 298 — supplier incident readiness, recovery objectives and continuity evidence.
 * Local, read-only register audit. No network calls and no source mutation.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const num=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const dt=v=>Number.isFinite(Date.parse(v));
export function evaluate(input){
 const issues=[]; const add=(code,severity,path,message)=>issues.push({code,severity,path,message});
 const suppliers=arr(input?.suppliers);
 if(!suppliers.length)add("SUPPLIER_REGISTER_EMPTY","REVIEW","suppliers","No supplier continuity records supplied.");
 const ids=new Set();
 for(const [i,x] of suppliers.entries()){
  const p=`suppliers[${i}]`; const id=s(x?.id);
  if(!id)add("SUPPLIER_ID_MISSING","BLOCKED",`${p}.id`,"Supplier needs a stable identifier.");
  else if(ids.has(id))add("SUPPLIER_ID_DUPLICATE","BLOCKED",`${p}.id`,"Supplier identifiers must be unique.");
  ids.add(id);
  if(!s(x?.serviceCriticality))add("CRITICALITY_UNRECORDED","REVIEW",`${p}.serviceCriticality`,"Record service criticality and rationale.");
  const objectives=x?.recoveryObjectives??{};
  for(const key of ["rtoHours","rpoHours"]){
   if(!num(objectives[key]))add("RECOVERY_OBJECTIVE_MISSING","BLOCKED",`${p}.recoveryObjectives.${key}`,`Record a non-negative numeric ${key}.`);
  }
  if(!s(objectives.approvalReference))add("RECOVERY_OBJECTIVE_APPROVAL_MISSING","REVIEW",`${p}.recoveryObjectives.approvalReference`,"Link approval and contractual/business owner acceptance.");
  const plan=x?.continuityPlan??{};
  for(const key of ["planReference","owner","lastReviewedAt","activationCriteria","communicationsPlan","manualWorkaround"]){
   if(!s(plan[key]))add("CONTINUITY_PLAN_GAP","REVIEW",`${p}.continuityPlan.${key}`,`Record continuity-plan ${key}.`);
  }
  if(s(plan.lastReviewedAt)&&!dt(plan.lastReviewedAt))add("CONTINUITY_REVIEW_DATE_INVALID","BLOCKED",`${p}.continuityPlan.lastReviewedAt`,"Continuity review date must be valid.");
  const reviewDate=Date.parse(plan.lastReviewedAt);
  if(Number.isFinite(reviewDate)&&reviewDate>Date.now())add("CONTINUITY_REVIEW_FUTURE","REVIEW",`${p}.continuityPlan.lastReviewedAt`,"Review date is in the future; confirm register accuracy.");
  if(!arr(x?.continuityEvidence).some(e=>s(e?.uri)||s(e?.reference)))add("CONTINUITY_EVIDENCE_MISSING","REVIEW",`${p}.continuityEvidence`,"Attach traceable continuity-plan or assurance evidence.");
  const contract=x?.contractualCommitments??{};
  for(const key of ["rtoHours","rpoHours"]){
   if(!num(contract[key]))add("CONTRACTUAL_RECOVERY_COMMITMENT_MISSING","REVIEW",`${p}.contractualCommitments.${key}`,`Record contractual ${key} or an explicit not-applicable rationale.`);
   else if(num(objectives[key])&&objectives[key]>contract[key])add("BUSINESS_OBJECTIVE_WEAKER_THAN_CONTRACT","REVIEW",`${p}.recoveryObjectives.${key}`,`Business recovery objective exceeds the recorded contractual ${key}; reconcile the mismatch.`);
  }
  const tests=arr(x?.recoveryTests);
  if(!tests.length)add("RECOVERY_TEST_EVIDENCE_MISSING","REVIEW",`${p}.recoveryTests`,"Record recovery-test evidence or a documented exception and compensating control.");
  for(const [j,t] of tests.entries()){
   const q=`${p}.recoveryTests[${j}]`;
   if(!dt(t?.testedAt))add("RECOVERY_TEST_DATE_MISSING","REVIEW",`${q}.testedAt`,"Record a valid test timestamp.");
   if(!s(t?.scope)||!s(t?.result))add("RECOVERY_TEST_RECORD_INCOMPLETE","REVIEW",q,"Record test scope and result.");
   if(!num(t?.actualRtoHours)||!num(t?.actualRpoHours))add("RECOVERY_TEST_MEASUREMENTS_MISSING","REVIEW",q,"Record non-negative measured RTO and RPO.");
   if(num(t?.actualRtoHours)&&num(objectives.rtoHours)&&t.actualRtoHours>objectives.rtoHours)add("RTO_TARGET_NOT_MET","REVIEW",q,"Measured recovery time exceeds the recorded recovery objective.");
   if(num(t?.actualRpoHours)&&num(objectives.rpoHours)&&t.actualRpoHours>objectives.rpoHours)add("RPO_TARGET_NOT_MET","REVIEW",q,"Measured recovery point exceeds the recorded recovery objective.");
   if(!arr(t?.evidence).some(e=>s(e?.uri)||s(e?.reference)))add("RECOVERY_TEST_EVIDENCE_REFERENCE_MISSING","REVIEW",`${q}.evidence`,"Attach traceable test results and supporting evidence.");
   if(t?.result==="failed"&&!s(t?.remediationReference))add("FAILED_TEST_WITHOUT_REMEDIATION","REVIEW",`${q}.remediationReference`,"Link a remediation record for the failed test.");
  }
 }
 const blocked=issues.some(x=>x.severity==="BLOCKED"),review=issues.some(x=>x.severity==="REVIEW");
 return {schemaVersion:1,phase:298,readOnly:true,mutated:false,status:blocked?"BLOCKED":review?"REVIEW":"PASS",
  summary:{suppliers:suppliers.length,issueCount:issues.length,blockedCount:issues.filter(x=>x.severity==="BLOCKED").length,reviewCount:issues.filter(x=>x.severity==="REVIEW").length},issues};
}
function selfTest(){
 const r=evaluate({suppliers:[{id:"s1",serviceCriticality:"high",recoveryObjectives:{rtoHours:4,rpoHours:1,approvalReference:"approval-1"},continuityPlan:{planReference:"bcp-1",owner:"owner",lastReviewedAt:"2026-01-01T00:00:00Z",activationCriteria:"criteria",communicationsPlan:"plan",manualWorkaround:"manual"},continuityEvidence:[{reference:"bcp-evidence"}],contractualCommitments:{rtoHours:4,rpoHours:1},recoveryTests:[{testedAt:"2026-01-02T00:00:00Z",scope:"critical app",result:"passed",actualRtoHours:3,actualRpoHours:0.5,evidence:[{reference:"test-1"}]}]}]});
 if(r.status!=="PASS"||r.issues.length)throw new Error("Phase 298 self-test failed");
 return {status:"PASS",checks:1};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const ip=get("--input"),op=get("--output");
 if(!ip)throw new Error("Usage: node phase298-...mjs --input <register.json> [--output <report.json>] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(ip,"utf8"))),out=JSON.stringify(r,null,2)+"\n";
 if(op)fs.writeFileSync(op,out);else process.stdout.write(out);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

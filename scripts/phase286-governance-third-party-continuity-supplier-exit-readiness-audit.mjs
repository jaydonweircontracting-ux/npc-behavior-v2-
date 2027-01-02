#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.suppliers)){add("INVALID_REGISTER","BLOCKER","Input must contain a suppliers array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,s] of input.suppliers.entries()){
  const id=typeof s?.id==="string"?s.id:String(i);
  if(!s||typeof s!=="object"){add("INVALID_RECORD","BLOCKER","Supplier entry must be an object.",id);continue;}
  for(const k of ["id","name","owner","criticality","continuityPlan","contractualRecoveryCommitment","exitPlan","dataPortability","alternativeProvider","lastReviewedAt"])if(s[k]===undefined||s[k]===null||s[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(s.id))add("DUPLICATE_ID","BLOCKER","Supplier IDs must be unique.",id);ids.add(s.id);
  if(!["critical","high","medium","low"].includes(s.criticality))add("INVALID_CRITICALITY","BLOCKER","Invalid supplier criticality.",id);
  if(s.continuityPlan==="missing"||s.continuityPlan==="none")add("CONTINUITY_PLAN_MISSING","BLOCKER","Supplier has no continuity plan.",id);
  if(s.criticality==="critical"&&!s.continuityTested)add("CONTINUITY_NOT_TESTED","HIGH","Critical supplier continuity plan has not been tested.",id);
  if(s.contractualRecoveryCommitment==="none"||s.contractualRecoveryCommitment==="unknown")add("RECOVERY_COMMITMENT_UNDEFINED","HIGH","Contractual recovery commitment is absent or unknown.",id);
  if(s.exitPlan==="missing"||s.exitPlan==="none")add("EXIT_PLAN_MISSING","BLOCKER","Supplier exit plan is absent.",id);
  if(s.dataPortability==="untested"||s.dataPortability==="unavailable")add("DATA_PORTABILITY_UNPROVEN","HIGH","Data portability is unproven or unavailable.",id);
  if(s.alternativeProvider==="none"&&s.criticality==="critical")add("NO_ALTERNATIVE_PROVIDER","HIGH","Critical supplier has no identified alternative provider.",id);
  if(s.exitTestRequired===true&&!s.exitTestDate)add("EXIT_TEST_NOT_DATED","HIGH","Required supplier exit test has no date.",id);
  if(s.lastReviewedAt&&Number.isNaN(Date.parse(s.lastReviewedAt)))add("INVALID_REVIEW_DATE","BLOCKER","lastReviewedAt must be a parseable date.",id);
  if(s.failureScenario==="identified"&&!s.failureContingency)add("FAILURE_CONTINGENCY_MISSING","HIGH","Identified supplier failure scenario has no contingency.",id);
  if(s.contractExpiry&&Number.isNaN(Date.parse(s.contractExpiry)))add("INVALID_CONTRACT_EXPIRY","BLOCKER","contractExpiry must be a parseable date.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.suppliers.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={suppliers:[{id:"s1",name:"Cloud provider",owner:"Platform",criticality:"critical",continuityPlan:"documented",continuityTested:true,contractualRecoveryCommitment:"4h RTO",exitPlan:"documented",dataPortability:"tested",alternativeProvider:"Provider B",lastReviewedAt:"2026-01-01"}]};
 const bad={suppliers:[{id:"s1",name:"Provider",owner:"Ops",criticality:"critical",continuityPlan:"none",contractualRecoveryCommitment:"unknown",exitPlan:"none",dataPortability:"unavailable",alternativeProvider:"none",lastReviewedAt:"bad"}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase286 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase286-governance-third-party-continuity-supplier-exit-readiness-audit.mjs --input <register.json> [--output <report.json>] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

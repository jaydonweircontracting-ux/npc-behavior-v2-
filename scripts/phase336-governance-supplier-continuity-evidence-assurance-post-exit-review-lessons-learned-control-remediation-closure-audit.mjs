#!/usr/bin/env node
/** Phase 336 — Post-exit review, lessons learned, control remediation, and closure audit. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const has=v=>typeof v==="string"&&v.trim().length>0;
const parsed=v=>has(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("nowValue must be a valid date");
 const reviews=arr(input?.reviews),issues=[],maxAge=Number.isFinite(input?.policy?.reviewMaxAgeDays)?input.policy.reviewMaxAgeDays:365;
 const add=(severity,code,id,message)=>issues.push({severity,code,reviewId:id??null,message});
 if(!Array.isArray(input?.reviews))add("BLOCKER","POST_EXIT_REVIEW_REGISTER_MISSING",null,"reviews must be an array.");
 const seen=new Set();
 for(const [i,r] of reviews.entries()){
  if(!r||typeof r!=="object"||Array.isArray(r)){add("BLOCKER","INVALID_REVIEW_RECORD",null,`reviews[${i}] must be an object.`);continue;}
  const id=has(r.reviewId)?r.reviewId:null;
  if(!id)add("BLOCKER","REVIEW_ID_MISSING",null,`reviews[${i}] has no reviewId.`);
  else if(seen.has(id))add("BLOCKER","DUPLICATE_REVIEW_ID",id,"reviewId must be unique.");else seen.add(id);
  if(!has(r.supplierId)||!has(r.exitPlanId))add("BLOCKER","EXIT_LINKAGE_MISSING",id,"Supplier and completed exit-plan linkage are required.");
  if(r.exitCompleted!==true)add("REVIEW","EXIT_COMPLETION_UNCONFIRMED",id,"Post-exit review is not linked to a confirmed completed exit.");
  if(!has(r.outcomeAssessmentEvidenceId))add("REVIEW","OUTCOME_ASSESSMENT_MISSING",id,"Service, data, cost, and control outcome assessment evidence is missing.");
  if(!has(r.lessonsLearnedId))add("REVIEW","LESSONS_LEARNED_MISSING",id,"Lessons-learned record is not linked.");
  if(!Array.isArray(r.findings))add("REVIEW","FINDINGS_REGISTER_MISSING",id,"Findings must be supplied as an array.");
  for(const [j,f] of arr(r.findings).entries()){
   if(!f||typeof f!=="object"){add("REVIEW","INVALID_FINDING",id,`findings[${j}] is invalid.`);continue;}
   if(!has(f.findingId))add("REVIEW","FINDING_ID_MISSING",id,`findings[${j}] has no findingId.`);
   if(f.requiresRemediation===true&&!has(f.remediationId))add("BLOCKER","REMEDIATION_LINK_MISSING",id,`Finding ${f.findingId??j} requires remediation but has no remediationId.`);
   if(f.requiresRemediation===true&&f.remediationStatus!=="closed")add("REVIEW","REMEDIATION_NOT_CLOSED",id,`Finding ${f.findingId??j} remediation is not marked closed.`);
   if(f.remediationStatus==="closed"&&!has(f.validationEvidenceId))add("REVIEW","REMEDIATION_VALIDATION_MISSING",id,`Finding ${f.findingId??j} is closed without validation evidence.`);
  }
  if(r.controlUpdatesRequired===true&&!has(r.controlUpdateEvidenceId))add("REVIEW","CONTROL_UPDATE_EVIDENCE_MISSING",id,"Required control changes have no evidence reference.");
  if(r.managementAcceptanceRequired===true&&r.managementAccepted!==true)add("REVIEW","MANAGEMENT_ACCEPTANCE_MISSING",id,"Required management acceptance is not recorded.");
  if(!has(r.owner))add("REVIEW","REVIEW_OWNER_MISSING",id,"Accountable post-exit review owner is missing.");
  const d=parsed(r.reviewedAt);
  if(!d)add("REVIEW","REVIEW_DATE_MISSING",id,"A valid reviewedAt date is required.");
  else if(d>now)add("REVIEW","REVIEW_DATE_FUTURE",id,"Review date is later than evaluation date.");
  else if(now-d>maxAge*86400000)add("REVIEW","POST_EXIT_REVIEW_STALE",id,`Review exceeds the ${maxAge}-day freshness window.`);
  if(r.status==="closed"&&r.closureApproved!==true)add("BLOCKER","CLOSURE_NOT_APPROVED",id,"Review is marked closed without explicit closure approval.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:336,audit:"post-exit-review-lessons-learned-control-remediation-closure",readOnly:true,mutated:false,
 evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
 summary:{reviews:reviews.length,blockers,reviewItems:issues.length-blockers,reviewMaxAgeDays:maxAge}};
}
function selfTest(){
 const good={reviews:[{reviewId:"rev-1",supplierId:"sup-1",exitPlanId:"exit-1",exitCompleted:true,outcomeAssessmentEvidenceId:"out-1",
 lessonsLearnedId:"lessons-1",findings:[{findingId:"f-1",requiresRemediation:true,remediationId:"rem-1",remediationStatus:"closed",validationEvidenceId:"val-1"}],
 controlUpdatesRequired:true,controlUpdateEvidenceId:"ctl-1",managementAcceptanceRequired:true,managementAccepted:true,
 owner:"risk-owner",reviewedAt:"2026-12-01T00:00:00Z",status:"closed",closureApproved:true}]};
 if(evaluate(good).status!=="PASS")throw new Error("complete post-exit review should PASS");
 const bad=evaluate({reviews:[{reviewId:"rev-2",supplierId:"sup-2",exitPlanId:"exit-2",findings:[{findingId:"f-2",requiresRemediation:true}]}]});
 if(bad.status!=="BLOCKED")throw new Error("unlinked required remediation should BLOCK");
 return{complete:"PASS",missingRemediation:bad.status};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase336-...mjs --input reviews.json [--output report.json] [--self-test]\n");process.exitCode=2;return;}
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);if(report.status==="BLOCKED")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

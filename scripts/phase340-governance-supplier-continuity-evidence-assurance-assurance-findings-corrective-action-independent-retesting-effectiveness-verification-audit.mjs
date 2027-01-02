#!/usr/bin/env node
/** Phase 340: supplier assurance findings, corrective action, independent retesting and effectiveness audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const has=v=>typeof v==="string"&&v.trim().length>0;
const dt=v=>has(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const findings=arr(input?.findings),issues=[],ids=new Set();
 const add=(severity,code,id,message)=>issues.push({severity,code,findingId:id??null,message});
 if(!Array.isArray(input?.findings))add("BLOCKER","FINDINGS_REGISTER_MISSING",null,"findings must be an array.");
 const maxAge=Number.isFinite(input?.policy?.retestMaxAgeDays)?input.policy.retestMaxAgeDays:365;
 for(const [i,f] of findings.entries()){
  if(!f||typeof f!=="object"||Array.isArray(f)){add("BLOCKER","INVALID_FINDING",null,"Invalid finding at index "+i);continue;}
  const id=has(f.findingId)?f.findingId:null;
  if(!id)add("BLOCKER","FINDING_ID_MISSING",null,"findingId is required.");else if(ids.has(id))add("BLOCKER","DUPLICATE_FINDING_ID",id,"findingId must be unique.");else ids.add(id);
  if(!has(f.supplierId)||!has(f.assuranceReviewId))add("REVIEW","FINDING_SCOPE_LINK_MISSING",id,"Supplier and assurance review linkage are required.");
  if(!has(f.severity)||!["low","medium","high","critical"].includes(f.severity))add("REVIEW","FINDING_SEVERITY_INVALID",id,"Severity must be low, medium, high, or critical.");
  if(!has(f.description)||!has(f.controlReference))add("REVIEW","FINDING_DEFINITION_INCOMPLETE",id,"Finding description and control reference are required.");
  if(!has(f.actionPlanId))add("REVIEW","ACTION_PLAN_MISSING",id,"Corrective action plan reference is missing.");
  if(f.requiresCorrection===true){
   if(!has(f.actionOwner))add("REVIEW","ACTION_OWNER_MISSING",id,"Corrective action owner is missing.");
   if(!dt(f.targetDate))add("REVIEW","ACTION_TARGET_DATE_MISSING",id,"Valid corrective action target date is required.");
   if(f.actionStatus==="closed"&&!has(f.implementationEvidenceId))add("BLOCKER","IMPLEMENTATION_EVIDENCE_MISSING",id,"Closed action has no implementation evidence.");
   if(f.actionStatus==="closed"&&f.independentRetestStatus!=="pass")add("BLOCKER","CLOSED_WITHOUT_PASSING_RETEST",id,"Corrective action is closed without a passing independent retest.");
   if(f.independentRetestStatus==="pass"){
    if(!has(f.retester)||f.retester===f.actionOwner)add("BLOCKER","RETEST_INDEPENDENCE_FAILURE",id,"Retester must be identified and independent of action owner.");
    if(!has(f.retestEvidenceId))add("BLOCKER","RETEST_EVIDENCE_MISSING",id,"Passing retest has no evidence reference.");
    const tested=dt(f.retestedAt);
    if(!tested)add("REVIEW","RETEST_DATE_MISSING",id,"Valid retestedAt date is required.");
    else if(tested>now)add("REVIEW","RETEST_DATE_FUTURE",id,"Retest date is in the future.");
    else if(now-tested>maxAge*86400000)add("REVIEW","RETEST_STALE",id,"Retest exceeds configured freshness window.");
   }
   if(f.effectivenessRequired===true){
    if(!has(f.effectivenessMeasure))add("REVIEW","EFFECTIVENESS_MEASURE_MISSING",id,"Effectiveness measure is missing.");
    if(f.effectivenessVerified!==true)add("REVIEW","EFFECTIVENESS_NOT_VERIFIED",id,"Control effectiveness is not verified.");
    if(f.effectivenessVerified===true&&!has(f.effectivenessEvidenceId))add("BLOCKER","EFFECTIVENESS_EVIDENCE_MISSING",id,"Effectiveness verification lacks evidence.");
    if(f.effectivenessVerified===true&&!has(f.effectivenessVerifier))add("REVIEW","EFFECTIVENESS_VERIFIER_MISSING",id,"Effectiveness verifier is not identified.");
   }
  }
  if(["high","critical"].includes(f.severity)&&f.requiresCorrection!==true)add("BLOCKER","SEVERE_FINDING_WITHOUT_CORRECTION",id,"High/critical finding is not marked for correction.");
  if(f.status==="closed"&&f.requiresCorrection===true&&f.actionStatus!=="closed")add("BLOCKER","FINDING_CLOSED_ACTION_OPEN",id,"Finding is closed while corrective action remains open.");
  if(f.status==="closed"&&!has(f.closureApprovalId))add("REVIEW","FINDING_CLOSURE_APPROVAL_MISSING",id,"Closed finding has no closure approval reference.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:340,audit:"assurance-findings-corrective-action-independent-retesting-effectiveness-verification",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{findings:findings.length,blockers,reviewItems:issues.length-blockers,retestMaxAgeDays:maxAge}};
}
function selfTest(){
 const good={findings:[{findingId:"f1",supplierId:"s1",assuranceReviewId:"ar1",severity:"high",description:"Control gap",controlReference:"C-1",requiresCorrection:true,actionPlanId:"ap1",actionOwner:"owner",targetDate:"2027-02-01",actionStatus:"closed",implementationEvidenceId:"impl1",independentRetestStatus:"pass",retester:"independent",retestEvidenceId:"rt1",retestedAt:"2026-12-20T00:00:00Z",effectivenessRequired:true,effectivenessMeasure:"repeat sample",effectivenessVerified:true,effectivenessEvidenceId:"eff1",effectivenessVerifier:"assurance lead",status:"closed",closureApprovalId:"ca1"}]};
 if(evaluate(good).status!=="PASS")throw Error("complete finding lifecycle should PASS");
 const bad=evaluate({findings:[{findingId:"f2",supplierId:"s2",assuranceReviewId:"ar2",severity:"critical",requiresCorrection:true,actionPlanId:"ap2",actionOwner:"same",actionStatus:"closed",independentRetestStatus:"pass",retester:"same"}]});
 if(bad.status!=="BLOCKED")throw Error("dependent or unsupported retest should BLOCK");
 return{completeLifecycle:"PASS",invalidRetest:bad.status};
}
function main(argv){if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase340-...mjs --input findings.json [--output report.json]\n");process.exitCode=2;return;}const r=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(r,null,2)+"\n",o=argv.indexOf("--output");if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);if(r.status==="BLOCKED")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));

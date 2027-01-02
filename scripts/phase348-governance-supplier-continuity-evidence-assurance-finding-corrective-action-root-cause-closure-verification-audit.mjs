#!/usr/bin/env node
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>v?Date.parse(v):NaN;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue),findings=arr(input?.findings),actions=arr(input?.correctiveActions),issues=[];
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 const fids=new Map(),aids=new Map();
 findings.forEach((f,i)=>{
  const id=s(f?.id),p="findings["+i+"]";
  if(!id)add("BLOCKER","FINDING_ID_MISSING",p+".id","Finding identifier is required.");
  else if(fids.has(id))add("BLOCKER","FINDING_ID_DUPLICATE",p+".id","Finding identifier is duplicated.");
  else fids.set(id,i);
  if(!s(f?.sourceRef))add("REVIEW","FINDING_SOURCE_MISSING",p+".sourceRef","Finding source or test reference is missing.");
  if(!s(f?.description))add("REVIEW","FINDING_DESCRIPTION_MISSING",p+".description","Finding description is missing.");
  if(!s(f?.severity))add("REVIEW","FINDING_SEVERITY_MISSING",p+".severity","Finding severity is not recorded.");
  const status=s(f?.status).toLowerCase();
  if(!["open","in-progress","pending-verification","closed","accepted"].includes(status))add("REVIEW","FINDING_STATUS_INVALID",p+".status","Finding status is absent or unrecognized.");
  if(status==="closed"&&!s(f?.closureEvidenceRef))add("BLOCKER","CLOSURE_EVIDENCE_MISSING",p+".closureEvidenceRef","Closed finding lacks closure evidence reference.");
  if(status==="accepted"&&!s(f?.acceptanceApprovalRef))add("REVIEW","ACCEPTANCE_APPROVAL_MISSING",p+".acceptanceApprovalRef","Accepted finding lacks approval reference.");
 });
 actions.forEach((a,i)=>{
  const id=s(a?.id),fid=s(a?.findingId),p="correctiveActions["+i+"]";
  if(!id)add("BLOCKER","ACTION_ID_MISSING",p+".id","Corrective action identifier is required.");
  else if(aids.has(id))add("BLOCKER","ACTION_ID_DUPLICATE",p+".id","Corrective action identifier is duplicated.");
  else aids.set(id,i);
  if(!fids.has(fid))add("BLOCKER","ACTION_UNKNOWN_FINDING",p+".findingId","Corrective action references an unknown finding.");
  if(!s(a?.rootCause))add("REVIEW","ROOT_CAUSE_MISSING",p+".rootCause","Root cause analysis is not recorded.");
  if(!s(a?.actionDescription))add("REVIEW","ACTION_DESCRIPTION_MISSING",p+".actionDescription","Corrective action description is missing.");
  if(!s(a?.owner))add("REVIEW","ACTION_OWNER_MISSING",p+".owner","Action owner is not assigned.");
  const due=dt(a?.dueAt);
  if(!a?.dueAt||!Number.isFinite(due))add("REVIEW","ACTION_DUE_DATE_INVALID",p+".dueAt","A parseable action due date is required.");
  else if(due<now&&s(a?.status).toLowerCase()!=="completed")add("BLOCKER","ACTION_OVERDUE",p+".dueAt","Open corrective action is past due.");
  const status=s(a?.status).toLowerCase();
  if(!["planned","in-progress","completed","cancelled"].includes(status))add("REVIEW","ACTION_STATUS_INVALID",p+".status","Action status is absent or unrecognized.");
  if(status==="completed"&&!s(a?.completionEvidenceRef))add("BLOCKER","ACTION_COMPLETION_EVIDENCE_MISSING",p+".completionEvidenceRef","Completed action lacks completion evidence.");
  if(status==="completed"&&!s(a?.effectivenessVerificationRef))add("REVIEW","EFFECTIVENESS_VERIFICATION_MISSING",p+".effectivenessVerificationRef","Completed action lacks effectiveness verification reference.");
  if(status==="completed"&&s(a?.effectivenessResult).toLowerCase()!=="effective")add("REVIEW","EFFECTIVENESS_NOT_CONFIRMED",p+".effectivenessResult","Effectiveness result is not confirmed as effective.");
 });
 findings.forEach((f,i)=>{
  const linked=actions.filter(a=>s(a?.findingId)===s(f?.id));
  const status=s(f?.status).toLowerCase();
  if(status!=="accepted"&&status!=="closed"&&!linked.length)add("BLOCKER","FINDING_WITHOUT_ACTION", "findings["+i+"]","Open finding has no linked corrective action.");
  if(status==="closed"&&linked.length&&!linked.some(a=>s(a?.status).toLowerCase()==="completed"&&s(a?.effectivenessResult).toLowerCase()==="effective"))add("REVIEW","CLOSED_WITHOUT_EFFECTIVE_ACTION","findings["+i+"]","Closed finding has no linked action recorded as completed and effective.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:348,audit:"finding-corrective-action-root-cause-closure-verification",readOnly:true,mutated:false,evaluatedAt:nowValue,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{findings:findings.length,correctiveActions:actions.length,openFindings:findings.filter(f=>!["closed","accepted"].includes(s(f?.status).toLowerCase())).length,completedActions:actions.filter(a=>s(a?.status).toLowerCase()==="completed").length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const good={findings:[{id:"F1",sourceRef:"TEST-1",description:"Recovery objective missed",severity:"high",status:"closed",closureEvidenceRef:"CLOSE-1"}],correctiveActions:[{id:"A1",findingId:"F1",rootCause:"Runbook obsolete",actionDescription:"Update runbook",owner:"Ops",dueAt:"2027-01-10",status:"completed",completionEvidenceRef:"DONE-1",effectivenessVerificationRef:"VERIFY-1",effectivenessResult:"effective"}]};
 if(evaluate(good).status!=="PASS")throw Error("clean closure fixture");
 if(evaluate({findings:[{id:"F2",status:"open"}]}).status!=="BLOCKED")throw Error("open finding fixture");
}
function main(){
 const args=process.argv.slice(2);
 if(args.includes("--self-test")){selfTest();console.log("Phase 348 self-test: PASS");return;}
 const i=args.indexOf("--input");
 if(i<0||!args[i+1])throw Error("Usage: --input register.json [--output report.json] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8")));
 const output=JSON.stringify(report,null,2)+"\n",o=args.indexOf("--output");
 if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],output);else process.stdout.write(output);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

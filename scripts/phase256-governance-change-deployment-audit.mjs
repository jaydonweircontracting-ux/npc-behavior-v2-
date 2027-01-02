#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ISO=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const ts=v=>typeof v==="string"&&ISO.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const s=v=>typeof v==="string"?v.trim():"";
const a=v=>Array.isArray(v)?v:[];
export function evaluate(input){
 const findings=[],add=(code,severity,at,message)=>findings.push({code,severity,path:at,message});
 const d=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
 if(d.schemaVersion!==1)add("SCHEMA_VERSION_UNSUPPORTED","BLOCKER","schemaVersion","Expected schemaVersion 1.");
 for(const k of ["changes","approvals","deployments","verifications"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const changes=a(d.changes),approvals=a(d.approvals),deployments=a(d.deployments),verifications=a(d.verifications);
 const index=(rows,section)=>{const m=new Map();rows.forEach((x,i)=>{const id=s(x?.id);if(!id)add("ID_MISSING","BLOCKER",`${section}[${i}].id`,"Stable id required.");else if(m.has(id))add("ID_DUPLICATE","BLOCKER",`${section}[${i}].id`,"Duplicate id.");else m.set(id,x);});return m;};
 const cm=index(changes,"changes"),am=index(approvals,"approvals"),dm=index(deployments,"deployments"),vm=index(verifications,"verifications");
 changes.forEach((c,i)=>{const at=`changes[${i}]`;
  if(!s(c?.title)||!s(c?.description)||!s(c?.requester)||!s(c?.riskLevel))add("CHANGE_REQUEST_INCOMPLETE","BLOCKER",at,"Change requires title, description, requester and riskLevel.");
  if(!["low","medium","high","critical"].includes(s(c?.riskLevel)))add("CHANGE_RISK_LEVEL_INVALID","BLOCKER",`${at}.riskLevel`,"riskLevel must be low, medium, high or critical.");
  if(!["draft","submitted","approved","rejected","implemented","rolled_back","closed"].includes(s(c?.status)))add("CHANGE_STATUS_INVALID","BLOCKER",`${at}.status`,"Invalid change status.");
  if(!Number.isFinite(ts(c?.requestedAt)))add("CHANGE_REQUEST_TIME_INVALID","BLOCKER",`${at}.requestedAt`,"requestedAt must be UTC ISO-8601.");
  if(!s(c?.scope)||!s(c?.rollbackPlan))add("CHANGE_SCOPE_OR_ROLLBACK_MISSING","BLOCKER",at,"Change scope and rollback plan are required.");
  if(c?.status==="approved"&&!s(c?.implementationWindow))add("APPROVED_CHANGE_WINDOW_MISSING","BLOCKER",at,"Approved change requires implementationWindow.");
 });
 approvals.forEach((p,i)=>{const at=`approvals[${i}]`,cid=s(p?.changeId),change=cm.get(cid);
  if(!change)add("APPROVAL_CHANGE_ORPHAN","BLOCKER",`${at}.changeId`,"Approval references unknown change.");
  if(!s(p?.approver)||!s(p?.decision)||!Number.isFinite(ts(p?.decidedAt)))add("APPROVAL_TRACE_INCOMPLETE","BLOCKER",at,"Approval requires approver, decision and UTC decidedAt.");
  if(!["approved","rejected","conditional"].includes(s(p?.decision)))add("APPROVAL_DECISION_INVALID","BLOCKER",`${at}.decision`,"Invalid approval decision.");
  if(change&&s(p?.approver)===s(change.requester))add("APPROVAL_SOD_VIOLATION","BLOCKER",at,"Requester cannot approve their own change.");
  if(!s(p?.rationale)||!s(p?.evidenceReference))add("APPROVAL_RATIONALE_EVIDENCE_MISSING","BLOCKER",at,"Approval requires rationale and evidence reference.");
 });
 deployments.forEach((x,i)=>{const at=`deployments[${i}]`,cid=s(x?.changeId),change=cm.get(cid);
  if(!change)add("DEPLOYMENT_CHANGE_ORPHAN","BLOCKER",`${at}.changeId`,"Deployment references unknown change.");
  if(!Number.isFinite(ts(x?.startedAt))||!Number.isFinite(ts(x?.completedAt))||ts(x.completedAt)<=ts(x.startedAt))add("DEPLOYMENT_WINDOW_INVALID","BLOCKER",at,"Deployment requires valid UTC start and completion timestamps.");
  if(!s(x?.environment)||!s(x?.operator)||!s(x?.artifactReference))add("DEPLOYMENT_TRACE_INCOMPLETE","BLOCKER",at,"Deployment requires environment, operator and artifact reference.");
  if(!["succeeded","failed","rolled_back","partial"].includes(s(x?.result)))add("DEPLOYMENT_RESULT_INVALID","BLOCKER",`${at}.result`,"Invalid deployment result.");
  if(change&&change.status!=="approved"&&change.status!=="implemented"&&change.status!=="closed")add("DEPLOYMENT_WITHOUT_APPROVED_CHANGE","BLOCKER",at,"Deployment is linked to a change not in an approved/implementation lifecycle state.");
 });
 verifications.forEach((v,i)=>{const at=`verifications[${i}]`,did=s(v?.deploymentId),deployment=dm.get(did);
  if(!deployment)add("VERIFICATION_DEPLOYMENT_ORPHAN","BLOCKER",`${at}.deploymentId`,"Verification references unknown deployment.");
  if(!s(v?.verifier)||!s(v?.method)||!s(v?.evidenceReference)||!Number.isFinite(ts(v?.verifiedAt)))add("POST_DEPLOYMENT_VERIFICATION_INCOMPLETE","BLOCKER",at,"Verification requires verifier, method, evidence and UTC verifiedAt.");
  if(deployment&&s(v?.verifier)===s(deployment.operator))add("DEPLOYMENT_VERIFICATION_SOD_VIOLATION","BLOCKER",at,"Deployment operator cannot independently verify their deployment.");
  if(!["pass","fail","inconclusive"].includes(s(v?.result)))add("VERIFICATION_RESULT_INVALID","BLOCKER",`${at}.result`,"Verification result must be pass, fail or inconclusive.");
  if(deployment&&Number.isFinite(ts(v?.verifiedAt))&&Number.isFinite(ts(deployment.completedAt))&&ts(v.verifiedAt)<ts(deployment.completedAt))add("VERIFICATION_PRECEDES_DEPLOYMENT_COMPLETION","BLOCKER",at,"Verification predates deployment completion.");
 });
 for(const [id,c] of cm){
  const relatedApprovals=approvals.filter(x=>s(x.changeId)===id);
  const positive=relatedApprovals.filter(x=>x.decision==="approved");
  if(["approved","implemented","closed"].includes(s(c.status))&&positive.length===0)add("CHANGE_APPROVAL_MISSING","BLOCKER",`changes[${id}]`,"Lifecycle state requires at least one approval record.");
  if(["implemented","closed"].includes(s(c.status))){
   const ds=deployments.filter(x=>s(x.changeId)===id);
   if(ds.length===0)add("IMPLEMENTED_CHANGE_WITHOUT_DEPLOYMENT","BLOCKER",`changes[${id}]`,"Implemented/closed change has no deployment record.");
   if(ds.some(x=>x.result==="failed"||x.result==="partial")&&!ds.some(x=>x.result==="rolled_back"))add("FAILED_DEPLOYMENT_WITHOUT_ROLLBACK","WARNING",`changes[${id}]`,"Failed/partial deployment has no rollback record.");
  }
 }
 for(const [id,x] of dm){
  const linked=verifications.filter(v=>s(v.deploymentId)===id);
  if(x.result==="succeeded"&&linked.length===0)add("SUCCESSFUL_DEPLOYMENT_UNVERIFIED","BLOCKER",`deployments[${id}]`,"Successful deployment requires post-deployment verification.");
  if(linked.some(v=>v.result==="fail")&&x.result==="succeeded")add("FAILED_VERIFICATION_DEPLOYMENT_SUCCESS","BLOCKER",`deployments[${id}]`,"Deployment marked succeeded despite failed verification.");
 }
 const blockers=findings.filter(x=>x.severity==="BLOCKER").length,warnings=findings.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_CHANGE_APPROVAL_DEPLOYMENT_AND_POST_DEPLOYMENT_VERIFICATION_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{changeCount:changes.length,approvalCount:approvals.length,deploymentCount:deployments.length,verificationCount:verifications.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function safe(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const f={schemaVersion:1,changes:[{id:"ch1",title:"Patch",description:"Patch service",requester:"dev",riskLevel:"low",status:"closed",requestedAt:"2027-01-01T00:00:00Z",scope:"service",rollbackPlan:"revert",implementationWindow:"window-1"}],approvals:[{id:"ap1",changeId:"ch1",approver:"lead",decision:"approved",decidedAt:"2027-01-01T00:01:00Z",rationale:"reviewed",evidenceReference:"APR-1"}],deployments:[{id:"dp1",changeId:"ch1",startedAt:"2027-01-01T01:00:00Z",completedAt:"2027-01-01T01:05:00Z",environment:"staging",operator:"dev",artifactReference:"sha",result:"succeeded"}],verifications:[{id:"v1",deploymentId:"dp1",verifier:"qa",method:"smoke",evidenceReference:"EV-1",verifiedAt:"2027-01-01T01:06:00Z",result:"pass"}]};
 if(evaluate(f).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(f);bad.approvals[0].approver="dev";if(evaluate(bad).status!=="BLOCKED")throw new Error("Self approval should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase256-governance-change-deployment-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(safe(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(safe(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}

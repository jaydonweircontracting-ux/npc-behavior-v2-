#!/usr/bin/env node
/** Phase 344: governance exception/waiver authorization, expiry and compensating-control audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"&&v.trim().length>0;
const ts=v=>str(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const records=arr(input?.exceptions),issues=[],ids=new Set(),owners=new Set();
 const add=(severity,code,id,message)=>issues.push({severity,code,recordId:id??null,message});
 if(!Array.isArray(input?.exceptions))add("BLOCKER","EXCEPTION_REGISTER_MISSING",null,"exceptions must be an array.");
 for(const [i,e] of records.entries()){
  if(!e||typeof e!=="object"||Array.isArray(e)){add("BLOCKER","INVALID_EXCEPTION",null,"Invalid exception at index "+i);continue;}
  const id=str(e.exceptionId)?e.exceptionId:null;
  if(!id)add("BLOCKER","EXCEPTION_ID_MISSING",null,"exceptionId is required.");
  else if(ids.has(id))add("BLOCKER","DUPLICATE_EXCEPTION_ID",id,"exceptionId must be unique.");else ids.add(id);
  for(const k of ["supplierId","controlReference","exceptionType","scope","businessRationale","riskOwner"])if(!str(e[k]))add("REVIEW","EXCEPTION_FIELD_MISSING",id,"Required field missing: "+k+".");
  if(!["exception","waiver","deviation"].includes(e.exceptionType))add("REVIEW","EXCEPTION_TYPE_INVALID",id,"exceptionType must be exception, waiver, or deviation.");
  if(!["low","medium","high","critical"].includes(e.residualRiskRating))add("REVIEW","RESIDUAL_RISK_RATING_INVALID",id,"Residual risk rating is missing or invalid.");
  if(!ts(e.requestedAt))add("REVIEW","REQUEST_DATE_INVALID",id,"Valid requestedAt date is required.");
  if(!["pending","approved","rejected","revoked","expired"].includes(e.status))add("REVIEW","EXCEPTION_STATUS_INVALID",id,"Exception status is invalid.");
  if(e.status==="approved"){
   if(!str(e.approver)||e.approver===e.requester)add("BLOCKER","APPROVAL_AUTHORITY_INVALID",id,"Approver must be identified and distinct from requester.");
   if(!str(e.approvalReference)||!ts(e.approvedAt))add("BLOCKER","APPROVAL_EVIDENCE_MISSING",id,"Approved exception requires approval reference and date.");
   if(ts(e.approvedAt)!==null&&ts(e.approvedAt)>now)add("REVIEW","APPROVAL_DATE_FUTURE",id,"Approval date is in the future.");
   if(!ts(e.expiresAt))add("BLOCKER","APPROVED_EXCEPTION_NO_EXPIRY",id,"Approved exception must have an expiry date.");
   else if(ts(e.expiresAt)<=now)add("BLOCKER","APPROVED_EXCEPTION_EXPIRED",id,"Approved exception is expired and requires renewal or closure.");
   if(ts(e.approvedAt)!==null&&ts(e.expiresAt)!==null&&ts(e.expiresAt)<=ts(e.approvedAt))add("BLOCKER","EXCEPTION_DATE_ORDER_INVALID",id,"Expiry must be later than approval.");
   if(!str(e.reviewOwner)||!ts(e.nextReviewAt))add("REVIEW","EXCEPTION_REVIEW_PLAN_MISSING",id,"Review owner and next review date are required.");
   else if(ts(e.nextReviewAt)<now)add("REVIEW","EXCEPTION_REVIEW_OVERDUE",id,"Next review date has passed.");
   if(!Array.isArray(e.compensatingControls)||!e.compensatingControls.length)add("BLOCKER","COMPENSATING_CONTROL_MISSING",id,"Approved exception has no compensating controls.");
   else for(const c of e.compensatingControls){
    if(!c||!str(c.controlId)||!str(c.owner)||!str(c.frequency)||!str(c.evidenceRef))add("REVIEW","COMPENSATING_CONTROL_INCOMPLETE",id,"Each compensating control needs ID, owner, frequency and evidence reference.");
    if(c?.status==="failed")add("BLOCKER","COMPENSATING_CONTROL_FAILED",id,"A compensating control is recorded as failed.");
    if(c?.status==="overdue")add("BLOCKER","COMPENSATING_CONTROL_OVERDUE",id,"A compensating control is recorded as overdue.");
   }
   if(e.remediationRequired===true&&(!str(e.remediationOwner)||!ts(e.remediationTargetDate)))add("REVIEW","REMEDIATION_PLAN_INCOMPLETE",id,"Required remediation needs an owner and target date.");
   if(e.remediationRequired===true&&ts(e.remediationTargetDate)!==null&&ts(e.remediationTargetDate)<now&&e.remediationStatus!=="complete")add("REVIEW","REMEDIATION_OVERDUE",id,"Remediation target date has passed.");
   if(e.remediationStatus==="complete"&&!str(e.remediationEvidenceRef))add("BLOCKER","REMEDIATION_COMPLETION_UNSUPPORTED",id,"Completed remediation lacks evidence.");
  }
  if(e.status==="rejected"&&!str(e.rejectionReference))add("REVIEW","REJECTION_EVIDENCE_MISSING",id,"Rejected exception lacks a decision reference.");
  if(e.status==="revoked"&&!str(e.revocationReference))add("REVIEW","REVOCATION_EVIDENCE_MISSING",id,"Revoked exception lacks a revocation reference.");
  if(e.status==="expired"&&(!ts(e.expiresAt)||ts(e.expiresAt)>now))add("BLOCKER","EXPIRED_STATUS_INCONSISTENT",id,"Expired status conflicts with expiry date.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:344,audit:"governance-exception-waiver-expiry-compensating-control",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{exceptions:records.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const good={exceptions:[{exceptionId:"x1",supplierId:"s1",controlReference:"C-1",exceptionType:"waiver",scope:"limited site",businessRationale:"temporary constraint",riskOwner:"risk owner",requestedAt:"2026-12-01",requester:"requester",status:"approved",approver:"director",approvalReference:"approval-1",approvedAt:"2026-12-02",expiresAt:"2027-03-01",reviewOwner:"reviewer",nextReviewAt:"2027-02-01",residualRiskRating:"medium",compensatingControls:[{controlId:"cc1",owner:"ops",frequency:"weekly",evidenceRef:"log-1",status:"active"}]}]};
 if(evaluate(good).status!=="PASS")throw Error("valid approved waiver should PASS");
 const bad={exceptions:[{exceptionId:"x2",exceptionType:"exception",status:"approved",requester:"same",approver:"same",approvedAt:"2026-01-01",expiresAt:"2026-12-01",compensatingControls:[]}]};
 if(evaluate(bad).status!=="BLOCKED")throw Error("expired/uncontrolled approval must BLOCK");
 return{validWaiver:"PASS",expiredUncontrolledWaiver:"BLOCKED"};
}
function main(argv){if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase344-...mjs --input register.json [--output report.json]\n");process.exitCode=2;return;}const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);if(report.status==="BLOCKED")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));

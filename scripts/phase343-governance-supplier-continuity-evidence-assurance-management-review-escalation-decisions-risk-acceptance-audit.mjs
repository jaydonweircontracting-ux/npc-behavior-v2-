#!/usr/bin/env node
/** Phase 343: management review, escalation decisions and residual-risk acceptance audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"&&v.trim().length>0;
const time=v=>str(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const issues=[],reviews=arr(input?.managementReviews),decisions=arr(input?.escalations),acceptances=arr(input?.riskAcceptances);
 const add=(severity,code,id,message)=>issues.push({severity,code,recordId:id??null,message});
 const unique=(records,key,label)=>{const seen=new Set();for(const r of records){const id=str(r?.[key])?r[key]:null;if(!id)add("BLOCKER",label+"_ID_MISSING",null,label+" identifier is required.");else if(seen.has(id))add("BLOCKER","DUPLICATE_"+label+"_ID",id,label+" identifier must be unique.");else seen.add(id);}return seen;};
 if(!Array.isArray(input?.managementReviews))add("REVIEW","MANAGEMENT_REVIEWS_MISSING",null,"managementReviews should be an array.");
 if(!Array.isArray(input?.escalations))add("REVIEW","ESCALATIONS_MISSING",null,"escalations should be an array.");
 if(!Array.isArray(input?.riskAcceptances))add("REVIEW","RISK_ACCEPTANCES_MISSING",null,"riskAcceptances should be an array.");
 unique(reviews,"reviewId","REVIEW");unique(decisions,"escalationId","ESCALATION");unique(acceptances,"acceptanceId","ACCEPTANCE");
 for(const r of reviews){
  const id=r?.reviewId;
  if(!str(r?.reviewDate)||!time(r.reviewDate))add("REVIEW","REVIEW_DATE_INVALID",id,"Management review requires a valid reviewDate.");
  else if(time(r.reviewDate)>now)add("REVIEW","REVIEW_DATE_FUTURE",id,"Management review date is in the future.");
  for(const k of ["chair","attendees","scope","evidencePackRef"])if(k==="attendees"?!Array.isArray(r?.attendees)||!r.attendees.length:!str(r?.[k]))add("REVIEW","REVIEW_FIELD_MISSING",id,"Management review field missing: "+k+".");
  if(!str(r?.outcome)||!str(r?.minutesRef))add("REVIEW","REVIEW_OUTCOME_OR_MINUTES_MISSING",id,"Review outcome and minutes reference are required.");
  if(r?.actionsRequired===true&&(!Array.isArray(r?.actionIds)||!r.actionIds.length))add("REVIEW","REVIEW_ACTIONS_UNLINKED",id,"Required management actions are not linked.");
  if(r?.status==="approved"&&!str(r?.approvalRef))add("BLOCKER","REVIEW_APPROVAL_UNSUPPORTED",id,"Approved review lacks an approval reference.");
 }
 for(const e of decisions){
  const id=e?.escalationId;
  if(!str(e?.sourceRecordId)||!str(e?.reason))add("REVIEW","ESCALATION_CONTEXT_MISSING",id,"Escalation source and reason are required.");
  if(!["open","acknowledged","decided","closed"].includes(e?.status))add("REVIEW","ESCALATION_STATUS_INVALID",id,"Escalation status is invalid.");
  if(["decided","closed"].includes(e?.status)){
   if(!str(e?.decision)||!str(e?.decisionMaker)||!time(e?.decidedAt))add("BLOCKER","ESCALATION_DECISION_INCOMPLETE",id,"Decided escalation requires decision, decision-maker and valid decision date.");
   if(time(e?.decidedAt)!==null&&time(e.decidedAt)>now)add("REVIEW","ESCALATION_DECISION_FUTURE",id,"Escalation decision date is in the future.");
   if(!str(e?.decisionEvidenceRef))add("REVIEW","ESCALATION_DECISION_EVIDENCE_MISSING",id,"Decision evidence reference is missing.");
  }
  if(e?.status==="closed"&&!str(e?.closureEvidenceRef))add("REVIEW","ESCALATION_CLOSURE_EVIDENCE_MISSING",id,"Closed escalation lacks closure evidence.");
  if(e?.status==="open"&&time(e?.dueAt)!==null&&time(e.dueAt)<now)add("REVIEW","ESCALATION_OVERDUE",id,"Open escalation is past its due date.");
 }
 for(const a of acceptances){
  const id=a?.acceptanceId;
  if(!str(a?.riskId)||!str(a?.supplierId)||!str(a?.riskOwner))add("REVIEW","RISK_ACCEPTANCE_SCOPE_MISSING",id,"Risk, supplier and accountable risk owner are required.");
  if(!str(a?.residualRiskRating)||!str(a?.rationale))add("REVIEW","RISK_ACCEPTANCE_BASIS_MISSING",id,"Residual-risk rating and rationale are required.");
  if(!str(a?.authority)||!str(a?.approvalRef))add("BLOCKER","RISK_ACCEPTANCE_AUTHORITY_MISSING",id,"Acceptance authority and approval reference are required.");
  if(!time(a?.acceptedAt))add("REVIEW","RISK_ACCEPTANCE_DATE_INVALID",id,"Valid acceptance date is required.");
  else if(time(a.acceptedAt)>now)add("REVIEW","RISK_ACCEPTANCE_DATE_FUTURE",id,"Acceptance date is in the future.");
  if(!time(a?.expiresAt))add("BLOCKER","RISK_ACCEPTANCE_EXPIRY_MISSING",id,"Risk acceptance must have a valid expiry date.");
  else if(time(a.expiresAt)<=now)add("BLOCKER","RISK_ACCEPTANCE_EXPIRED",id,"Risk acceptance has expired and requires reconsideration.");
  if(time(a?.acceptedAt)!==null&&time(a?.expiresAt)!==null&&time(a.expiresAt)<=time(a.acceptedAt))add("BLOCKER","RISK_ACCEPTANCE_DATE_ORDER",id,"Expiry must be later than acceptance.");
  if(!time(a?.nextReviewAt))add("REVIEW","RISK_ACCEPTANCE_REVIEW_DATE_MISSING",id,"Next review date is required.");
  else if(time(a.nextReviewAt)<now)add("REVIEW","RISK_ACCEPTANCE_REVIEW_OVERDUE",id,"Risk acceptance review date has passed.");
  if(a?.status==="revoked"&&!str(a?.revocationRef))add("REVIEW","REVOCATION_EVIDENCE_MISSING",id,"Revoked acceptance lacks a revocation reference.");
  if(a?.status==="active"&&a?.conditionsMet===false)add("BLOCKER","ACCEPTANCE_CONDITIONS_BREACHED",id,"Active risk acceptance has unmet conditions.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:343,audit:"management-review-escalation-decisions-risk-acceptance",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{managementReviews:reviews.length,escalations:decisions.length,riskAcceptances:acceptances.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const good={managementReviews:[{reviewId:"mr1",reviewDate:"2026-12-20",chair:"chair",attendees:["a","b"],scope:"supplier resilience",evidencePackRef:"pack1",outcome:"continue monitoring",minutesRef:"min1",status:"approved",approvalRef:"app1"}],escalations:[{escalationId:"e1",sourceRecordId:"risk1",reason:"threshold",status:"decided",decision:"treatment required",decisionMaker:"director",decidedAt:"2026-12-21",decisionEvidenceRef:"dec1"}],riskAcceptances:[{acceptanceId:"ra1",riskId:"risk1",supplierId:"s1",riskOwner:"owner",residualRiskRating:"medium",rationale:"temporary monitored exposure",authority:"director",approvalRef:"app2",acceptedAt:"2026-12-01",expiresAt:"2027-03-01",nextReviewAt:"2027-02-01",status:"active",conditionsMet:true}]};
 if(evaluate(good).status!=="PASS")throw Error("complete review and acceptance should PASS");
 const bad={riskAcceptances:[{acceptanceId:"ra2",riskId:"r2",supplierId:"s2",riskOwner:"owner",residualRiskRating:"high",rationale:"temporary",authority:"director",approvalRef:"a",acceptedAt:"2026-01-01",expiresAt:"2026-12-01",nextReviewAt:"2026-12-01",status:"active",conditionsMet:false}]};
 if(evaluate(bad).status!=="BLOCKED")throw Error("expired and breached acceptance must BLOCK");
 return{completeGovernanceChain:"PASS",expiredBreachedAcceptance:"BLOCKED"};
}
function main(argv){if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase343-...mjs --input register.json [--output report.json]\n");process.exitCode=2;return;}const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);if(report.status==="BLOCKED")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));

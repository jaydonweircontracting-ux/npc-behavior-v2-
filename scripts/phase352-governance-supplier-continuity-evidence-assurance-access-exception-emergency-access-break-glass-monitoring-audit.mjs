#!/usr/bin/env node
/**
 * Phase 352 — Access exceptions, emergency access and break-glass monitoring.
 * Read-only metadata audit; does not provision, disable, or rotate credentials.
 */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const d=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const a=v=>Array.isArray(v)?v:[];
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=d(nowValue);if(now===null)throw new Error("nowValue must be a valid date");
 const issues=[],exceptions=a(input?.exceptions),events=a(input?.emergencyEvents),reviews=a(input?.postEventReviews);
 const exIds=new Set(),eventIds=new Set(),reviewIds=new Set(),exMap=new Map();
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 exceptions.forEach((x,i)=>{
  const p=`exceptions[${i}]`,id=s(x?.id);
  if(!id)add("BLOCKER","EXCEPTION_ID_MISSING",p,"Access exception requires a stable id.");
  else if(exIds.has(id))add("BLOCKER","EXCEPTION_ID_DUPLICATE",p,`Duplicate exception id: ${id}.`);
  else{exIds.add(id);exMap.set(id,x);}
  if(!s(x?.principalId)||!s(x?.resourceId)||!s(x?.permission))add("BLOCKER","EXCEPTION_SCOPE_INCOMPLETE",p,"Principal, resource and exceptional permission must be identified.");
  if(!s(x?.businessReason))add("BLOCKER","EXCEPTION_REASON_MISSING",p,"Document the business reason and risk created by the exception.");
  if(!s(x?.approvedBy)||!s(x?.approvalRef))add("BLOCKER","EXCEPTION_APPROVAL_MISSING",p,"Record the authorized approver and approval reference.");
  if(x?.requestor===x?.approvedBy&&s(x?.requestor))add("BLOCKER","SELF_APPROVAL",p,"Requestor and approver are the same person.");
  if(!x?.startsAt||d(x.startsAt)===null)add("REVIEW","EXCEPTION_START_INVALID",p,"Record a valid start timestamp.");
  if(!x?.expiresAt||d(x.expiresAt)===null)add("BLOCKER","EXCEPTION_EXPIRY_MISSING",p,"Every exception requires a valid expiry.");
  else if(d(x.expiresAt)<now&&x?.status!=="closed")add("BLOCKER","EXCEPTION_EXPIRED_OPEN",p,"Exception is expired but is not marked closed.");
  if(!s(x?.owner))add("REVIEW","EXCEPTION_OWNER_MISSING",p,"Assign an owner to monitor the exception.");
  if(!s(x?.compensatingControls))add("REVIEW","COMPENSATING_CONTROLS_MISSING",p,"Record safeguards or compensating controls.");
  if(x?.status==="closed"&&!s(x?.closureEvidenceRef))add("REVIEW","EXCEPTION_CLOSURE_EVIDENCE_MISSING",p,"Closed exception lacks closure evidence.");
 });
 events.forEach((e,i)=>{
  const p=`emergencyEvents[${i}]`,id=s(e?.id);
  if(!id)add("BLOCKER","EMERGENCY_EVENT_ID_MISSING",p,"Emergency access event requires a stable id.");
  else if(eventIds.has(id))add("BLOCKER","EMERGENCY_EVENT_ID_DUPLICATE",p,`Duplicate event id: ${id}.`);
  else eventIds.add(id);
  if(!s(e?.principalId)||!s(e?.resourceId))add("BLOCKER","EMERGENCY_SCOPE_MISSING",p,"Identify the principal and resource involved.");
  if(!s(e?.activatedBy))add("BLOCKER","EMERGENCY_ACTOR_MISSING",p,"Identify who activated emergency access.");
  if(!s(e?.reason)||!s(e?.incidentRef))add("BLOCKER","EMERGENCY_JUSTIFICATION_MISSING",p,"Record activation reason and incident or ticket reference.");
  if(!e?.activatedAt||d(e.activatedAt)===null)add("BLOCKER","EMERGENCY_ACTIVATION_DATE_INVALID",p,"Record a valid activation timestamp.");
  if(!e?.endedAt||d(e.endedAt)===null)add("BLOCKER","EMERGENCY_END_DATE_MISSING",p,"Record when emergency access ended.");
  else if(e?.activatedAt&&d(e.endedAt)<d(e.activatedAt))add("BLOCKER","EMERGENCY_INTERVAL_INVALID",p,"Emergency access end precedes activation.");
  if(!s(e?.credentialRotationRef))add("BLOCKER","CREDENTIAL_ROTATION_UNEVIDENCED",p,"Provide credential rotation or secure invalidation evidence.");
  if(!s(e?.accessRevocationRef))add("BLOCKER","EMERGENCY_REVOCATION_UNEVIDENCED",p,"Provide evidence that temporary emergency access was removed.");
  if(!s(e?.postReviewId))add("REVIEW","POST_EVENT_REVIEW_UNLINKED",p,"Link the required post-event review.");
 });
 reviews.forEach((r,i)=>{
  const p=`postEventReviews[${i}]`,id=s(r?.id);
  if(!id)add("BLOCKER","POST_REVIEW_ID_MISSING",p,"Post-event review requires a stable id.");
  else if(reviewIds.has(id))add("BLOCKER","POST_REVIEW_ID_DUPLICATE",p,`Duplicate review id: ${id}.`);
  else reviewIds.add(id);
  if(!s(r?.eventId)||!eventIds.has(s(r.eventId)))add("BLOCKER","POST_REVIEW_EVENT_UNRESOLVED",p,"Review must link to an emergency event in this input.");
  if(!s(r?.reviewer))add("REVIEW","POST_REVIEWER_MISSING",p,"Identify the post-event reviewer.");
  if(!r?.reviewedAt||d(r.reviewedAt)===null)add("REVIEW","POST_REVIEW_DATE_INVALID",p,"Record a valid review date.");
  if(r?.reviewer===r?.activatedBy&&s(r?.reviewer))add("REVIEW","POST_REVIEW_INDEPENDENCE_QUESTION",p,"Reviewer appears to be the emergency access actor; confirm independent review.");
  if(!s(r?.findings))add("REVIEW","POST_REVIEW_FINDINGS_MISSING",p,"Record review findings and control observations.");
  if(r?.actionsRequired===true&&!s(r?.actionRegisterRef))add("BLOCKER","POST_REVIEW_ACTIONS_UNTRACKED",p,"Required corrective actions are not linked to an action register.");
 });
 events.forEach((e,i)=>{if(e?.postReviewId&&!reviewIds.has(s(e.postReviewId)))add("BLOCKER","POST_REVIEW_REFERENCE_UNRESOLVED",`emergencyEvents[${i}]`,"postReviewId does not resolve to a supplied review.");});
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviewItems=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,phase:352,audit:"supplier-continuity-access-exceptions-emergency-access-break-glass-monitoring",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviewItems?"REVIEW":"PASS",summary:{exceptions:exceptions.length,emergencyEvents:events.length,postEventReviews:reviews.length,blockers,reviewItems},issues};
}
function selfTest(){
 const clean=evaluate({exceptions:[],emergencyEvents:[],postEventReviews:[]});
 if(clean.status!=="PASS"||clean.mutated!==false)throw new Error("empty-register self-test failed");
 const bad=evaluate({exceptions:[{id:"x1",principalId:"p",resourceId:"r",permission:"admin",businessReason:"urgent",approvedBy:"boss",approvalRef:"A1",startsAt:"2020-01-01",expiresAt:"2020-01-02",status:"open"}]});
 if(bad.status!=="BLOCKED"||!bad.issues.some(x=>x.code==="EXCEPTION_EXPIRED_OPEN"))throw new Error("expired-exception self-test failed");
 return {passed:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1])throw new Error("Usage: node phase352...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

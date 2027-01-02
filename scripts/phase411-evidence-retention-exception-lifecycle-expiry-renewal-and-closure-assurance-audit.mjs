#!/usr/bin/env node
/** Phase 411: deterministic, read-only evidence-retention exception lifecycle audit. */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const arr=v=>Array.isArray(v)?v:[];
const date=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null};
const add=(issues,severity,code,id,message)=>issues.push({severity,code,entityId:str(id)||null,message});
export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new TypeError("Invalid evaluation date");
 const issues=[], exceptions=arr(input.exceptions), records=arr(input.records), byId=new Map(), ids=new Set(), renewals=arr(input.renewals), events=arr(input.events);
 for(const r of records){const id=str(r?.id);if(!id){add(issues,"BLOCKER","RECORD_ID_MISSING",null,"Retention record ID missing.");continue}if(ids.has(id))add(issues,"BLOCKER","RECORD_ID_DUPLICATE",id,"Duplicate retention record ID.");ids.add(id);byId.set(id,r);}
 const seen=new Set(), exByRecord=new Map();
 for(const e of exceptions){
  const id=str(e?.id),rid=str(e?.recordId),status=str(e?.status).toUpperCase();
  if(!id)add(issues,"BLOCKER","EXCEPTION_ID_MISSING",rid,"Exception ID missing.");
  else if(seen.has(id))add(issues,"BLOCKER","EXCEPTION_ID_DUPLICATE",id,"Duplicate exception ID.");else seen.add(id);
  if(!byId.has(rid))add(issues,"BLOCKER","RETENTION_RECORD_UNKNOWN",id||rid,"Exception references an unknown retention record.");
  const list=exByRecord.get(rid)||[];list.push(e);exByRecord.set(rid,list);
  if(!str(e.reason))add(issues,"REVIEW","EXCEPTION_REASON_MISSING",id,"Exception rationale missing.");
  if(!str(e.owner))add(issues,"REVIEW","EXCEPTION_OWNER_MISSING",id,"Accountable exception owner missing.");
  if(!["REQUESTED","APPROVED","ACTIVE","RENEWAL_PENDING","EXPIRED","CLOSED","REJECTED"].includes(status))add(issues,"REVIEW","EXCEPTION_STATUS_INVALID",id,"Unrecognized exception lifecycle status.");
  const requested=date(e.requestedAt),approved=date(e.approvedAt),expires=date(e.expiresAt),closed=date(e.closedAt);
  if(!requested)add(issues,"REVIEW","REQUEST_DATE_INVALID",id,"Request date missing or invalid.");
  if(["APPROVED","ACTIVE","RENEWAL_PENDING","EXPIRED","CLOSED"].includes(status)){
   if(!str(e.approver))add(issues,"BLOCKER","APPROVER_MISSING",id,"Approved exception has no named approver.");
   if(!approved)add(issues,"BLOCKER","APPROVAL_DATE_INVALID",id,"Approved exception has no valid approval date.");
   if(!str(e.approvalRef))add(issues,"REVIEW","APPROVAL_EVIDENCE_MISSING",id,"Approval evidence reference missing.");
   if(requested&&approved&&approved<requested)add(issues,"REVIEW","APPROVAL_PRECEDES_REQUEST",id,"Approval predates the request.");
   if(approved&&requested&&approved>now)add(issues,"REVIEW","APPROVAL_FUTURE_DATED",id,"Approval date is in the future.");
  }
  if(["APPROVED","ACTIVE","RENEWAL_PENDING","EXPIRED"].includes(status)){
   if(!expires)add(issues,"BLOCKER","EXPIRY_DATE_MISSING",id,"Open exception requires a valid expiry date.");
   if(expires&&approved&&expires<=approved)add(issues,"BLOCKER","EXPIRY_NOT_AFTER_APPROVAL",id,"Expiry must be after approval.");
   if(expires&&expires<=now&&status!=="EXPIRED")add(issues,"BLOCKER","EXCEPTION_OVERDUE_NOT_EXPIRED",id,"Exception has passed expiry but lifecycle status is not EXPIRED.");
   if(expires&&expires>now&&status==="EXPIRED")add(issues,"REVIEW","PREMATURE_EXPIRED_STATUS",id,"Exception is marked expired before its expiry date.");
  }
  if(["APPROVED","ACTIVE","RENEWAL_PENDING"].includes(status)&&!arr(e.compensatingControls).some(x=>str(x)))add(issues,"REVIEW","COMPENSATING_CONTROLS_MISSING",id,"Open exception has no documented compensating controls.");
  if(status==="RENEWAL_PENDING"&&!str(e.renewalReason))add(issues,"REVIEW","RENEWAL_REASON_MISSING",id,"Renewal-pending exception lacks a renewal rationale.");
  if(status==="CLOSED"){
   if(!closed)add(issues,"BLOCKER","CLOSURE_DATE_MISSING",id,"Closed exception has no valid closure date.");
   if(!str(e.closureEvidenceRef))add(issues,"BLOCKER","CLOSURE_EVIDENCE_MISSING",id,"Closed exception has no closure evidence reference.");
   if(closed&&approved&&closed<approved)add(issues,"REVIEW","CLOSURE_PRECEDES_APPROVAL",id,"Closure predates approval.");
  }
  if(status==="REJECTED"&&!str(e.rejectionReason))add(issues,"REVIEW","REJECTION_REASON_MISSING",id,"Rejected exception lacks a reason.");
 }
 const renewalSeen=new Set();
 for(const r of renewals){
  const id=str(r?.id),eid=str(r?.exceptionId);
  if(!id)add(issues,"BLOCKER","RENEWAL_ID_MISSING",eid,"Renewal ID missing.");
  else if(renewalSeen.has(id))add(issues,"BLOCKER","RENEWAL_ID_DUPLICATE",id,"Duplicate renewal ID.");else renewalSeen.add(id);
  const e=exceptions.find(x=>str(x?.id)===eid);
  if(!e){add(issues,"BLOCKER","RENEWAL_EXCEPTION_UNKNOWN",id||eid,"Renewal references an unknown exception.");continue}
  if(!date(r.requestedAt))add(issues,"REVIEW","RENEWAL_REQUEST_DATE_INVALID",id,"Renewal request date missing or invalid.");
  if(!str(r.reason))add(issues,"REVIEW","RENEWAL_REASON_MISSING",id,"Renewal rationale missing.");
  if(!str(r.approver)||!date(r.approvedAt)||!str(r.approvalRef))add(issues,"REVIEW","RENEWAL_APPROVAL_INCOMPLETE",id,"Renewal approval requires approver, date and evidence reference.");
  if(date(r.approvedAt)&&date(r.requestedAt)&&date(r.approvedAt)<date(r.requestedAt))add(issues,"REVIEW","RENEWAL_APPROVAL_PRECEDES_REQUEST",id,"Renewal approval predates its request.");
  if(!date(r.newExpiresAt))add(issues,"BLOCKER","RENEWAL_EXPIRY_INVALID",id,"Renewal requires a valid new expiry date.");
  if(date(r.newExpiresAt)&&date(e.expiresAt)&&date(r.newExpiresAt)<=date(e.expiresAt))add(issues,"REVIEW","RENEWAL_DOES_NOT_EXTEND",id,"Renewal expiry does not extend the existing expiry.");
 }
 for(const ev of events){
  const eid=str(ev?.exceptionId),e=exceptions.find(x=>str(x?.id)===eid);
  if(!e)add(issues,"REVIEW","EVENT_EXCEPTION_UNKNOWN",str(ev?.id)||eid,"Lifecycle event references an unknown exception.");
  if(!date(ev?.occurredAt))add(issues,"REVIEW","EVENT_DATE_INVALID",str(ev?.id)||eid,"Lifecycle event date missing or invalid.");
  if(!str(ev?.type))add(issues,"REVIEW","EVENT_TYPE_MISSING",str(ev?.id)||eid,"Lifecycle event type missing.");
  if(!str(ev?.evidenceRef))add(issues,"REVIEW","EVENT_EVIDENCE_MISSING",str(ev?.id)||eid,"Lifecycle event evidence reference missing.");
 }
 for(const [rid,list] of exByRecord){
  const open=list.filter(e=>["APPROVED","ACTIVE","RENEWAL_PENDING","EXPIRED"].includes(str(e.status).toUpperCase()));
  if(open.length>1)add(issues,"REVIEW","MULTIPLE_OPEN_EXCEPTIONS",rid,"Multiple open or expired exceptions are associated with one retention record.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviews=issues.length-blockers;
 return {schemaVersion:1,phase:411,audit:"evidence-retention-exception-lifecycle-expiry-renewal-and-closure-assurance",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviews?"REVIEW":"PASS",issues,summary:{records:records.length,exceptions:exceptions.length,renewals:renewals.length,events:events.length,blockers,reviews,expired:exceptions.filter(e=>str(e.status).toUpperCase()==="EXPIRED").length,closed:exceptions.filter(e=>str(e.status).toUpperCase()==="CLOSED").length}};
}
function selfTest(){
 const clean=evaluate({records:[{id:"R1"}],exceptions:[{id:"E1",recordId:"R1",reason:"Preserve evidence",owner:"ops",status:"ACTIVE",requestedAt:"2026-11-01",approver:"risk",approvedAt:"2026-11-02",approvalRef:"A1",expiresAt:"2027-02-01",compensatingControls:["restricted access"]}]});
 if(clean.status!=="PASS")throw Error("clean fixture did not PASS: "+JSON.stringify(clean.issues));
 const bad=evaluate({records:[{id:"R2"}],exceptions:[{id:"E2",recordId:"R2",reason:"x",owner:"ops",status:"ACTIVE",requestedAt:"2026-11-01",approver:"risk",approvedAt:"2026-11-02",approvalRef:"A2",expiresAt:"2026-12-01"}]});
 for(const code of ["EXCEPTION_OVERDUE_NOT_EXPIRED","COMPENSATING_CONTROLS_MISSING"])if(!bad.issues.some(x=>x.code===code))throw Error("missing "+code);
 return {clean:clean.status,negative:bad.status,assertions:3};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{
 const args=process.argv.slice(2),i=args.indexOf("--input");
 if(i<0||!args[i+1]){process.stderr.write("Usage: node phase411-evidence-retention-exception-lifecycle-expiry-renewal-and-closure-assurance-audit.mjs --input register.json [--output report.json] [--self-test]\n");process.exitCode=2;}
 else{const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;}
}

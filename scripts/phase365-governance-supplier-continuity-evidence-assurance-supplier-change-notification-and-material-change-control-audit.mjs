#!/usr/bin/env node
/**
 * Phase 365 — Supplier change notification and material change control.
 * Deterministic, read-only audit of supplied register metadata.
 */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(!s(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],suppliers=arr(input?.suppliers),changes=arr(input?.changes),assessments=arr(input?.impactAssessments);
 const supplierIds=new Set(suppliers.map(x=>s(x?.id)).filter(Boolean)),changeIds=new Set();
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIERS_EMPTY","suppliers","No supplier records supplied.");
 for(const [i,c] of changes.entries()){
  const p="changes["+i+"]",id=s(c?.id),status=s(c?.status).toLowerCase();
  if(!id)add(issues,"BLOCKER","CHANGE_ID_MISSING",p,"Change record ID missing.");
  else if(changeIds.has(id))add(issues,"BLOCKER","CHANGE_ID_DUPLICATE",p,"Change ID duplicated.");else changeIds.add(id);
  if(!supplierIds.has(s(c?.supplierId)))add(issues,"BLOCKER","CHANGE_SUPPLIER_UNRESOLVED",p,"Change does not resolve to a registered supplier.");
  if(!s(c?.category))add(issues,"REVIEW","CHANGE_CATEGORY_MISSING",p,"Change category is not recorded.");
  if(!s(c?.description))add(issues,"REVIEW","CHANGE_DESCRIPTION_MISSING",p,"Change description missing.");
  if(!dt(c?.proposedAt))add(issues,"REVIEW","PROPOSED_DATE_MISSING",p,"Proposal/notification date missing.");
  if(!dt(c?.effectiveAt))add(issues,"REVIEW","EFFECTIVE_DATE_MISSING",p,"Effective or planned implementation date missing.");
  const notice=dt(c?.notifiedAt),required=dt(c?.notificationDueAt);
  if(c?.notificationRequired===true&&notice===null)add(issues,"BLOCKER","REQUIRED_NOTICE_MISSING",p,"Required supplier change notice has no recorded sent date.");
  if(required!==null&&notice!==null&&notice>required)add(issues,"BLOCKER","NOTICE_LATE",p,"Notice was recorded after its contractual deadline.");
  if(c?.notificationRequired===true&&!s(c?.noticeEvidence))add(issues,"REVIEW","NOTICE_EVIDENCE_MISSING",p,"Required notice lacks a delivery/evidence reference.");
  if(c?.material===true&&c?.approvalRequired!==false&&status!=="approved"&&status!=="implemented")
   add(issues,"BLOCKER","MATERIAL_CHANGE_NOT_APPROVED",p,"Material change is not recorded as approved before implementation.");
  if(status==="implemented"&&dt(c?.effectiveAt)!==null&&dt(c.effectiveAt)>now)
   add(issues,"REVIEW","IMPLEMENTATION_DATE_FUTURE",p,"Change is marked implemented but its effective date is in the future.");
  if(c?.subcontractorChange===true&&!s(c?.subcontractorDetails))add(issues,"REVIEW","SUBCONTRACTOR_DETAILS_MISSING",p,"Subcontractor change lacks identity/scope details.");
  if(c?.locationChange===true&&!s(c?.newLocation))add(issues,"REVIEW","LOCATION_CHANGE_DETAILS_MISSING",p,"New supplier delivery/processing location is missing.");
  if(c?.securityImpact===true&&c?.securityReviewRequired!==false&&!s(c?.securityAssessmentReference))
   add(issues,"BLOCKER","SECURITY_REVIEW_MISSING",p,"Security-impacting change lacks a security assessment reference.");
  if(c?.continuityImpact===true&&!s(c?.continuityUpdateReference))
   add(issues,"REVIEW","CONTINUITY_UPDATE_MISSING",p,"Continuity-impacting change lacks an updated plan/reference.");
  if(c?.riskImpact===true&&!s(c?.riskRegisterReference))
   add(issues,"REVIEW","RISK_REGISTER_UPDATE_MISSING",p,"Risk-impacting change lacks a risk-register update reference.");
  if(status==="rejected"&&!s(c?.rejectionRationale))add(issues,"REVIEW","REJECTION_RATIONALE_MISSING",p,"Rejected change lacks rationale.");
  if(status==="approved"&&!s(c?.approvedBy))add(issues,"REVIEW","APPROVER_MISSING",p,"Approved change lacks an approver identity.");
 }
 for(const [i,a] of assessments.entries()){
  const p="impactAssessments["+i+"]";
  if(!changeIds.has(s(a?.changeId)))add(issues,"BLOCKER","ASSESSMENT_CHANGE_UNRESOLVED",p,"Impact assessment does not resolve to a change.");
  if(!s(a?.assessor))add(issues,"REVIEW","ASSESSOR_MISSING",p,"Impact assessor missing.");
  if(!dt(a?.assessedAt))add(issues,"REVIEW","ASSESSMENT_DATE_MISSING",p,"Impact assessment date missing.");
  if(!s(a?.serviceImpact))add(issues,"REVIEW","SERVICE_IMPACT_UNASSESSED",p,"Service impact conclusion missing.");
  if(!s(a?.securityImpact))add(issues,"REVIEW","SECURITY_IMPACT_UNASSESSED",p,"Security impact conclusion missing.");
  if(!s(a?.continuityImpact))add(issues,"REVIEW","CONTINUITY_IMPACT_UNASSESSED",p,"Continuity impact conclusion missing.");
  if(!s(a?.riskDecision))add(issues,"REVIEW","RISK_DECISION_MISSING",p,"Risk decision/acceptance disposition missing.");
  if(a?.riskAccepted===true&&(!s(a?.riskOwner)||!dt(a?.acceptanceExpiresAt)))
   add(issues,"REVIEW","RISK_ACCEPTANCE_INCOMPLETE",p,"Accepted change risk lacks owner or expiry.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:365,audit:"Supplier change notification and material change control",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,changes:changes.length,impactAssessments:assessments.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1"}],changes:[{id:"c1",supplierId:"s1",category:"service",description:"Hosting migration",proposedAt:"2026-12-01",effectiveAt:"2027-02-01",notificationRequired:true,notifiedAt:"2026-12-02",notificationDueAt:"2026-12-15",noticeEvidence:"notice/1",material:true,status:"approved",approvedBy:"Change board",securityImpact:true,securityAssessmentReference:"sec/1",continuityImpact:true,continuityUpdateReference:"bc/1",riskImpact:true,riskRegisterReference:"risk/1"}],impactAssessments:[{changeId:"c1",assessor:"Risk",assessedAt:"2026-12-03",serviceImpact:"low",securityImpact:"reviewed",continuityImpact:"updated",riskDecision:"approved"}]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.changes[0].notifiedAt="2026-12-20";
 if(evaluate(bad).status!=="BLOCKED")throw new Error("late notice should BLOCK");
 return "2 self-tests passed";
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase365-audit.mjs --input register.json [--output report.json] [--self-test]");const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),v=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],v);else process.stdout.write(v);process.exitCode=r.status==="BLOCKED"?2:r.status==="REVIEW"?1:0;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

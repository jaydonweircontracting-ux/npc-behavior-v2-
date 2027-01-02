#!/usr/bin/env node
/**
 * Phase 318 — Third-party training provider and external qualification audit.
 * Deterministic, local, read-only register audit.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(!s(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(issues,code,severity,message,ref=null)=>issues.push({code,severity,message,...(ref?{ref}:{})});

export function evaluate(input={},nowValue=Date.now()){
 const issues=[],providers=arr(input.providers),qualifications=arr(input.qualifications),
 verifications=arr(input.verifications),courses=arr(input.courses),deliveries=arr(input.deliveries),
 contracts=arr(input.contracts),reviews=arr(input.providerReviews),personnel=arr(input.personnel);
 const providerMap=new Map(),qualificationMap=new Map(),courseMap=new Map();
 const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 for(const p of providers){
  const id=s(p.id);if(!id){add(issues,"PROVIDER_ID_MISSING","ERROR","Provider record has no identifier.");continue;}
  if(providerMap.has(id))add(issues,"PROVIDER_ID_DUPLICATE","ERROR","Provider identifier is duplicated.",id);
  providerMap.set(id,p);
  if(!s(p.name))add(issues,"PROVIDER_NAME_MISSING","ERROR","Provider name is missing.",id);
  if(!s(p.owner))add(issues,"PROVIDER_OWNER_MISSING","ERROR","Internal accountable provider owner is missing.",id);
  if(!["active","suspended","expired","terminated","pending"].includes(s(p.status)))add(issues,"PROVIDER_STATUS_INVALID","ERROR","Provider status is invalid.",id);
  if(p.status==="active"&&!s(p.scope))add(issues,"PROVIDER_SCOPE_MISSING","ERROR","Active provider has no approved service scope.",id);
  if(p.status==="active"&&p.riskTier===undefined)add(issues,"PROVIDER_RISK_TIER_MISSING","REVIEW","Active provider has no recorded risk tier.",id);
 }
 for(const q of qualifications){
  const id=s(q.id);if(!id){add(issues,"QUALIFICATION_ID_MISSING","ERROR","External qualification record has no identifier.");continue;}
  if(qualificationMap.has(id))add(issues,"QUALIFICATION_ID_DUPLICATE","ERROR","Qualification identifier is duplicated.",id);
  qualificationMap.set(id,q);
  if(!providerMap.has(s(q.providerId)))add(issues,"QUALIFICATION_PROVIDER_DANGLING","ERROR","Qualification references an unknown provider.",id);
  if(!s(q.name))add(issues,"QUALIFICATION_NAME_MISSING","ERROR","Qualification name is missing.",id);
  if(!s(q.issuer))add(issues,"QUALIFICATION_ISSUER_MISSING","ERROR","Qualification issuer is missing.",id);
  if(!s(q.credentialNumber))add(issues,"CREDENTIAL_REFERENCE_MISSING","ERROR","Credential reference is missing.",id);
  if(!dt(q.issuedAt))add(issues,"QUALIFICATION_ISSUE_DATE_INVALID","ERROR","Qualification issue date is missing or invalid.",id);
  const expiry=dt(q.expiresAt);
  if(q.expiresAt&&!expiry)add(issues,"QUALIFICATION_EXPIRY_INVALID","ERROR","Qualification expiry date is invalid.",id);
  if(expiry&&expiry<now&&q.status==="current")add(issues,"QUALIFICATION_EXPIRED_CURRENT","ERROR","Expired qualification remains marked current.",id);
  if(!s(q.evidenceId))add(issues,"QUALIFICATION_EVIDENCE_MISSING","ERROR","Qualification evidence reference is missing.",id);
 }
 for(const v of verifications){
  const id=s(v.id),qid=s(v.qualificationId);
  if(!qualificationMap.has(qid))add(issues,"VERIFICATION_QUALIFICATION_DANGLING","ERROR","Verification references an unknown qualification.",id||null);
  if(!s(v.verifier))add(issues,"VERIFIER_MISSING","ERROR","Qualification verification has no verifier.",id||null);
  if(!dt(v.verifiedAt))add(issues,"VERIFICATION_DATE_INVALID","ERROR","Verification date is missing or invalid.",id||null);
  if(!["verified","rejected","pending"].includes(s(v.result)))add(issues,"VERIFICATION_RESULT_INVALID","ERROR","Verification result must be verified, rejected or pending.",id||null);
  if(v.result==="verified"&&!s(v.sourceReference))add(issues,"VERIFICATION_SOURCE_MISSING","ERROR","Verified qualification has no issuer/source reference.",id||null);
  if(v.result==="verified"&&!s(v.evidenceId))add(issues,"VERIFICATION_EVIDENCE_MISSING","ERROR","Verified qualification has no verification evidence.",id||null);
 }
 for(const c of courses){
  const id=s(c.id);if(!id){add(issues,"COURSE_ID_MISSING","ERROR","Provider course record has no identifier.");continue;}
  if(courseMap.has(id))add(issues,"COURSE_ID_DUPLICATE","ERROR","Provider course identifier is duplicated.",id);
  courseMap.set(id,c);
  if(!providerMap.has(s(c.providerId)))add(issues,"COURSE_PROVIDER_DANGLING","ERROR","Course references an unknown provider.",id);
  if(!s(c.title))add(issues,"COURSE_TITLE_MISSING","ERROR","Course title is missing.",id);
  if(!s(c.version))add(issues,"COURSE_VERSION_MISSING","ERROR","Course version is missing.",id);
  if(!s(c.competency))add(issues,"COURSE_COMPETENCY_MISSING","ERROR","Course has no mapped competency.",id);
  if(c.status==="approved"&&!dt(c.approvedAt))add(issues,"COURSE_APPROVAL_DATE_MISSING","ERROR","Approved course has no approval date.",id);
  if(c.status==="approved"&&!s(c.approvalEvidenceId))add(issues,"COURSE_APPROVAL_EVIDENCE_MISSING","ERROR","Approved course has no approval evidence.",id);
 }
 for(const d of deliveries){
  const id=s(d.id);
  if(!courseMap.has(s(d.courseId)))add(issues,"DELIVERY_COURSE_DANGLING","ERROR","Course delivery references an unknown course.",id||null);
  if(!providerMap.has(s(d.providerId)))add(issues,"DELIVERY_PROVIDER_DANGLING","ERROR","Course delivery references an unknown provider.",id||null);
  if(!dt(d.deliveredAt))add(issues,"DELIVERY_DATE_INVALID","ERROR","Delivery date is missing or invalid.",id||null);
  if(!s(d.facilitator))add(issues,"DELIVERY_FACILITATOR_MISSING","ERROR","Delivery record has no facilitator.",id||null);
  if(!s(d.attendanceEvidenceId))add(issues,"DELIVERY_ATTENDANCE_EVIDENCE_MISSING","ERROR","Delivery attendance evidence is missing.",id||null);
  if(d.status==="completed"&&!s(d.outcomeEvidenceId))add(issues,"DELIVERY_OUTCOME_EVIDENCE_MISSING","ERROR","Completed delivery has no outcome evidence.",id||null);
 }
 for(const c of contracts){
  const id=s(c.id);
  if(!providerMap.has(s(c.providerId)))add(issues,"CONTRACT_PROVIDER_DANGLING","ERROR","Provider contract references an unknown provider.",id||null);
  if(!dt(c.effectiveAt))add(issues,"CONTRACT_EFFECTIVE_DATE_INVALID","ERROR","Contract effective date is missing or invalid.",id||null);
  const expiry=dt(c.expiresAt);
  if(c.expiresAt&&!expiry)add(issues,"CONTRACT_EXPIRY_INVALID","ERROR","Contract expiry date is invalid.",id||null);
  if(expiry&&dt(c.effectiveAt)&&expiry<=dt(c.effectiveAt))add(issues,"CONTRACT_DATE_ORDER","ERROR","Contract expiry must follow its effective date.",id||null);
  if(c.status==="active"&&expiry&&expiry<now)add(issues,"CONTRACT_EXPIRED_ACTIVE","ERROR","Expired provider contract remains active.",id||null);
  if(c.status==="active"&&!s(c.scope))add(issues,"CONTRACT_SCOPE_MISSING","ERROR","Active contract has no defined scope.",id||null);
  if(c.status==="active"&&!s(c.evidenceId))add(issues,"CONTRACT_EVIDENCE_MISSING","ERROR","Active contract has no supporting evidence.",id||null);
 }
 for(const r of providerReviews){
  const id=s(r.id),due=dt(r.dueAt),done=dt(r.completedAt);
  if(!providerMap.has(s(r.providerId)))add(issues,"PROVIDER_REVIEW_DANGLING","ERROR","Provider review references an unknown provider.",id||null);
  if(!s(r.reviewer))add(issues,"PROVIDER_REVIEWER_MISSING","ERROR","Provider review has no reviewer.",id||null);
  if(!due)add(issues,"PROVIDER_REVIEW_DUE_INVALID","ERROR","Provider review due date is missing or invalid.",id||null);
  if(!done&&due&&due<now)add(issues,"PROVIDER_REVIEW_OVERDUE","ERROR","Provider review is overdue.",id||null);
  if(done&&!s(r.outcome))add(issues,"PROVIDER_REVIEW_OUTCOME_MISSING","ERROR","Completed provider review has no outcome.",id||null);
  if(done&&!s(r.evidenceId))add(issues,"PROVIDER_REVIEW_EVIDENCE_MISSING","ERROR","Completed provider review has no evidence.",id||null);
 }
 for(const p of personnel){
  const id=s(p.id);
  if(!providerMap.has(s(p.providerId)))add(issues,"PROVIDER_PERSON_DANGLING","ERROR","Provider personnel record references an unknown provider.",id||null);
  if(!s(p.name))add(issues,"PROVIDER_PERSON_NAME_MISSING","ERROR","Provider personnel name is missing.",id||null);
  if(!s(p.role))add(issues,"PROVIDER_PERSON_ROLE_MISSING","ERROR","Provider personnel role is missing.",id||null);
  if(p.credentialId&&!qualificationMap.has(s(p.credentialId)))add(issues,"PERSON_CREDENTIAL_DANGLING","ERROR","Provider personnel credential reference is unresolved.",id||null);
 }
 const errors=issues.filter(x=>x.severity==="ERROR").length,reviewCount=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":reviewCount?"REVIEW":"PASS",issues,
 summary:{providers:providers.length,qualifications:qualifications.length,verifications:verifications.length,courses:courses.length,deliveries:deliveries.length,contracts:contracts.length,providerReviews:providerReviews.length,personnel:personnel.length,errors,reviewItems:reviewCount}};
}
function selfTest(){
 const r=evaluate({providers:[{id:"p1",name:"Training Partner",owner:"Internal Lead",status:"active",scope:"Continuity training",riskTier:"medium"}],
 qualifications:[{id:"q1",providerId:"p1",name:"Accreditation",issuer:"Issuer",credentialNumber:"X1",issuedAt:"2026-01-01",status:"current",evidenceId:"ev1"}],
 verifications:[{id:"v1",qualificationId:"q1",verifier:"Reviewer",verifiedAt:"2026-01-02",result:"verified",sourceReference:"issuer-register",evidenceId:"ev2"}]},Date.parse("2026-03-01"));
 if(r.status!=="PASS")throw new Error(JSON.stringify(r));return r;
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){selfTest();process.stdout.write("PASS self-test\\n");return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase318-*.mjs --input provider-register.json [--output report.json] | --self-test");
 const report=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8")));const o=a.indexOf("--output"),json=JSON.stringify(report,null,2)+"\\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(import.meta.url===new URL(process.argv[1],"file:").href)main();

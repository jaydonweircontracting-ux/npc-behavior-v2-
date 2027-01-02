#!/usr/bin/env node
/**
 * Phase308 — Supplier Continuity Evidence Retention, Retrieval, Legal Hold and Secure Disposal Audit
 * Local read-only inspection of a supplied evidence-governance register.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{const n=Date.parse(v);return s(v)&&Number.isFinite(n)?n:null;};
const add=(issues,code,severity,path,message)=>issues.push({code,severity,path,message});
export function evaluate(input, nowValue=new Date().toISOString()){
 const issues=[],records=arr(input?.evidenceRecords),holds=arr(input?.legalHolds),retrievals=arr(input?.retrievalTests),disposals=arr(input?.disposals),exceptions=arr(input?.retentionExceptions);
 const ids=new Set(),holdIds=new Set(),now=dt(nowValue);
 if(!now)add(issues,"AUDIT_TIME_INVALID","high","now","Evaluation timestamp is invalid.");
 records.forEach((r,i)=>{
  const p=`evidenceRecords[${i}]`,id=s(r?.id);
  if(!id)add(issues,"EVIDENCE_ID_MISSING","high",p,"Evidence record has no stable identifier.");
  else if(ids.has(id))add(issues,"EVIDENCE_ID_DUPLICATE","high",p,"Duplicate evidence identifier.");else ids.add(id);
  if(!s(r?.owner))add(issues,"EVIDENCE_OWNER_MISSING","medium",p,"Evidence owner is missing.");
  if(!s(r?.classification))add(issues,"EVIDENCE_CLASSIFICATION_MISSING","medium",p,"Sensitivity/classification is missing.");
  if(!s(r?.storageLocator))add(issues,"EVIDENCE_STORAGE_LOCATOR_MISSING","high",p,"Storage locator is missing.");
  if(!s(r?.retentionRule))add(issues,"RETENTION_RULE_MISSING","high",p,"Retention schedule/rule reference is missing.");
  if(!dt(r?.retentionStart))add(issues,"RETENTION_START_INVALID","medium",p,"Retention start date is missing or invalid.");
  if(!dt(r?.retentionUntil))add(issues,"RETENTION_END_INVALID","high",p,"Retention end date is missing or invalid.");
  if(dt(r?.retentionStart)&&dt(r?.retentionUntil)&&dt(r.retentionStart)>dt(r.retentionUntil))add(issues,"RETENTION_WINDOW_INVALID","high",p,"Retention end precedes retention start.");
  if(!s(r?.integrityReference))add(issues,"EVIDENCE_INTEGRITY_REFERENCE_MISSING","medium",p,"Integrity/provenance reference is missing.");
  if(r?.retrievalRequired===true&&!s(r?.retrievalProcedure))add(issues,"RETRIEVAL_PROCEDURE_MISSING","medium",p,"Required retrieval procedure is not documented.");
 });
 holds.forEach((h,i)=>{
  const p=`legalHolds[${i}]`,id=s(h?.id);
  if(!id)add(issues,"HOLD_ID_MISSING","high",p,"Legal hold has no stable identifier.");
  else if(holdIds.has(id))add(issues,"HOLD_ID_DUPLICATE","high",p,"Duplicate legal-hold identifier.");else holdIds.add(id);
  if(!Array.isArray(h?.evidenceRecordIds)||!h.evidenceRecordIds.length)add(issues,"HOLD_SCOPE_MISSING","high",p,"Legal hold has no scoped evidence records.");
  else h.evidenceRecordIds.forEach((x,j)=>{if(!ids.has(s(x)))add(issues,"HOLD_EVIDENCE_LINK_INVALID","high",`${p}.evidenceRecordIds[${j}]`,"Hold references an unknown evidence record.");});
  if(!s(h?.authorityRef))add(issues,"HOLD_AUTHORITY_MISSING","high",p,"Hold authority/instruction reference is missing.");
  if(!s(h?.issuedBy)||!dt(h?.issuedAt))add(issues,"HOLD_ISSUANCE_TRACE_MISSING","high",p,"Hold issuer or issue date is missing.");
  if(h?.status==="released"&&(!s(h?.releasedBy)||!dt(h?.releasedAt)||!s(h?.releaseAuthorityRef)))add(issues,"HOLD_RELEASE_TRACE_INCOMPLETE","high",p,"Released hold lacks release authority, actor, or timestamp.");
  if(h?.status==="active"&&h?.reviewRequired===true&&!dt(h?.nextReviewAt))add(issues,"HOLD_REVIEW_DATE_MISSING","medium",p,"Active hold requires review but has no next review date.");
 });
 retrievals.forEach((r,i)=>{
  const p=`retrievalTests[${i}]`;
  if(!s(r?.evidenceRecordId)||!ids.has(s(r?.evidenceRecordId)))add(issues,"RETRIEVAL_EVIDENCE_LINK_INVALID","high",p,"Retrieval test is not linked to a known evidence record.");
  if(!dt(r?.testedAt))add(issues,"RETRIEVAL_TEST_DATE_INVALID","medium",p,"Retrieval test date is missing or invalid.");
  if(!s(r?.testedBy))add(issues,"RETRIEVAL_TESTER_MISSING","medium",p,"Retrieval tester is missing.");
  if(!s(r?.result))add(issues,"RETRIEVAL_RESULT_MISSING","high",p,"Retrieval result is missing.");
  if(r?.result==="failed"&&!s(r?.remediationRef))add(issues,"RETRIEVAL_FAILURE_UNRESOLVED","high",p,"Failed retrieval has no remediation reference.");
  if(r?.result==="passed"&&!s(r?.retrievedArtifactRef))add(issues,"RETRIEVED_ARTIFACT_REFERENCE_MISSING","medium",p,"Successful retrieval has no artifact reference.");
 });
 disposals.forEach((d,i)=>{
  const p=`disposals[${i}]`,id=s(d?.evidenceRecordId);
  if(!id||!ids.has(id))add(issues,"DISPOSAL_EVIDENCE_LINK_INVALID","high",p,"Disposal does not reference a known evidence record.");
  const rec=records.find(x=>s(x?.id)===id);
  if(rec&&dt(rec.retentionUntil)&&dt(d?.disposedAt)<dt(rec.retentionUntil))add(issues,"PREMATURE_DISPOSAL","high",p,"Disposal date precedes the scheduled retention end.");
  if(!dt(d?.disposedAt))add(issues,"DISPOSAL_DATE_INVALID","high",p,"Disposal date is missing or invalid.");
  if(!s(d?.authorizedBy)||!s(d?.authorizationRef))add(issues,"DISPOSAL_AUTHORIZATION_MISSING","high",p,"Disposal authorization actor or reference is missing.");
  if(!s(d?.method))add(issues,"DISPOSAL_METHOD_MISSING","medium",p,"Disposal method is not recorded.");
  if(!s(d?.verificationRef)||!s(d?.verifiedBy))add(issues,"DISPOSAL_VERIFICATION_MISSING","high",p,"Disposal verification evidence or verifier is missing.");
  if(!s(d?.auditEventRef))add(issues,"DISPOSAL_AUDIT_TRAIL_MISSING","high",p,"Disposal audit-trail reference is missing.");
  const activeHold=holds.some(h=>h?.status==="active"&&arr(h?.evidenceRecordIds).map(s).includes(id));
  if(activeHold)add(issues,"DISPOSAL_DURING_ACTIVE_HOLD","high",p,"Evidence is marked for disposal while an active legal hold covers it.");
 });
 exceptions.forEach((e,i)=>{
  const p=`retentionExceptions[${i}]`;
  if(!s(e?.id))add(issues,"RETENTION_EXCEPTION_ID_MISSING","medium",p,"Retention exception has no stable identifier.");
  if(!s(e?.evidenceRecordId)||!ids.has(s(e?.evidenceRecordId)))add(issues,"RETENTION_EXCEPTION_LINK_INVALID","high",p,"Exception is not linked to known evidence.");
  if(!s(e?.rationale)||!s(e?.owner)||!dt(e?.reviewAt))add(issues,"RETENTION_EXCEPTION_GOVERNANCE_INCOMPLETE","high",p,"Exception lacks rationale, owner, or review/expiry date.");
  if(e?.status==="closed"&&!s(e?.closureEvidence))add(issues,"RETENTION_EXCEPTION_CLOSURE_MISSING","high",p,"Closed exception has no closure evidence.");
  if(e?.status==="open"&&now&&dt(e?.reviewAt)&&dt(e.reviewAt)<now)add(issues,"RETENTION_EXCEPTION_OVERDUE","high",p,"Open retention exception is past its review/expiry date.");
 });
 const high=issues.filter(x=>x.severity==="high").length,medium=issues.filter(x=>x.severity==="medium").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:high?"BLOCKED":medium||issues.length?"REVIEW":"PASS",issues,
 summary:{evidenceRecords:records.length,legalHolds:holds.length,retrievalTests:retrievals.length,disposals:disposals.length,retentionExceptions:exceptions.length,high,medium,low:issues.length-high-medium}};
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({evidenceRecords:[],legalHolds:[],retrievalTests:[],disposals:[],retentionExceptions:[]});if(r.status!=="PASS"||r.mutated!==false)process.exitCode=1;console.log(JSON.stringify(r,null,2));return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase308-...mjs --input register.json [--output report.json] | --self-test");process.exitCode=2;return;}const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),j=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status!=="PASS")process.exitCode=1;}
main();

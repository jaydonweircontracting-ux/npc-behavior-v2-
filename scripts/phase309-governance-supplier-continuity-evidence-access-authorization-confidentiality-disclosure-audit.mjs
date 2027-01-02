#!/usr/bin/env node
/**
 * Phase309 — Supplier Continuity Evidence Access Authorization, Confidentiality and Disclosure Audit
 * Read-only inspection of access grants, access events, and disclosure records.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{const n=Date.parse(v);return s(v)&&Number.isFinite(n)?n:null;};
const add=(issues,code,severity,path,message)=>issues.push({code,severity,path,message});
export function evaluate(input,nowValue=new Date().toISOString()){
 const issues=[],records=arr(input?.evidenceRecords),grants=arr(input?.accessGrants),events=arr(input?.accessEvents),disclosures=arr(input?.disclosures),reviews=arr(input?.accessReviews),now=dt(nowValue);
 const recordIds=new Set(records.map(r=>s(r?.id)).filter(Boolean)),grantIds=new Set();
 if(!now)add(issues,"AUDIT_TIME_INVALID","high","now","Evaluation timestamp is invalid.");
 records.forEach((r,i)=>{const p=`evidenceRecords[${i}]`;if(!s(r?.id))add(issues,"EVIDENCE_ID_MISSING","high",p,"Evidence record identifier is missing.");if(!s(r?.classification))add(issues,"EVIDENCE_CLASSIFICATION_MISSING","high",p,"Evidence classification is missing.");if(!s(r?.handlingRule))add(issues,"HANDLING_RULE_MISSING","medium",p,"Confidentiality/handling rule is missing.");});
 grants.forEach((g,i)=>{
  const p=`accessGrants[${i}]`,id=s(g?.id);
  if(!id)add(issues,"GRANT_ID_MISSING","high",p,"Access grant has no stable identifier.");else if(grantIds.has(id))add(issues,"GRANT_ID_DUPLICATE","high",p,"Duplicate access grant identifier.");else grantIds.add(id);
  if(!s(g?.principal))add(issues,"GRANT_PRINCIPAL_MISSING","high",p,"Principal or service identity is missing.");
  if(!s(g?.evidenceRecordId)||!recordIds.has(s(g?.evidenceRecordId)))add(issues,"GRANT_EVIDENCE_LINK_INVALID","high",p,"Grant is not linked to known evidence.");
  if(!s(g?.roleOrPurpose))add(issues,"GRANT_PURPOSE_MISSING","medium",p,"Role or business purpose is missing.");
  if(!s(g?.approvedBy)||!s(g?.approvalRef))add(issues,"GRANT_APPROVAL_MISSING","high",p,"Grant approver or approval evidence is missing.");
  if(!dt(g?.grantedAt))add(issues,"GRANT_DATE_INVALID","medium",p,"Grant date is missing or invalid.");
  if(!dt(g?.expiresAt))add(issues,"GRANT_EXPIRY_MISSING","high",p,"Grant expiry is missing.");
  if(dt(g?.grantedAt)&&dt(g?.expiresAt)&&dt(g.grantedAt)>dt(g.expiresAt))add(issues,"GRANT_WINDOW_INVALID","high",p,"Grant expiry precedes grant date.");
  if(g?.status==="active"&&now&&dt(g?.expiresAt)&&dt(g.expiresAt)<now)add(issues,"EXPIRED_GRANT_STILL_ACTIVE","high",p,"Expired grant remains marked active.");
  if(g?.leastPrivilegeReviewed!==true)add(issues,"LEAST_PRIVILEGE_REVIEW_MISSING","medium",p,"Least-privilege review is not evidenced.");
  if(g?.status==="revoked"&&(!s(g?.revokedBy)||!dt(g?.revokedAt)))add(issues,"GRANT_REVOCATION_TRACE_MISSING","high",p,"Revoked grant lacks actor or timestamp.");
 });
 events.forEach((e,i)=>{
  const p=`accessEvents[${i}]`;
  if(!s(e?.id))add(issues,"ACCESS_EVENT_ID_MISSING","medium",p,"Access event has no identifier.");
  if(!dt(e?.occurredAt))add(issues,"ACCESS_EVENT_DATE_INVALID","high",p,"Access event timestamp is missing or invalid.");
  if(!s(e?.principal))add(issues,"ACCESS_EVENT_PRINCIPAL_MISSING","high",p,"Accessing principal is missing.");
  if(!s(e?.evidenceRecordId)||!recordIds.has(s(e?.evidenceRecordId)))add(issues,"ACCESS_EVENT_EVIDENCE_LINK_INVALID","high",p,"Access event references unknown evidence.");
  if(!s(e?.grantId)||!grantIds.has(s(e?.grantId)))add(issues,"ACCESS_EVENT_GRANT_LINK_INVALID","high",p,"Access event is not linked to a known grant.");
  const grant=grants.find(g=>s(g?.id)===s(e?.grantId));
  if(grant&&s(grant.principal)!==s(e.principal))add(issues,"ACCESS_PRINCIPAL_GRANT_MISMATCH","high",p,"Event principal differs from the grant principal.");
  if(grant&&s(grant.evidenceRecordId)!==s(e.evidenceRecordId))add(issues,"ACCESS_SCOPE_GRANT_MISMATCH","high",p,"Event evidence differs from the grant scope.");
  if(grant&&dt(e?.occurredAt)&&dt(grant?.grantedAt)&&dt(e.occurredAt)<dt(grant.grantedAt))add(issues,"ACCESS_BEFORE_GRANT","high",p,"Access predates the grant.");
  if(grant&&dt(e?.occurredAt)&&dt(grant?.expiresAt)&&dt(e.occurredAt)>dt(grant.expiresAt))add(issues,"ACCESS_AFTER_EXPIRY","high",p,"Access occurred after grant expiry.");
  if(grant&&grant.status==="revoked"&&dt(e?.occurredAt)&&dt(grant?.revokedAt)&&dt(e.occurredAt)>dt(grant.revokedAt))add(issues,"ACCESS_AFTER_REVOCATION","high",p,"Access occurred after grant revocation.");
  if(e?.outcome==="denied"&&!s(e?.denialDisposition))add(issues,"DENIED_ACCESS_UNREVIEWED","medium",p,"Denied access has no disposition.");
 });
 disclosures.forEach((d,i)=>{
  const p=`disclosures[${i}]`;
  if(!s(d?.id))add(issues,"DISCLOSURE_ID_MISSING","high",p,"Disclosure has no stable identifier.");
  if(!s(d?.evidenceRecordId)||!recordIds.has(s(d?.evidenceRecordId)))add(issues,"DISCLOSURE_EVIDENCE_LINK_INVALID","high",p,"Disclosure is not linked to known evidence.");
  if(!s(d?.recipient))add(issues,"DISCLOSURE_RECIPIENT_MISSING","high",p,"Recipient is missing.");
  if(!s(d?.purpose))add(issues,"DISCLOSURE_PURPOSE_MISSING","medium",p,"Disclosure purpose is missing.");
  if(!s(d?.authorityRef)||!s(d?.approvedBy))add(issues,"DISCLOSURE_AUTHORIZATION_MISSING","high",p,"Disclosure authority or approver is missing.");
  if(!dt(d?.disclosedAt))add(issues,"DISCLOSURE_DATE_INVALID","high",p,"Disclosure timestamp is missing or invalid.");
  if(!s(d?.dataScope))add(issues,"DISCLOSURE_SCOPE_MISSING","medium",p,"Disclosed information scope is missing.");
  if(!s(d?.secureTransferEvidence))add(issues,"DISCLOSURE_TRANSFER_CONTROL_MISSING","medium",p,"Secure transfer evidence is missing.");
  if(d?.crossBorder===true&&!s(d?.crossBorderAssessmentRef))add(issues,"CROSS_BORDER_ASSESSMENT_MISSING","high",p,"Cross-border disclosure has no assessment reference.");
  if(d?.status==="withdrawn"&&!s(d?.withdrawalEvidence))add(issues,"DISCLOSURE_WITHDRAWAL_EVIDENCE_MISSING","medium",p,"Withdrawn disclosure has no evidence.");
 });
 reviews.forEach((r,i)=>{
  const p=`accessReviews[${i}]`;
  if(!s(r?.grantId)||!grantIds.has(s(r?.grantId)))add(issues,"ACCESS_REVIEW_GRANT_LINK_INVALID","medium",p,"Review does not link to a known grant.");
  if(!dt(r?.reviewedAt)||!s(r?.reviewedBy))add(issues,"ACCESS_REVIEW_TRACE_MISSING","medium",p,"Review date or reviewer is missing.");
  if(!s(r?.decision))add(issues,"ACCESS_REVIEW_DECISION_MISSING","high",p,"Access review decision is missing.");
  if(r?.decision==="revoke"&&!s(r?.revocationRef))add(issues,"ACCESS_REVIEW_REVOCATION_UNLINKED","high",p,"Revocation decision has no completion reference.");
 });
 const high=issues.filter(x=>x.severity==="high").length,medium=issues.filter(x=>x.severity==="medium").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:high?"BLOCKED":medium||issues.length?"REVIEW":"PASS",issues,
 summary:{evidenceRecords:records.length,accessGrants:grants.length,accessEvents:events.length,disclosures:disclosures.length,accessReviews:reviews.length,high,medium,low:issues.length-high-medium}};
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({evidenceRecords:[],accessGrants:[],accessEvents:[],disclosures:[],accessReviews:[]});if(r.status!=="PASS"||r.mutated!==false)process.exitCode=1;console.log(JSON.stringify(r,null,2));return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase309-...mjs --input register.json [--output report.json] | --self-test");process.exitCode=2;return;}const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),j=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status!=="PASS")process.exitCode=1;}
main();

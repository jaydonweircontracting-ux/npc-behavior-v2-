#!/usr/bin/env node
/**
 * Phase307 — Supplier Continuity Audit-Trail Integrity, Correction History and Version Control Audit
 * Read-only local inspection of a supplied JSON evidence register.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const validDate=v=>{const n=Date.parse(v);return s(v)&&Number.isFinite(n);};
const add=(issues,code,severity,path,message)=>issues.push({code,severity,path,message});
export function evaluate(input){
 const issues=[],events=arr(input?.auditEvents),corrections=arr(input?.corrections),versions=arr(input?.versions),records=arr(input?.controlledRecords);
 const eventIds=new Set(),recordIds=new Set(),versionIds=new Set();
 events.forEach((e,i)=>{
  const p=`auditEvents[${i}]`,id=s(e?.id);
  if(!id)add(issues,"EVENT_ID_MISSING","high",p,"Audit event has no stable identifier.");
  else if(eventIds.has(id))add(issues,"EVENT_ID_DUPLICATE","high",p,"Duplicate audit event identifier.");else eventIds.add(id);
  if(!validDate(e?.occurredAt))add(issues,"EVENT_TIMESTAMP_INVALID","high",p,"Event timestamp is missing or invalid.");
  if(!s(e?.actor))add(issues,"EVENT_ACTOR_MISSING","high",p,"Actor identity or service principal is not recorded.");
  if(!s(e?.action))add(issues,"EVENT_ACTION_MISSING","high",p,"Action type is missing.");
  if(!s(e?.targetRecordId))add(issues,"EVENT_TARGET_MISSING","high",p,"Target record identifier is missing.");
  if(!s(e?.outcome))add(issues,"EVENT_OUTCOME_MISSING","medium",p,"Action outcome is missing.");
  if(!s(e?.evidenceRef))add(issues,"EVENT_EVIDENCE_MISSING","medium",p,"Supporting event evidence reference is missing.");
  if(e?.privileged===true&&!s(e?.authorizationRef))add(issues,"PRIVILEGED_EVENT_UNAUTHORIZED","high",p,"Privileged action has no authorization reference.");
  if(e?.failed===true&&!s(e?.failureDisposition))add(issues,"FAILED_EVENT_UNRESOLVED","medium",p,"Failed event has no disposition or investigation reference.");
 });
 records.forEach((r,i)=>{
  const p=`controlledRecords[${i}]`,id=s(r?.id);
  if(!id)add(issues,"CONTROLLED_RECORD_ID_MISSING","high",p,"Controlled record has no stable identifier.");
  else if(recordIds.has(id))add(issues,"CONTROLLED_RECORD_ID_DUPLICATE","high",p,"Duplicate controlled record identifier.");else recordIds.add(id);
  if(!s(r?.owner))add(issues,"RECORD_OWNER_MISSING","medium",p,"Record owner is missing.");
  if(!s(r?.classification))add(issues,"RECORD_CLASSIFICATION_MISSING","low",p,"Record classification is missing.");
  if(!s(r?.currentVersionId))add(issues,"CURRENT_VERSION_MISSING","high",p,"Current version identifier is missing.");
  if(!s(r?.retentionRule))add(issues,"RETENTION_RULE_MISSING","medium",p,"Retention rule/reference is missing.");
 });
 versions.forEach((v,i)=>{
  const p=`versions[${i}]`,id=s(v?.id);
  if(!id)add(issues,"VERSION_ID_MISSING","high",p,"Version has no stable identifier.");
  else if(versionIds.has(id))add(issues,"VERSION_ID_DUPLICATE","high",p,"Duplicate version identifier.");else versionIds.add(id);
  if(!s(v?.recordId)||!recordIds.has(s(v?.recordId)))add(issues,"VERSION_RECORD_LINK_INVALID","high",p,"Version does not link to a controlled record in the register.");
  if(!s(v?.versionLabel))add(issues,"VERSION_LABEL_MISSING","medium",p,"Version label is missing.");
  if(!validDate(v?.createdAt))add(issues,"VERSION_DATE_INVALID","high",p,"Version creation timestamp is missing or invalid.");
  if(!s(v?.createdBy))add(issues,"VERSION_AUTHOR_MISSING","medium",p,"Version author is missing.");
  if(!s(v?.changeSummary))add(issues,"VERSION_CHANGE_SUMMARY_MISSING","medium",p,"Change summary is missing.");
  if(!s(v?.integrityDigest))add(issues,"VERSION_INTEGRITY_DIGEST_MISSING","high",p,"Integrity digest or immutable storage reference is missing.");
  if(v?.approved===true&&!s(v?.approvalRef))add(issues,"VERSION_APPROVAL_EVIDENCE_MISSING","high",p,"Approved version lacks approval evidence.");
 });
 corrections.forEach((c,i)=>{
  const p=`corrections[${i}]`;
  if(!s(c?.id))add(issues,"CORRECTION_ID_MISSING","medium",p,"Correction has no stable identifier.");
  if(!s(c?.recordId)||!recordIds.has(s(c?.recordId)))add(issues,"CORRECTION_RECORD_LINK_INVALID","high",p,"Correction is not linked to a controlled record.");
  if(!s(c?.priorVersionId)||!versionIds.has(s(c?.priorVersionId)))add(issues,"CORRECTION_PRIOR_VERSION_INVALID","high",p,"Prior version reference is missing or invalid.");
  if(!s(c?.newVersionId)||!versionIds.has(s(c?.newVersionId)))add(issues,"CORRECTION_NEW_VERSION_INVALID","high",p,"New version reference is missing or invalid.");
  if(!s(c?.reason))add(issues,"CORRECTION_REASON_MISSING","high",p,"Correction reason is missing.");
  if(!s(c?.requestedBy)||!validDate(c?.requestedAt))add(issues,"CORRECTION_REQUEST_TRACE_MISSING","medium",p,"Requester or request timestamp is missing.");
  if(!s(c?.approvedBy)||!validDate(c?.approvedAt))add(issues,"CORRECTION_APPROVAL_TRACE_MISSING","high",p,"Approver or approval timestamp is missing.");
  if(c?.backdated===true&&!s(c?.backdatingRationale))add(issues,"BACKDATED_CHANGE_UNJUSTIFIED","high",p,"Backdated change lacks explicit rationale.");
  if(!s(c?.auditEventId)||!eventIds.has(s(c?.auditEventId)))add(issues,"CORRECTION_EVENT_LINK_INVALID","high",p,"Correction does not link to a recorded audit event.");
 });
 records.forEach((r,i)=>{
  if(s(r?.currentVersionId)&&!versionIds.has(s(r.currentVersionId)))add(issues,"CURRENT_VERSION_LINK_INVALID","high",`controlledRecords[${i}]`,"Current version does not exist in the supplied version register.");
 });
 const high=issues.filter(x=>x.severity==="high").length,medium=issues.filter(x=>x.severity==="medium").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:high?"BLOCKED":medium||issues.length?"REVIEW":"PASS",issues,
 summary:{auditEvents:events.length,corrections:corrections.length,versions:versions.length,controlledRecords:records.length,high,medium,low:issues.length-high-medium}};
}
function main(){
 const a=process.argv.slice(2);
 if(a.includes("--self-test")){const r=evaluate({auditEvents:[],corrections:[],versions:[],controlledRecords:[]});if(r.status!=="PASS"||r.mutated!==false)process.exitCode=1;console.log(JSON.stringify(r,null,2));return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase307-...mjs --input register.json [--output report.json] | --self-test");process.exitCode=2;return;}
 const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),j=JSON.stringify(r,null,2)+"\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status!=="PASS")process.exitCode=1;
}
main();

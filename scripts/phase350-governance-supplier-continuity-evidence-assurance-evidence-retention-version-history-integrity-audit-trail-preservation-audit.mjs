#!/usr/bin/env node
/**
 * Phase 350 — Evidence retention, version history, integrity and audit-trail metadata audit.
 * Read-only. Hashes are format-checked only; file bytes are not retrieved or rehashed.
 */
import fs from "node:fs";
const txt=v=>typeof v==="string"?v.trim():"";
const dt=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const list=v=>Array.isArray(v)?v:[];
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
  const now=dt(nowValue);if(now===null)throw new Error("nowValue must be a valid date");
  const issues=[], seen=new Set(), evidence=list(input?.evidence), events=list(input?.auditEvents);
  const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
  evidence.forEach((e,i)=>{
    const p=`evidence[${i}]`,id=txt(e?.id);
    if(!id)add("BLOCKER","EVIDENCE_ID_MISSING",p,"Evidence item requires a stable id.");
    else if(seen.has(id))add("BLOCKER","EVIDENCE_ID_DUPLICATE",p,`Duplicate evidence id: ${id}.`);
    else seen.add(id);
    if(!txt(e?.owner))add("REVIEW","EVIDENCE_OWNER_MISSING",p,"Assign an evidence custodian.");
    if(!txt(e?.repositoryRef))add("BLOCKER","REPOSITORY_REFERENCE_MISSING",p,"Provide a stable repository reference.");
    if(!txt(e?.classification))add("REVIEW","CLASSIFICATION_MISSING",p,"Record the evidence classification.");
    if(!e?.retentionUntil||dt(e.retentionUntil)===null)add("BLOCKER","RETENTION_DATE_INVALID",p,"A valid retentionUntil date is required.");
    else if(dt(e.retentionUntil)<now&&e?.legalHold!==true)add("BLOCKER","RETENTION_EXPIRED",p,"Retention period has elapsed without a legal hold.");
    if(e?.legalHold===true&&!txt(e?.legalHoldRef))add("BLOCKER","LEGAL_HOLD_REFERENCE_MISSING",p,"Legal hold is asserted without a supporting reference.");
    if(!txt(e?.sha256)||!/^[a-f0-9]{64}$/i.test(txt(e.sha256)))add("REVIEW","SHA256_MISSING_OR_MALFORMED",p,"Record a 64-character SHA-256 digest.");
    const versions=list(e?.versions), numbers=new Set();
    if(!versions.length)add("REVIEW","VERSION_HISTORY_MISSING",p,"No version history is recorded.");
    versions.forEach((v,j)=>{
      const vp=`${p}.versions[${j}]`,n=Number(v?.version);
      if(!Number.isInteger(n)||n<1)add("BLOCKER","VERSION_NUMBER_INVALID",vp,"Version number must be a positive integer.");
      else if(numbers.has(n))add("BLOCKER","VERSION_NUMBER_DUPLICATE",vp,`Duplicate version number: ${n}.`);
      else numbers.add(n);
      if(!txt(v?.recordedAt)||dt(v.recordedAt)===null)add("REVIEW","VERSION_DATE_INVALID",vp,"Record a valid version timestamp.");
      if(!txt(v?.changeRef))add("REVIEW","VERSION_CHANGE_REFERENCE_MISSING",vp,"Link the version to its change record.");
      if(!txt(v?.digest)||!/^[a-f0-9]{64}$/i.test(txt(v.digest)))add("REVIEW","VERSION_DIGEST_INVALID",vp,"Record a valid SHA-256 digest for this version.");
      if(!txt(v?.recordedBy))add("REVIEW","VERSION_ACTOR_MISSING",vp,"Identify who recorded this version.");
    });
    if(versions.length&&e?.currentVersion!==undefined&&!numbers.has(Number(e.currentVersion)))
      add("BLOCKER","CURRENT_VERSION_UNRESOLVED",p,"currentVersion does not exist in the recorded version history.");
    if(e?.disposition==="deleted"&&!txt(e?.disposalApprovalRef))add("BLOCKER","DISPOSAL_APPROVAL_MISSING",p,"Deleted evidence lacks a disposal approval reference.");
  });
  const eventIds=new Set();
  events.forEach((e,i)=>{
    const p=`auditEvents[${i}]`,id=txt(e?.id);
    if(!id)add("BLOCKER","AUDIT_EVENT_ID_MISSING",p,"Audit event requires a stable id.");
    else if(eventIds.has(id))add("BLOCKER","AUDIT_EVENT_ID_DUPLICATE",p,`Duplicate audit event id: ${id}.`);
    else eventIds.add(id);
    if(!txt(e?.evidenceId)||!seen.has(txt(e.evidenceId)))add("BLOCKER","AUDIT_EVENT_EVIDENCE_UNLINKED",p,"Audit event references no evidence item in this input.");
    if(!txt(e?.actor))add("REVIEW","AUDIT_EVENT_ACTOR_MISSING",p,"Identify the actor responsible for the event.");
    if(!txt(e?.action))add("REVIEW","AUDIT_EVENT_ACTION_MISSING",p,"Record the action performed.");
    if(!txt(e?.occurredAt)||dt(e.occurredAt)===null)add("BLOCKER","AUDIT_EVENT_TIMESTAMP_INVALID",p,"Record a valid event timestamp.");
    if(!txt(e?.eventRef))add("REVIEW","AUDIT_EVENT_SOURCE_MISSING",p,"Link to the immutable event record or source log.");
  });
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviews=issues.filter(x=>x.severity==="REVIEW").length;
  return {schemaVersion:1,phase:350,audit:"supplier-continuity-evidence-retention-version-history-integrity-audit-trail-preservation",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviews?"REVIEW":"PASS",summary:{evidenceItems:evidence.length,auditEvents:events.length,blockers,reviewItems:reviews},issues};
}
function selfTest(){
  const clean=evaluate({evidence:[],auditEvents:[]});
  if(clean.status!=="PASS"||clean.mutated!==false)throw new Error("empty-register self-test failed");
  const bad=evaluate({evidence:[{id:"e1",retentionUntil:"2020-01-01"}],auditEvents:[{id:"a1",evidenceId:"missing"}]});
  if(bad.status!=="BLOCKED"||!bad.issues.some(x=>x.code==="RETENTION_EXPIRED"))throw new Error("retention self-test failed");
  return {passed:2};
}
function main(argv){
  if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
  const i=argv.indexOf("--input");if(i<0||!argv[i+1])throw new Error("Usage: node phase350...mjs --input <register.json> [--output <report.json>] [--self-test]");
  const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
  if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
  if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

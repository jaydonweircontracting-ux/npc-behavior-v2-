#!/usr/bin/env node
/**
 * Phase 312 — End-to-end supplier continuity evidence governance reconciliation.
 * Read-only audit of cross-register traceability; no external calls or mutations.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const issue=(a,code,severity,message,id)=>a.push({code,severity,message,...(id?{recordId:id}:{})});
const index=items=>new Map(items.filter(x=>s(x?.id)).map(x=>[s(x.id),x]));
const has=(items,key,value)=>items.some(x=>s(x?.[key])===s(value));

export function evaluate(input={},nowValue=Date.now()){
 const out=[];
 const evidence=arr(input.evidenceRecords), schedules=arr(input.retentionSchedules), holds=arr(input.legalHolds);
 const retrievals=arr(input.retrievalTests), disposals=arr(input.disposals), retExceptions=arr(input.retentionExceptions);
 const grants=arr(input.accessGrants), accessEvents=arr(input.accessEvents), disclosures=arr(input.disclosures), reviews=arr(input.accessReviews);
 const backups=arr(input.backups), restores=arr(input.restoreTests), copies=arr(input.protectedCopies);
 const incidents=arr(input.incidents), alerts=arr(input.securityAlerts), actions=arr(input.responseActions);
 const artifacts=arr(input.forensicArtifacts), transfers=arr(input.custodyTransfers), notifications=arr(input.notifications);
 const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 const groups={evidenceRecords:evidence,retentionSchedules:schedules,legalHolds:holds,retrievalTests:retrievals,disposals,retentionExceptions:retExceptions,
 accessGrants:grants,accessEvents,disclosures,accessReviews:reviews,backups,restoreTests:restores,protectedCopies:copies,incidents,securityAlerts:alerts,
 responseActions:actions,forensicArtifacts:artifacts,custodyTransfers:transfers,notifications};
 const maps=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,index(v)]));
 for(const [name,items] of Object.entries(groups)){
  const seen=new Set();
  for(const x of items){const id=s(x?.id);if(!id)issue(out,"MISSING_ID","ERROR",name+" record has no id");else if(seen.has(id))issue(out,"DUPLICATE_ID","ERROR",name+" contains duplicate id",id);else seen.add(id);}
 }
 const ref=(record,field,mapName,code,label)=>{const id=s(record?.[field]);if(!id||!maps[mapName]?.has(id))issue(out,code,"ERROR",label+" reference is missing or unresolved",s(record?.id)||null);};
 for(const e of evidence){
  if(!s(e?.id))continue;
  ref(e,"retentionScheduleId","retentionSchedules","EVIDENCE_RETENTION_LINK_MISSING","Retention schedule");
  if(!s(e?.classification)||!s(e?.owner))issue(out,"EVIDENCE_GOVERNANCE_FIELDS_MISSING","ERROR","Evidence requires classification and accountable owner",e.id);
  if(!s(e?.backupPolicyId)||!arr(input.backupPolicies).some(p=>s(p?.id)===s(e.backupPolicyId)))
   issue(out,"EVIDENCE_BACKUP_POLICY_UNLINKED","ERROR","Evidence must link to a declared backup policy",e.id);
  if(!backups.some(b=>arr(b?.evidenceRecordIds).map(s).includes(s(e.id))))
   issue(out,"EVIDENCE_BACKUP_COVERAGE_MISSING","ERROR","Evidence is not included in a recorded backup scope",e.id);
 }
 for(const h of holds){
  if(!s(h?.id))continue;
  if(!s(h?.evidenceRecordId)||!maps.evidenceRecords.has(s(h.evidenceRecordId)))
   issue(out,"HOLD_EVIDENCE_UNLINKED","ERROR","Legal hold must identify an evidence record",h.id);
  if(!s(h?.status)||!s(h?.authorityReference)||!s(h?.scope))
   issue(out,"HOLD_GOVERNANCE_INCOMPLETE","ERROR","Legal hold requires status, authority reference and scope",h.id);
  if(["released","closed"].includes(s(h?.status).toLowerCase())&&!s(h?.releaseEvidenceReference))
   issue(out,"HOLD_RELEASE_UNPROVEN","ERROR","Released hold requires release evidence",h.id);
 }
 for(const d of disposals){
  if(!s(d?.id))continue;
  ref(d,"evidenceRecordId","evidenceRecords","DISPOSAL_EVIDENCE_UNLINKED","Evidence");
  if(s(d?.status).toLowerCase()==="completed"){
   if(!s(d?.authorizationReference)||!s(d?.verificationReference))
    issue(out,"DISPOSAL_COMPLETION_UNPROVEN","ERROR","Completed disposal requires authorization and verification references",d.id);
   const held=holds.some(h=>s(h?.evidenceRecordId)===s(d.evidenceRecordId)&&!["released","closed"].includes(s(h?.status).toLowerCase()));
   if(held)issue(out,"DISPOSAL_DURING_ACTIVE_HOLD","ERROR","Evidence disposal is recorded while a linked legal hold remains active",d.id);
  }
 }
 for(const t of retrievals){
  if(!s(t?.id))continue;
  ref(t,"evidenceRecordId","evidenceRecords","RETRIEVAL_EVIDENCE_UNLINKED","Evidence");
  if(!s(t?.outcome)||!s(t?.testedAt)||!s(t?.tester))
   issue(out,"RETRIEVAL_TEST_INCOMPLETE","ERROR","Retrieval test requires outcome, date and tester",t.id);
 }
 for(const g of grants){
  if(!s(g?.id))continue;
  if(!s(g?.evidenceRecordId)||!maps.evidenceRecords.has(s(g.evidenceRecordId)))
   issue(out,"ACCESS_EVIDENCE_UNLINKED","ERROR","Access grant must identify evidence",g.id);
  if(!s(g?.principal)||!s(g?.scope)||!s(g?.approvedBy)||!s(g?.status))
   issue(out,"ACCESS_GRANT_INCOMPLETE","ERROR","Access grant requires principal, scope, approver and status",g.id);
  if(g?.expiresAt&&Date.parse(g.expiresAt)<now&&!["revoked","expired"].includes(s(g?.status).toLowerCase()))
   issue(out,"ACCESS_GRANT_EXPIRED_ACTIVE","ERROR","Expired access grant is not marked expired or revoked",g.id);
 }
 for(const ev of accessEvents){
  if(!s(ev?.id))continue;
  ref(ev,"grantId","accessGrants","ACCESS_EVENT_GRANT_UNLINKED","Access grant");
  if(!s(ev?.actor)||!s(ev?.action)||!s(ev?.occurredAt))
   issue(out,"ACCESS_EVENT_TRACE_INCOMPLETE","ERROR","Access event requires actor, action and timestamp",ev.id);
 }
 for(const d of disclosures){
  if(!s(d?.id))continue;
  if(!s(d?.evidenceRecordId)||!maps.evidenceRecords.has(s(d.evidenceRecordId)))
   issue(out,"DISCLOSURE_EVIDENCE_UNLINKED","ERROR","Disclosure must identify evidence",d.id);
  if(!s(d?.approvalReference)||!s(d?.recipient)||!s(d?.purpose))
   issue(out,"DISCLOSURE_APPROVAL_INCOMPLETE","ERROR","Disclosure requires approval, recipient and purpose",d.id);
 }
 for(const b of backups){
  if(!s(b?.id))continue;
  if(!s(b?.policyId)||!arr(input.backupPolicies).some(p=>s(p?.id)===s(b.policyId)))
   issue(out,"BACKUP_POLICY_UNLINKED","ERROR","Backup execution references unknown policy",b.id);
  if(s(b?.status).toLowerCase()!=="success")issue(out,"BACKUP_EXECUTION_UNSUCCESSFUL","ERROR","Backup execution is not marked successful",b.id);
 }
 for(const r of restores){
  if(!s(r?.id))continue;
  ref(r,"backupId","backups","RESTORE_BACKUP_UNLINKED","Backup");
  if(s(r?.outcome).toLowerCase()!=="pass"||r?.integrityVerified!==true||r?.metadataPreserved!==true||r?.auditTrailPreserved!==true)
   issue(out,"RESTORE_ASSURANCE_INCOMPLETE","ERROR","Restore must pass and verify integrity, metadata and audit-trail preservation",r.id);
 }
 for(const c of copies){
  if(!s(c?.id))continue;
  ref(c,"backupId","backups","PROTECTED_COPY_BACKUP_UNLINKED","Backup");
  if(c?.separateFromPrimary!==true||s(c?.status).toLowerCase()!=="available")
   issue(out,"PROTECTED_COPY_ASSURANCE_GAP","ERROR","Protected copy must be available and separated from primary",c.id);
 }
 for(const a of alerts){if(!s(a?.id))continue;ref(a,"incidentId","incidents","ALERT_INCIDENT_UNLINKED","Incident");}
 for(const a of actions){if(!s(a?.id))continue;ref(a,"incidentId","incidents","ACTION_INCIDENT_UNLINKED","Incident");}
 for(const f of artifacts){
  if(!s(f?.id))continue;
  ref(f,"incidentId","incidents","ARTIFACT_INCIDENT_UNLINKED","Incident");
  if(!s(f?.evidenceId)||!s(f?.integrityDigest)||f?.integrityVerified!==true)
   issue(out,"FORENSIC_EVIDENCE_INTEGRITY_GAP","ERROR","Forensic artifact requires evidence identity, digest and verified integrity",f.id);
 }
 for(const t of transfers){if(!s(t?.id))continue;ref(t,"artifactId","forensicArtifacts","CUSTODY_ARTIFACT_UNLINKED","Forensic artifact");}
 for(const n of notifications){if(!s(n?.id))continue;ref(n,"incidentId","incidents","NOTIFICATION_INCIDENT_UNLINKED","Incident");}
 for(const i of incidents){
  if(!s(i?.id))continue;
  const linked=artifacts.filter(f=>s(f?.incidentId)===s(i.id));
  if(["closed","resolved"].includes(s(i?.status).toLowerCase())&&linked.length&&!linked.every(f=>transfers.some(t=>s(t?.artifactId)===s(f.id))))
   issue(out,"INCIDENT_FORENSIC_CUSTODY_GAP","WARNING","Resolved incident has forensic artifacts without a recorded custody transfer",i.id);
 }
 for(const x of retExceptions){
  if(!s(x?.id))continue;
  if(!s(x?.owner)||!s(x?.remediation)||!x?.dueAt)
   issue(out,"RETENTION_EXCEPTION_INCOMPLETE","ERROR","Retention exception requires owner, remediation and due date",x.id);
  else if(Date.parse(x.dueAt)<now&&!["closed","resolved"].includes(s(x?.status).toLowerCase()))
   issue(out,"RETENTION_EXCEPTION_OVERDUE","ERROR","Open retention exception is overdue",x.id);
 }
 const errors=out.filter(x=>x.severity==="ERROR").length,warnings=out.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":warnings?"REVIEW":"PASS",issues:out,
 summary:{registerCounts:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])),errors,warnings}};
}
function selfTest(){
 const good=evaluate({
 retentionSchedules:[{id:"rs"}],backupPolicies:[{id:"bp"}],
 evidenceRecords:[{id:"e",retentionScheduleId:"rs",classification:"restricted",owner:"records",backupPolicyId:"bp"}],
 backups:[{id:"b",policyId:"bp",status:"success",evidenceRecordIds:["e"]}],
 protectedCopies:[{id:"c",backupId:"b",separateFromPrimary:true,status:"available"}],
 restoreTests:[{id:"rt",backupId:"b",outcome:"pass",integrityVerified:true,metadataPreserved:true,auditTrailPreserved:true}],
 legalHolds:[],disposals:[],retrievalTests:[],retentionExceptions:[],accessGrants:[],accessEvents:[],disclosures:[],accessReviews:[],
 incidents:[],securityAlerts:[],responseActions:[],forensicArtifacts:[],custodyTransfers:[],notifications:[]
 },Date.parse("2026-12-01T00:00:00Z"));
 if(good.status!=="PASS")throw new Error("Expected reconciled fixture to PASS");
 const bad=evaluate({evidenceRecords:[{id:"e"}],disposals:[{id:"d",evidenceRecordId:"e",status:"completed"}]},Date.parse("2026-12-01T00:00:00Z"));
 if(bad.status!=="BLOCKED"||!bad.issues.length)throw new Error("Expected broken links to BLOCK");
 return {status:"PASS",assertions:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const input=get("--input"),output=get("--output");
 if(!input)throw new Error("Usage: node phase312-...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(input,"utf8"))),json=JSON.stringify(report,null,2)+"\n";
 if(output)fs.writeFileSync(output,json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main(process.argv.slice(2));

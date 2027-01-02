#!/usr/bin/env node
/**
 * Phase 311 — Supplier continuity evidence incident response and chain-of-custody audit.
 * Deterministic, local, read-only register validation.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const ts=v=>s(v)?Date.parse(v):NaN;
const issue=(out,code,severity,message,id)=>out.push({code,severity,message,...(id?{recordId:id}:{})});

export function evaluate(input={},nowValue=Date.now()){
  const out=[];
  const alerts=arr(input.securityAlerts), incidents=arr(input.incidents), actions=arr(input.responseActions);
  const artifacts=arr(input.forensicArtifacts), transfers=arr(input.custodyTransfers), notifications=arr(input.notifications);
  const map=items=>new Map(items.filter(x=>s(x?.id)).map(x=>[s(x.id),x]));
  const alertMap=map(alerts), incidentMap=map(incidents), artifactMap=map(artifacts);
  const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
  for(const [label,items] of [["alert",alerts],["incident",incidents],["action",actions],["artifact",artifacts],["custody transfer",transfers],["notification",notifications]]){
    const seen=new Set();
    for(const x of items){const id=s(x?.id);if(!id)issue(out,"MISSING_ID","ERROR",label+" record has no id");else if(seen.has(id))issue(out,"DUPLICATE_ID","ERROR",label+" id is duplicated",id);else seen.add(id);}
  }
  for(const a of alerts){
    if(!s(a?.id))continue;
    if(!s(a?.source)||!ts(a?.detectedAt))issue(out,"ALERT_PROVENANCE_MISSING","ERROR","Alert requires source and valid detection timestamp",a.id);
    if(!s(a?.incidentId)||!incidentMap.has(s(a.incidentId)))issue(out,"ALERT_INCIDENT_UNLINKED","ERROR","Alert must link to a registered incident",a.id);
    if(!s(a?.severity)||!s(a?.status))issue(out,"ALERT_CLASSIFICATION_MISSING","ERROR","Alert severity and status are required",a.id);
  }
  for(const i of incidents){
    if(!s(i?.id))continue;
    if(!s(i?.owner)||!s(i?.severity)||!s(i?.status)||!ts(i?.openedAt))issue(out,"INCIDENT_RECORD_INCOMPLETE","ERROR","Incident requires owner, severity, status and opened timestamp",i.id);
    if(!s(i?.scope)||!s(i?.impactAssessmentReference))issue(out,"INCIDENT_SCOPE_UNASSESSED","ERROR","Incident scope and impact assessment reference are required",i.id);
    if(["closed","resolved"].includes(s(i?.status).toLowerCase())&&(!ts(i?.closedAt)||!s(i?.closureEvidenceReference)))
      issue(out,"INCIDENT_CLOSURE_UNPROVEN","ERROR","Resolved incident requires closure timestamp and evidence",i.id);
  }
  for(const a of actions){
    if(!s(a?.id))continue;
    if(!s(a?.incidentId)||!incidentMap.has(s(a.incidentId)))issue(out,"ACTION_INCIDENT_UNLINKED","ERROR","Response action references unknown incident",a.id);
    if(!s(a?.owner)||!s(a?.action)||!ts(a?.performedAt))issue(out,"ACTION_TRACE_INCOMPLETE","ERROR","Response action requires owner, description and timestamp",a.id);
    if(s(a?.status).toLowerCase()==="complete"&&!s(a?.evidenceReference))issue(out,"ACTION_COMPLETION_UNPROVEN","ERROR","Completed response action requires evidence reference",a.id);
    if(a?.dueAt&&ts(a.dueAt)<now&&!["complete","cancelled"].includes(s(a?.status).toLowerCase()))
      issue(out,"ACTION_OVERDUE","ERROR","Open response action is overdue",a.id);
  }
  for(const f of artifacts){
    if(!s(f?.id))continue;
    if(!s(f?.incidentId)||!incidentMap.has(s(f.incidentId)))issue(out,"ARTIFACT_INCIDENT_UNLINKED","ERROR","Forensic artifact references unknown incident",f.id);
    if(!s(f?.evidenceId)||!s(f?.source)||!s(f?.collector)||!ts(f?.acquiredAt))
      issue(out,"ARTIFACT_ACQUISITION_GAP","ERROR","Artifact requires evidence identifier, source, collector and acquisition time",f.id);
    if(!s(f?.integrityAlgorithm)||!s(f?.integrityDigest)||!ts(f?.verifiedAt)||f?.integrityVerified!==true)
      issue(out,"ARTIFACT_INTEGRITY_UNPROVEN","ERROR","Artifact requires recorded digest and successful integrity verification",f.id);
    if(!s(f?.preservationLocation)||f?.writeProtected!==true)
      issue(out,"ARTIFACT_PRESERVATION_GAP","ERROR","Artifact requires preservation location and write-protection assertion",f.id);
  }
  for(const t of transfers){
    if(!s(t?.id))continue;
    if(!artifactMap.has(s(t?.artifactId)))issue(out,"CUSTODY_ARTIFACT_UNLINKED","ERROR","Custody transfer references unknown artifact",t.id);
    if(!s(t?.fromCustodian)||!s(t?.toCustodian)||!ts(t?.transferredAt)||!s(t?.purpose)||!s(t?.authorizationReference))
      issue(out,"CUSTODY_TRANSFER_INCOMPLETE","ERROR","Transfer requires both custodians, timestamp, purpose and authorization reference",t.id);
    if(!s(t?.integrityCheckReference))issue(out,"CUSTODY_INTEGRITY_CHECK_MISSING","ERROR","Transfer requires an integrity check reference",t.id);
  }
  for(const n of notifications){
    if(!s(n?.id))continue;
    if(!incidentMap.has(s(n?.incidentId)))issue(out,"NOTICE_INCIDENT_UNLINKED","ERROR","Notification references unknown incident",n.id);
    if(!s(n?.recipientRole)||!s(n?.basis)||!ts(n?.sentAt)||!s(n?.deliveryEvidenceReference))
      issue(out,"NOTICE_EVIDENCE_INCOMPLETE","ERROR","Notification requires recipient role, basis, sent timestamp and delivery evidence",n.id);
  }
  for(const i of incidents){
    if(!s(i?.id))continue;
    const relatedAlerts=alerts.filter(a=>s(a?.incidentId)===s(i.id));
    const relatedActions=actions.filter(a=>s(a?.incidentId)===s(i.id));
    if(!relatedAlerts.length)issue(out,"INCIDENT_NO_ALERT_LINK","WARNING","No linked detection alert is recorded",i.id);
    if(!relatedActions.length)issue(out,"INCIDENT_NO_RESPONSE_ACTION","ERROR","No response action is recorded",i.id);
  }
  const errors=out.filter(x=>x.severity==="ERROR").length,warnings=out.filter(x=>x.severity==="WARNING").length;
  return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":warnings?"REVIEW":"PASS",issues:out,
    summary:{securityAlerts:alerts.length,incidents:incidents.length,responseActions:actions.length,forensicArtifacts:artifacts.length,custodyTransfers:transfers.length,notifications:notifications.length,errors,warnings}};
}
function selfTest(){
 const good=evaluate({securityAlerts:[{id:"a",source:"monitor",detectedAt:"2026-12-01T00:00:00Z",incidentId:"i",severity:"high",status:"triaged"}],
 incidents:[{id:"i",owner:"lead",severity:"high",status:"investigating",openedAt:"2026-12-01T00:00:00Z",scope:"supplier archive",impactAssessmentReference:"impact-1"}],
 responseActions:[{id:"x",incidentId:"i",owner:"lead",action:"isolate affected account",performedAt:"2026-12-01T00:10:00Z",status:"complete",evidenceReference:"action-1"}],
 forensicArtifacts:[{id:"f",incidentId:"i",evidenceId:"ev1",source:"vault",collector:"analyst",acquiredAt:"2026-12-01T00:20:00Z",integrityAlgorithm:"SHA-256",integrityDigest:"abc",verifiedAt:"2026-12-01T00:21:00Z",integrityVerified:true,preservationLocation:"evidence-vault",writeProtected:true}],
 custodyTransfers:[{id:"t",artifactId:"f",fromCustodian:"analyst",toCustodian:"examiner",transferredAt:"2026-12-01T01:00:00Z",purpose:"forensic review",authorizationReference:"auth-1",integrityCheckReference:"hash-2"}],
 notifications:[{id:"n",incidentId:"i",recipientRole:"security owner",basis:"response protocol",sentAt:"2026-12-01T00:30:00Z",deliveryEvidenceReference:"delivery-1"}]},Date.parse("2026-12-02T00:00:00Z"));
 if(good.status!=="PASS")throw new Error("Expected valid fixture to PASS");
 const bad=evaluate({incidents:[{id:"i"}]},Date.parse("2026-12-02T00:00:00Z"));
 if(bad.status!=="BLOCKED"||!bad.issues.length)throw new Error("Expected incomplete fixture to BLOCK");
 return {status:"PASS",assertions:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const inputPath=get("--input"),outputPath=get("--output");
 if(!inputPath)throw new Error("Usage: node phase311-...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(inputPath,"utf8"))),json=JSON.stringify(report,null,2)+"\n";
 if(outputPath)fs.writeFileSync(outputPath,json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main(process.argv.slice(2));

#!/usr/bin/env node
/**
 * Phase 301 — supplier continuity exception remediation and compensating-control effectiveness.
 * Read-only local evidence audit; no external access or register mutation.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const valid=v=>Number.isFinite(Date.parse(v));
export function evaluate(input){
 const issues=[];const add=(code,severity,path,message)=>issues.push({code,severity,path,message});
 const exceptions=arr(input?.exceptions),actions=arr(input?.remediationActions),controls=arr(input?.controlTests);
 const exIds=new Set(exceptions.map(x=>s(x?.id)).filter(Boolean));
 if(!exceptions.length)add("EXCEPTION_REGISTER_EMPTY","REVIEW","exceptions","No exception records supplied.");
 if(!actions.length)add("REMEDIATION_REGISTER_EMPTY","REVIEW","remediationActions","No remediation action records supplied.");
 if(!controls.length)add("CONTROL_TEST_REGISTER_EMPTY","REVIEW","controlTests","No compensating-control test evidence supplied.");
 const actionIds=new Set();
 for(const [i,a] of actions.entries()){
  const p=`remediationActions[${i}]`,id=s(a?.id);
  if(!id)add("ACTION_ID_MISSING","BLOCKED",`${p}.id`,"Remediation action requires a stable identifier.");
  else if(actionIds.has(id))add("ACTION_ID_DUPLICATE","BLOCKED",`${p}.id`,"Remediation action identifiers must be unique.");
  actionIds.add(id);
  if(!exIds.has(s(a?.exceptionId)))add("ACTION_EXCEPTION_UNRESOLVED","BLOCKED",`${p}.exceptionId`,"Action must link to a known continuity exception.");
  for(const key of ["finding","rootCause","owner","dueAt","plan","status"])
   if(!s(a?.[key]))add("ACTION_FIELD_MISSING","REVIEW",`${p}.${key}`,`Record remediation ${key}.`);
  if(s(a?.dueAt)&&!valid(a.dueAt))add("ACTION_DUE_DATE_INVALID","BLOCKED",`${p}.dueAt`,"Due date must be valid.");
  if(a?.status==="overdue"&&!s(a.escalationReference))add("OVERDUE_ACTION_UNESCALATED","REVIEW",`${p}.escalationReference`,"Overdue remediation requires an escalation record.");
  if(a?.status==="closed"){
   if(!valid(a.closedAt)||!s(a.closureEvidence))add("ACTION_CLOSURE_INCOMPLETE","REVIEW",p,"Closed action requires a valid closure date and evidence reference.");
   if(a.effectiveness!=="effective"&&a.effectiveness!=="pending"&&a.effectiveness!=="ineffective")
    add("ACTION_EFFECTIVENESS_UNCLEAR","REVIEW",`${p}.effectiveness`,"Record whether closure effectiveness is pending, effective, or ineffective.");
  }
 }
 const controlIds=new Set();
 for(const [i,c] of controls.entries()){
  const p=`controlTests[${i}]`,id=s(c?.id);
  if(!id)add("CONTROL_TEST_ID_MISSING","BLOCKED",`${p}.id`,"Control test requires a stable identifier.");
  else if(controlIds.has(id))add("CONTROL_TEST_ID_DUPLICATE","BLOCKED",`${p}.id`,"Control test identifiers must be unique.");
  controlIds.add(id);
  if(!exIds.has(s(c?.exceptionId)))add("CONTROL_TEST_EXCEPTION_UNRESOLVED","BLOCKED",`${p}.exceptionId`,"Control test must link to a known exception.");
  for(const key of ["controlReference","testMethod","testedAt","testedBy","result"])
   if(!s(c?.[key]))add("CONTROL_TEST_RECORD_INCOMPLETE","REVIEW",`${p}.${key}`,`Record control-test ${key}.`);
  if(s(c?.testedAt)&&!valid(c.testedAt))add("CONTROL_TEST_DATE_INVALID","BLOCKED",`${p}.testedAt`,"Control test timestamp must be valid.");
  if(c?.result==="ineffective"&&!s(c.followUpActionId))add("INEFFECTIVE_CONTROL_WITHOUT_FOLLOWUP","REVIEW",`${p}.followUpActionId`,"Ineffective compensating control needs a linked follow-up action.");
  if(!arr(c?.evidence).some(e=>s(e?.uri)||s(e?.reference)))add("CONTROL_TEST_EVIDENCE_MISSING","REVIEW",`${p}.evidence`,"Attach traceable test output or evidence references.");
 }
 for(const [i,e] of exceptions.entries()){
  const p=`exceptions[${i}]`;
  const linked=actions.filter(a=>s(a?.exceptionId)===s(e?.id));
  if(e?.status==="remediating"&&!linked.length)add("ACTIVE_EXCEPTION_WITHOUT_ACTION","REVIEW",p,"Remediating exception has no linked corrective action.");
  if(e?.status==="resolved"){
   if(!valid(e.resolvedAt))add("RESOLUTION_DATE_MISSING","BLOCKED",`${p}.resolvedAt`,"Resolved exception requires a valid resolution date.");
   if(!s(e.resolutionEvidence))add("RESOLUTION_EVIDENCE_MISSING","REVIEW",`${p}.resolutionEvidence`,"Resolved exception needs evidence that the underlying gap was addressed.");
   if(!controls.some(c=>s(c?.exceptionId)===s(e?.id)&&c?.result==="effective"))add("RESOLUTION_WITHOUT_EFFECTIVE_CONTROL_TEST","REVIEW",p,"No effective compensating-control test is linked; confirm remediation closure and residual-risk disposition.");
  }
 }
 const blocked=issues.some(x=>x.severity==="BLOCKED"),review=issues.some(x=>x.severity==="REVIEW");
 return {schemaVersion:1,phase:301,readOnly:true,mutated:false,status:blocked?"BLOCKED":review?"REVIEW":"PASS",
  summary:{exceptions:exceptions.length,remediationActions:actions.length,controlTests:controls.length,issueCount:issues.length,
   blockedCount:issues.filter(x=>x.severity==="BLOCKED").length,reviewCount:issues.filter(x=>x.severity==="REVIEW").length},issues};
}
function selfTest(){
 const r=evaluate({exceptions:[{id:"e1",status:"resolved",resolvedAt:"2026-01-03T00:00:00Z",resolutionEvidence:"resolve-1"}],
 remediationActions:[{id:"a1",exceptionId:"e1",finding:"gap",rootCause:"cause",owner:"owner",dueAt:"2026-01-02T00:00:00Z",plan:"remediate",status:"closed",closedAt:"2026-01-03T00:00:00Z",closureEvidence:"close-1",effectiveness:"effective"}],
 controlTests:[{id:"t1",exceptionId:"e1",controlReference:"cc-1",testMethod:"restore test",testedAt:"2026-01-02T00:00:00Z",testedBy:"reviewer",result:"effective",evidence:[{reference:"test-1"}]}]});
 if(r.status!=="PASS"||r.issues.length)throw new Error("Phase 301 self-test failed");
 return {status:"PASS",checks:1};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const ip=get("--input"),op=get("--output");
 if(!ip)throw new Error("Usage: node phase301-...mjs --input <register.json> [--output <report.json>] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(ip,"utf8"))),out=JSON.stringify(r,null,2)+"\n";
 if(op)fs.writeFileSync(op,out);else process.stdout.write(out);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

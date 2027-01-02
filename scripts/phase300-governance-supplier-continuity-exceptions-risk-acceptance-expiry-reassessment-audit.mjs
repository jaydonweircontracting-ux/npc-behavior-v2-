#!/usr/bin/env node
/**
 * Phase 300 — supplier continuity exceptions, risk acceptance, expiry and reassessment.
 * Read-only local register audit; no network access or source mutation.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const time=v=>Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input, options={}) {
 const now=Number.isFinite(options.now)?options.now:Date.now();
 const issues=[];const add=(code,severity,path,message)=>issues.push({code,severity,path,message});
 const suppliers=arr(input?.suppliers),exceptions=arr(input?.exceptions);
 const supplierIds=new Set(suppliers.map(x=>s(x?.id)).filter(Boolean));
 if(!suppliers.length)add("SUPPLIER_REGISTER_EMPTY","REVIEW","suppliers","No supplier inventory supplied.");
 if(!exceptions.length)add("EXCEPTION_REGISTER_EMPTY","REVIEW","exceptions","No continuity exception records supplied.");
 const seen=new Set();
 for(const [i,e] of exceptions.entries()){
  const p=`exceptions[${i}]`,id=s(e?.id);
  if(!id)add("EXCEPTION_ID_MISSING","BLOCKED",`${p}.id`,"Exception requires a stable identifier.");
  else if(seen.has(id))add("EXCEPTION_ID_DUPLICATE","BLOCKED",`${p}.id`,"Exception identifiers must be unique.");
  seen.add(id);
  if(!supplierIds.has(s(e?.supplierId)))add("EXCEPTION_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Exception must link to a registered supplier.");
  for(const key of ["controlOrObjective","description","businessImpact","residualRisk","owner","openedAt"]){
   if(!s(e?.[key]))add("EXCEPTION_RECORD_INCOMPLETE","REVIEW",`${p}.${key}`,`Record exception ${key}.`);
  }
  if(s(e?.openedAt)&&time(e.openedAt)===null)add("EXCEPTION_OPEN_DATE_INVALID","BLOCKED",`${p}.openedAt`,"Opening date must be valid.");
  const approval=e?.riskAcceptance??{};
  if(!s(approval.approver)||!s(approval.authority)||!time(approval.approvedAt))
   add("RISK_ACCEPTANCE_APPROVAL_INCOMPLETE","BLOCKED",`${p}.riskAcceptance`,"Risk acceptance needs named approver, approval authority, and valid approval timestamp.");
  if(approval.approvedAt&&time(approval.approvedAt)!==null&&e.openedAt&&time(e.openedAt)!==null&&time(approval.approvedAt)<time(e.openedAt))
   add("RISK_ACCEPTANCE_PRECEDES_EXCEPTION","REVIEW",`${p}.riskAcceptance.approvedAt`,"Acceptance predates the recorded exception; confirm chronology.");
  if(!s(approval.rationale))add("RISK_ACCEPTANCE_RATIONALE_MISSING","REVIEW",`${p}.riskAcceptance.rationale`,"Record acceptance rationale and decision basis.");
  if(!s(approval.scope))add("RISK_ACCEPTANCE_SCOPE_MISSING","REVIEW",`${p}.riskAcceptance.scope`,"Define the accepted risk, affected services, and boundaries.");
  const expiry=time(e.expiresAt);
  if(expiry===null)add("EXCEPTION_EXPIRY_MISSING","BLOCKED",`${p}.expiresAt`,"Every exception requires a valid expiry date.");
  else if(expiry<=now)add("EXCEPTION_EXPIRED","BLOCKED",`${p}.expiresAt`,"Exception expiry has passed; renew, remediate, or revoke the acceptance.");
  else if(expiry-now<=30*86400000)add("EXCEPTION_EXPIRY_NEAR","REVIEW",`${p}.expiresAt`,"Exception expires within 30 days; reassess before expiry.");
  if(!s(e.reassessmentAt)||time(e.reassessmentAt)===null)add("REASSESSMENT_DATE_MISSING","REVIEW",`${p}.reassessmentAt`,"Record the next scheduled reassessment date.");
  else if(time(e.reassessmentAt)<=now)add("REASSESSMENT_OVERDUE","REVIEW",`${p}.reassessmentAt`,"Scheduled reassessment date has passed.");
  if(!arr(e.reassessmentTriggers).length)add("REASSESSMENT_TRIGGERS_MISSING","REVIEW",`${p}.reassessmentTriggers`,"Define material change, incident, test failure, risk change, and other reassessment triggers.");
  if(!arr(e.compensatingControls).length)add("COMPENSATING_CONTROLS_MISSING","REVIEW",`${p}.compensatingControls`,"Record compensating controls or explicit rationale why none are available.");
  for(const [j,c] of arr(e.compensatingControls).entries()){
   const q=`${p}.compensatingControls[${j}]`;
   for(const key of ["control","owner","evidenceReference"])if(!s(c?.[key]))add("COMPENSATING_CONTROL_DETAIL_MISSING","REVIEW",`${q}.${key}`,`Record compensating-control ${key}.`);
  }
  if(e.status==="closed"&&(!time(e.closedAt)||!s(e.closureEvidence)))add("CLOSED_EXCEPTION_EVIDENCE_INCOMPLETE","REVIEW",p,"Closed exception needs valid closure date and evidence reference.");
  if(e.status==="revoked"&&!s(e.revocationReason))add("REVOCATION_REASON_MISSING","REVIEW",`${p}.revocationReason`,"Record why the risk acceptance was revoked.");
 }
 const blocked=issues.some(x=>x.severity==="BLOCKED"),review=issues.some(x=>x.severity==="REVIEW");
 return {schemaVersion:1,phase:300,readOnly:true,mutated:false,status:blocked?"BLOCKED":review?"REVIEW":"PASS",
  summary:{suppliers:suppliers.length,exceptions:exceptions.length,issueCount:issues.length,blockedCount:issues.filter(x=>x.severity==="BLOCKED").length,reviewCount:issues.filter(x=>x.severity==="REVIEW").length},issues};
}
function selfTest(){
 const now=Date.parse("2026-01-01T00:00:00Z");
 const r=evaluate({suppliers:[{id:"s1"}],exceptions:[{id:"x1",supplierId:"s1",controlOrObjective:"recovery objective",description:"temporary gap",businessImpact:"limited",residualRisk:"medium",owner:"risk owner",openedAt:"2025-12-01T00:00:00Z",expiresAt:"2026-06-01T00:00:00Z",reassessmentAt:"2026-03-01T00:00:00Z",reassessmentTriggers:["material change"],compensatingControls:[{control:"manual failover",owner:"ops",evidenceReference:"control-1"}],riskAcceptance:{approver:"CRO",authority:"delegated authority",approvedAt:"2025-12-02T00:00:00Z",rationale:"temporary acceptance",scope:"service A"}}]},{now});
 if(r.status!=="PASS"||r.issues.length)throw new Error("Phase 300 self-test failed");
 return {status:"PASS",checks:1};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const ip=get("--input"),op=get("--output");
 if(!ip)throw new Error("Usage: node phase300-...mjs --input <register.json> [--output <report.json>] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(ip,"utf8"))),out=JSON.stringify(r,null,2)+"\n";
 if(op)fs.writeFileSync(op,out);else process.stdout.write(out);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

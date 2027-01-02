#!/usr/bin/env node
/**
 * Phase 303 — supplier continuity monitoring alert, escalation and evidence-quality audit.
 * Read-only local register audit; no external access or source mutation.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const ts=v=>Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,options={}){
 const now=Number.isFinite(options.now)?options.now:Date.now();
 const issues=[];const add=(code,severity,path,message)=>issues.push({code,severity,path,message});
 const suppliers=arr(input?.suppliers),alerts=arr(input?.alerts),evidence=arr(input?.evidenceReviews);
 const supplierIds=new Set(suppliers.map(x=>s(x?.id)).filter(Boolean));
 if(!suppliers.length)add("SUPPLIER_REGISTER_EMPTY","REVIEW","suppliers","No supplier inventory supplied.");
 if(!alerts.length)add("ALERT_REGISTER_EMPTY","REVIEW","alerts","No monitoring alert records supplied.");
 if(!evidence.length)add("EVIDENCE_REVIEW_REGISTER_EMPTY","REVIEW","evidenceReviews","No evidence-quality review records supplied.");
 const alertIds=new Set();
 for(const [i,a] of alerts.entries()){
  const p=`alerts[${i}]`,id=s(a?.id);
  if(!id)add("ALERT_ID_MISSING","BLOCKED",`${p}.id`,"Alert requires a stable identifier.");
  else if(alertIds.has(id))add("ALERT_ID_DUPLICATE","BLOCKED",`${p}.id`,"Alert identifiers must be unique.");
  alertIds.add(id);
  if(!supplierIds.has(s(a?.supplierId)))add("ALERT_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Alert must link to a registered supplier.");
  for(const key of ["signal","severity","detectedAt","detectedBy","impact","owner","status"])
   if(!s(a?.[key]))add("ALERT_RECORD_INCOMPLETE","REVIEW",`${p}.${key}`,`Record alert ${key}.`);
  if(s(a?.detectedAt)&&ts(a.detectedAt)===null)add("ALERT_DETECTION_TIMESTAMP_INVALID","BLOCKED",`${p}.detectedAt`,"Detection timestamp must be valid.");
  if(a?.status==="closed"&&(!ts(a.closedAt)||!s(a.closureRationale)))add("ALERT_CLOSURE_INCOMPLETE","REVIEW",p,"Closed alert requires valid closure timestamp and rationale.");
  if(a?.severity==="critical"||a?.severity==="high"){
   if(!s(a.escalatedAt)||!s(a.escalatedTo))add("HIGH_SEVERITY_ESCALATION_MISSING","REVIEW",p,"High/critical alert needs escalation timestamp and recipient, or a documented exception.");
   if(s(a.escalatedAt)&&ts(a.escalatedAt)===null)add("ESCALATION_TIMESTAMP_INVALID","BLOCKED",`${p}.escalatedAt`,"Escalation timestamp must be valid.");
   if(ts(a.detectedAt)!==null&&ts(a.escalatedAt)!==null&&ts(a.escalatedAt)<ts(a.detectedAt))
    add("ESCALATION_PRECEDES_DETECTION","BLOCKED",`${p}.escalatedAt`,"Escalation timestamp precedes detection.");
  }
  if(a?.status==="open"&&ts(a?.nextUpdateDueAt)!==null&&ts(a.nextUpdateDueAt)<now)
   add("ALERT_UPDATE_OVERDUE","REVIEW",`${p}.nextUpdateDueAt`,"Open alert has an overdue next-update commitment.");
  if(!arr(a?.evidence).some(v=>s(v?.uri)||s(v?.reference)))add("ALERT_EVIDENCE_MISSING","REVIEW",`${p}.evidence`,"Attach traceable monitoring signal and triage evidence.");
 }
 const reviewIds=new Set();
 for(const [i,r] of evidence.entries()){
  const p=`evidenceReviews[${i}]`,id=s(r?.id);
  if(!id)add("EVIDENCE_REVIEW_ID_MISSING","BLOCKED",`${p}.id`,"Evidence review requires a stable identifier.");
  else if(reviewIds.has(id))add("EVIDENCE_REVIEW_ID_DUPLICATE","BLOCKED",`${p}.id`,"Evidence review identifiers must be unique.");
  reviewIds.add(id);
  if(!supplierIds.has(s(r?.supplierId)))add("EVIDENCE_REVIEW_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Evidence review must link to a registered supplier.");
  for(const key of ["evidenceReference","source","collectedAt","reviewedAt","reviewer","authenticity","completeness","currency","decision"])
   if(!s(r?.[key]))add("EVIDENCE_QUALITY_FIELD_MISSING","REVIEW",`${p}.${key}`,`Record evidence quality field ${key}.`);
  for(const key of ["collectedAt","reviewedAt"])if(s(r?.[key])&&ts(r[key])===null)add("EVIDENCE_TIMESTAMP_INVALID","BLOCKED",`${p}.${key}`,`Evidence ${key} must be valid.`);
  if(ts(r?.collectedAt)!==null&&ts(r?.reviewedAt)!==null&&ts(r.reviewedAt)<ts(r.collectedAt))
   add("EVIDENCE_REVIEW_PRECEDES_COLLECTION","BLOCKED",p,"Review timestamp precedes collection timestamp.");
  if(r?.decision==="rejected"&&!s(r?.remediationReference))add("REJECTED_EVIDENCE_WITHOUT_FOLLOWUP","REVIEW",`${p}.remediationReference`,"Rejected evidence needs a replacement request or remediation reference.");
 }
 const blocked=issues.some(x=>x.severity==="BLOCKED"),review=issues.some(x=>x.severity==="REVIEW");
 return {schemaVersion:1,phase:303,readOnly:true,mutated:false,status:blocked?"BLOCKED":review?"REVIEW":"PASS",
  summary:{suppliers:suppliers.length,alerts:alerts.length,evidenceReviews:evidence.length,issueCount:issues.length,
   blockedCount:issues.filter(x=>x.severity==="BLOCKED").length,reviewCount:issues.filter(x=>x.severity==="REVIEW").length},issues};
}
function selfTest(){
 const now=Date.parse("2026-01-10T00:00:00Z");
 const r=evaluate({suppliers:[{id:"s1"}],alerts:[{id:"a1",supplierId:"s1",signal:"failed recovery monitor",severity:"high",detectedAt:"2026-01-01T00:00:00Z",detectedBy:"monitor",impact:"service degradation",owner:"on-call",status:"closed",escalatedAt:"2026-01-01T00:10:00Z",escalatedTo:"incident lead",closedAt:"2026-01-02T00:00:00Z",closureRationale:"restored",evidence:[{reference:"alert-1"}]}],
 evidenceReviews:[{id:"v1",supplierId:"s1",evidenceReference:"report-1",source:"supplier portal",collectedAt:"2026-01-01T00:00:00Z",reviewedAt:"2026-01-02T00:00:00Z",reviewer:"assurance",authenticity:"verified",completeness:"complete",currency:"current",decision:"accepted"}]},{now});
 if(r.status!=="PASS"||r.issues.length)throw new Error("Phase 303 self-test failed");
 return {status:"PASS",checks:1};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const ip=get("--input"),op=get("--output");
 if(!ip)throw new Error("Usage: node phase303-...mjs --input <register.json> [--output <report.json>] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(ip,"utf8"))),out=JSON.stringify(r,null,2)+"\n";
 if(op)fs.writeFileSync(op,out);else process.stdout.write(out);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

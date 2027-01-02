#!/usr/bin/env node
/**
 * Phase 302 — supplier continuity monitoring, material change and reassessment triggers.
 * Read-only local register audit; no network access or source mutation.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const ts=v=>Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,options={}) {
 const now=Number.isFinite(options.now)?options.now:Date.now();
 const issues=[];const add=(code,severity,path,message)=>issues.push({code,severity,path,message});
 const suppliers=arr(input?.suppliers),events=arr(input?.materialChanges),reviews=arr(input?.reassessments);
 const supplierIds=new Set(suppliers.map(x=>s(x?.id)).filter(Boolean));
 if(!suppliers.length)add("SUPPLIER_REGISTER_EMPTY","REVIEW","suppliers","No supplier inventory supplied.");
 if(!events.length)add("CHANGE_REGISTER_EMPTY","REVIEW","materialChanges","No material-change events supplied.");
 if(!reviews.length)add("REASSESSMENT_REGISTER_EMPTY","REVIEW","reassessments","No reassessment records supplied.");
 const eventIds=new Set();
 for(const [i,e] of events.entries()){
  const p=`materialChanges[${i}]`,id=s(e?.id);
  if(!id)add("CHANGE_ID_MISSING","BLOCKED",`${p}.id`,"Material-change event requires a stable identifier.");
  else if(eventIds.has(id))add("CHANGE_ID_DUPLICATE","BLOCKED",`${p}.id`,"Material-change identifiers must be unique.");
  eventIds.add(id);
  if(!supplierIds.has(s(e?.supplierId)))add("CHANGE_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Change event must link to a registered supplier.");
  for(const key of ["category","description","detectedAt","detectedBy","materiality","impactAssessment"])
   if(!s(e?.[key]))add("CHANGE_RECORD_INCOMPLETE","REVIEW",`${p}.${key}`,`Record change ${key}.`);
  if(s(e?.detectedAt)&&ts(e.detectedAt)===null)add("CHANGE_TIMESTAMP_INVALID","BLOCKED",`${p}.detectedAt`,"Detection timestamp must be valid.");
  if(e?.materiality==="material"&&!s(e?.notifiedAt))add("MATERIAL_CHANGE_NOTIFICATION_MISSING","REVIEW",`${p}.notifiedAt`,"Material change needs a notification timestamp or documented exception.");
  if(s(e?.notifiedAt)&&ts(e.notifiedAt)===null)add("CHANGE_NOTIFICATION_TIMESTAMP_INVALID","BLOCKED",`${p}.notifiedAt`,"Notification timestamp must be valid.");
  if(ts(e?.detectedAt)!==null&&ts(e?.notifiedAt)!==null&&ts(e.notifiedAt)<ts(e.detectedAt))
   add("CHANGE_NOTIFICATION_PRECEDES_DETECTION","BLOCKED",`${p}.notifiedAt`,"Notification timestamp precedes detection.");
  if(e?.materiality==="material"&&!s(e?.reassessmentId))add("MATERIAL_CHANGE_REASSESSMENT_LINK_MISSING","REVIEW",`${p}.reassessmentId`,"Material change must link to a reassessment or documented not-required decision.");
  if(e?.materiality==="material"&&!s(e?.riskRatingAfter))add("POST_CHANGE_RISK_RATING_MISSING","REVIEW",`${p}.riskRatingAfter`,"Record post-change risk rating.");
  if(!arr(e?.evidence).some(v=>s(v?.uri)||s(v?.reference)))add("CHANGE_EVIDENCE_MISSING","REVIEW",`${p}.evidence`,"Attach traceable change notification, supplier evidence, or assessment reference.");
 }
 const reviewIds=new Set();
 for(const [i,r] of reviews.entries()){
  const p=`reassessments[${i}]`,id=s(r?.id);
  if(!id)add("REASSESSMENT_ID_MISSING","BLOCKED",`${p}.id`,"Reassessment requires a stable identifier.");
  else if(reviewIds.has(id))add("REASSESSMENT_ID_DUPLICATE","BLOCKED",`${p}.id`,"Reassessment identifiers must be unique.");
  reviewIds.add(id);
  if(!supplierIds.has(s(r?.supplierId)))add("REASSESSMENT_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Reassessment must link to a registered supplier.");
  if(!ts(r?.triggeredAt)||!s(r?.triggerType)||!s(r?.owner)||!s(r?.outcome))
   add("REASSESSMENT_RECORD_INCOMPLETE","REVIEW",p,"Record valid trigger date, trigger type, accountable owner, and outcome.");
  if(r?.completedAt&&!ts(r.completedAt))add("REASSESSMENT_COMPLETION_DATE_INVALID","BLOCKED",`${p}.completedAt`,"Completion timestamp must be valid.");
  if(r?.dueAt&&!ts(r.dueAt))add("REASSESSMENT_DUE_DATE_INVALID","BLOCKED",`${p}.dueAt`,"Due timestamp must be valid.");
  if(ts(r?.dueAt)!==null&&ts(r.dueAt)<now&&!ts(r?.completedAt))add("REASSESSMENT_OVERDUE","REVIEW",`${p}.dueAt`,"Reassessment is past due and has no valid completion timestamp.");
  if(!s(r?.riskRatingBefore)||!s(r?.riskRatingAfter))add("RISK_RATING_COMPARISON_MISSING","REVIEW",p,"Record pre- and post-reassessment risk ratings.");
  if(!s(r?.decision)||!s(r?.decisionRationale))add("REASSESSMENT_DECISION_MISSING","REVIEW",p,"Record decision and rationale, including any change to treatment or acceptance.");
  if(!arr(r?.evidence).some(v=>s(v?.uri)||s(v?.reference)))add("REASSESSMENT_EVIDENCE_MISSING","REVIEW",`${p}.evidence`,"Attach traceable reassessment evidence.");
 }
 const knownReviewIds=new Set(reviewIds);
 for(const [i,e] of events.entries()){
  if(s(e?.reassessmentId)&&!knownReviewIds.has(s(e.reassessmentId)))
   add("CHANGE_REASSESSMENT_UNRESOLVED","BLOCKED",`materialChanges[${i}].reassessmentId`,"Change references an unknown reassessment.");
 }
 const blocked=issues.some(x=>x.severity==="BLOCKED"),review=issues.some(x=>x.severity==="REVIEW");
 return {schemaVersion:1,phase:302,readOnly:true,mutated:false,status:blocked?"BLOCKED":review?"REVIEW":"PASS",
  summary:{suppliers:suppliers.length,materialChanges:events.length,reassessments:reviews.length,issueCount:issues.length,
   blockedCount:issues.filter(x=>x.severity==="BLOCKED").length,reviewCount:issues.filter(x=>x.severity==="REVIEW").length},issues};
}
function selfTest(){
 const now=Date.parse("2026-01-10T00:00:00Z");
 const r=evaluate({suppliers:[{id:"s1"}],materialChanges:[{id:"c1",supplierId:"s1",category:"subprocessor",description:"new downstream provider",detectedAt:"2026-01-01T00:00:00Z",detectedBy:"owner",materiality:"material",impactAssessment:"reviewed",notifiedAt:"2026-01-02T00:00:00Z",reassessmentId:"r1",riskRatingAfter:"medium",evidence:[{reference:"change-1"}]}],
 reassessments:[{id:"r1",supplierId:"s1",triggeredAt:"2026-01-02T00:00:00Z",triggerType:"material-change",owner:"risk owner",outcome:"updated",completedAt:"2026-01-05T00:00:00Z",dueAt:"2026-01-08T00:00:00Z",riskRatingBefore:"low",riskRatingAfter:"medium",decision:"mitigate",decisionRationale:"exposure increased",evidence:[{reference:"review-1"}]}]},{now});
 if(r.status!=="PASS"||r.issues.length)throw new Error("Phase 302 self-test failed");
 return {status:"PASS",checks:1};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const ip=get("--input"),op=get("--output");
 if(!ip)throw new Error("Usage: node phase302-...mjs --input <register.json> [--output <report.json>] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(ip,"utf8"))),out=JSON.stringify(r,null,2)+"\n";
 if(op)fs.writeFileSync(op,out);else process.stdout.write(out);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

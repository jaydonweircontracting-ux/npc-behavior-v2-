#!/usr/bin/env node
/**
 * Phase 315 — Management review, decisions and action tracking audit.
 * Deterministic, local and read-only.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>s(v)?Date.parse(v):NaN;
const add=(a,code,severity,message,id)=>a.push({code,severity,message,...(id?{recordId:id}:{})});
const idx=a=>new Map(a.filter(x=>s(x?.id)).map(x=>[s(x.id),x]));

export function evaluate(input={},nowValue=Date.now()){
 const issues=[];
 const reviews=arr(input.managementReviews), attendees=arr(input.attendees), decisions=arr(input.decisions);
 const actions=arr(input.actionItems), escalations=arr(input.escalations), evidence=arr(input.reviewEvidence);
 const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 const groups={managementReviews:reviews,attendees,decisions,actionItems:actions,escalations,reviewEvidence:evidence};
 for(const [name,items] of Object.entries(groups)){
  const seen=new Set();for(const x of items){const id=s(x?.id);if(!id)add(issues,"MISSING_ID","ERROR",name+" record has no id");else if(seen.has(id))add(issues,"DUPLICATE_ID","ERROR",name+" contains duplicate id",id);else seen.add(id);}
 }
 const reviewMap=idx(reviews),decisionMap=idx(decisions);
 for(const r of reviews){
  if(!s(r?.id))continue;
  if(!s(r?.title)||!dt(r?.heldAt)||!s(r?.chair)||!s(r?.scope))
   add(issues,"REVIEW_METADATA_INCOMPLETE","ERROR","Review requires title, date, chair and scope",r.id);
  if(!s(r?.status))add(issues,"REVIEW_STATUS_MISSING","ERROR","Review status is required",r.id);
  if(!s(r?.agendaReference)||!s(r?.minutesReference))
   add(issues,"REVIEW_RECORDS_MISSING","ERROR","Review requires agenda and minutes references",r.id);
  const present=attendees.filter(a=>s(a?.reviewId)===s(r.id));
  if(!present.length)add(issues,"REVIEW_ATTENDEES_MISSING","ERROR","No attendees are recorded for this review",r.id);
  if(!decisions.some(d=>s(d?.reviewId)===s(r.id)))
   add(issues,"REVIEW_DECISIONS_MISSING","WARNING","No management decision is linked to this review",r.id);
 }
 for(const a of attendees){
  if(!s(a?.id))continue;
  if(!reviewMap.has(s(a?.reviewId)))add(issues,"ATTENDEE_REVIEW_UNLINKED","ERROR","Attendee references unknown review",a.id);
  if(!s(a?.name)||!s(a?.role)||!s(a?.participation))
   add(issues,"ATTENDEE_RECORD_INCOMPLETE","ERROR","Attendee requires name, role and participation status",a.id);
 }
 for(const d of decisions){
  if(!s(d?.id))continue;
  if(!reviewMap.has(s(d?.reviewId)))add(issues,"DECISION_REVIEW_UNLINKED","ERROR","Decision references unknown review",d.id);
  if(!s(d?.decision)||!s(d?.rationale)||!s(d?.owner)||!dt(d?.decidedAt))
   add(issues,"DECISION_RECORD_INCOMPLETE","ERROR","Decision requires description, rationale, owner and timestamp",d.id);
  if(!["approved","rejected","deferred","noted"].includes(s(d?.status).toLowerCase()))
   add(issues,"DECISION_STATUS_INVALID","ERROR","Decision status is unsupported or missing",d.id);
 }
 for(const a of actions){
  if(!s(a?.id))continue;
  if(!reviewMap.has(s(a?.reviewId)))add(issues,"ACTION_REVIEW_UNLINKED","ERROR","Action item references unknown review",a.id);
  if(a?.decisionId&&!decisionMap.has(s(a.decisionId)))
   add(issues,"ACTION_DECISION_UNLINKED","ERROR","Action item references unknown decision",a.id);
  if(!s(a?.description)||!s(a?.owner)||!dt(a?.dueAt)||!s(a?.status))
   add(issues,"ACTION_ITEM_INCOMPLETE","ERROR","Action item requires description, owner, due date and status",a.id);
  if(dt(a?.dueAt)<now&&!["complete","cancelled","superseded"].includes(s(a?.status).toLowerCase()))
   add(issues,"ACTION_ITEM_OVERDUE","ERROR","Open management action is overdue",a.id);
  if(s(a?.status).toLowerCase()==="complete"&&(!dt(a?.completedAt)||!s(a?.completionEvidenceReference)))
   add(issues,"ACTION_COMPLETION_UNPROVEN","ERROR","Completed action requires date and completion evidence",a.id);
 }
 for(const e of escalations){
  if(!s(e?.id))continue;
  if(!reviewMap.has(s(e?.reviewId)))add(issues,"ESCALATION_REVIEW_UNLINKED","ERROR","Escalation references unknown review",e.id);
  if(e?.actionItemId&&!actions.some(a=>s(a?.id)===s(e.actionItemId)))
   add(issues,"ESCALATION_ACTION_UNLINKED","ERROR","Escalation references unknown action item",e.id);
  if(!s(e?.reason)||!s(e?.escalatedTo)||!dt(e?.escalatedAt)||!s(e?.status))
   add(issues,"ESCALATION_RECORD_INCOMPLETE","ERROR","Escalation requires reason, recipient, date and status",e.id);
  if(s(e?.status).toLowerCase()==="resolved"&&(!dt(e?.resolvedAt)||!s(e?.resolutionReference)))
   add(issues,"ESCALATION_RESOLUTION_UNPROVEN","ERROR","Resolved escalation requires date and resolution evidence",e.id);
 }
 for(const e of evidence){
  if(!s(e?.id))continue;
  if(!reviewMap.has(s(e?.reviewId)))add(issues,"REVIEW_EVIDENCE_UNLINKED","ERROR","Review evidence references unknown review",e.id);
  if(!s(e?.reference)||!s(e?.description)||!s(e?.recordedBy)||!dt(e?.recordedAt))
   add(issues,"REVIEW_EVIDENCE_INCOMPLETE","ERROR","Evidence requires reference, description, recorder and timestamp",e.id);
 }
 // An approved decision should have an accountable action when its record explicitly requires follow-up.
 for(const d of decisions){
  if(!s(d?.id)||d?.actionRequired!==true)continue;
  if(!actions.some(a=>s(a?.decisionId)===s(d.id)))
   add(issues,"DECISION_ACTION_MISSING","ERROR","Decision marked as requiring action has no linked action item",d.id);
 }
 const openActions=actions.filter(a=>!["complete","cancelled","superseded"].includes(s(a?.status).toLowerCase())).length;
 const overdueActions=issues.filter(x=>x.code==="ACTION_ITEM_OVERDUE").length;
 const errors=issues.filter(x=>x.severity==="ERROR").length,warnings=issues.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":warnings?"REVIEW":"PASS",issues,
 summary:{registerCounts:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])),openActions,overdueActions,errors,warnings}};
}
function selfTest(){
 const good=evaluate({managementReviews:[{id:"r",title:"Quarterly assurance",heldAt:"2026-12-01T10:00:00Z",chair:"chair",scope:"supplier evidence controls",status:"completed",agendaReference:"agenda-1",minutesReference:"minutes-1"}],
 attendees:[{id:"a",reviewId:"r",name:"reviewer",role:"risk owner",participation:"present"}],
 decisions:[{id:"d",reviewId:"r",decision:"continue monitoring",rationale:"controls stable",owner:"director",decidedAt:"2026-12-01T11:00:00Z",status:"approved",actionRequired:true}],
 actionItems:[{id:"x",reviewId:"r",decisionId:"d",description:"refresh control sample",owner:"assurance",dueAt:"2026-12-20",status:"open"}],
 escalations:[],reviewEvidence:[{id:"e",reviewId:"r",reference:"report-1",description:"assurance pack",recordedBy:"secretariat",recordedAt:"2026-12-01"}]},Date.parse("2026-12-10"));
 if(good.status!=="PASS")throw new Error("Expected complete management review fixture to PASS");
 const bad=evaluate({managementReviews:[{id:"r"}]},Date.parse("2026-12-10"));
 if(bad.status!=="BLOCKED")throw new Error("Expected incomplete review fixture to BLOCK");
 return {status:"PASS",assertions:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;},input=get("--input"),output=get("--output");
 if(!input)throw new Error("Usage: node phase315-...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(input,"utf8"))),json=JSON.stringify(report,null,2)+"\n";
 if(output)fs.writeFileSync(output,json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main(process.argv.slice(2));

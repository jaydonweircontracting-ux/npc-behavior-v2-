#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ISO=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const time=v=>typeof v==="string"&&ISO.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const str=v=>typeof v==="string"?v.trim():"";
const arr=v=>Array.isArray(v)?v:[];
export function evaluate(input){
 const findings=[],add=(code,severity,at,message)=>findings.push({code,severity,path:at,message});
 const d=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
 if(d.schemaVersion!==1)add("SCHEMA_VERSION_UNSUPPORTED","BLOCKER","schemaVersion","Expected schemaVersion 1.");
 for(const k of ["incidents","reopenings","recurrences","correctiveActions","effectivenessReviews"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const incidents=arr(d.incidents),reopenings=arr(d.reopenings),recurrences=arr(d.recurrences),actions=arr(d.correctiveActions),reviews=arr(d.effectivenessReviews);
 const unique=(rows,section)=>{const m=new Map();rows.forEach((x,i)=>{const id=str(x?.id);if(!id)add("ID_MISSING","BLOCKER",`${section}[${i}].id`,"Stable id required.");else if(m.has(id))add("ID_DUPLICATE","BLOCKER",`${section}[${i}].id`,"Duplicate id.");else m.set(id,x);});return m;};
 const im=unique(incidents,"incidents"),rm=unique(reopenings,"reopenings"),cm=unique(recurrences,"recurrences"),am=unique(actions,"correctiveActions"),vm=unique(reviews,"effectivenessReviews");
 const reopeningByIncident=new Map();
 reopenings.forEach((r,i)=>{const at=`reopenings[${i}]`,iid=str(r?.incidentId),when=time(r?.reopenedAt);
  if(!im.has(iid))add("REOPENING_INCIDENT_ORPHAN","BLOCKER",`${at}.incidentId`,"Reopening references unknown incident.");
  if(!Number.isFinite(when))add("REOPENING_TIME_INVALID","BLOCKER",`${at}.reopenedAt`,"reopenedAt must be UTC ISO-8601.");
  if(!str(r?.reason)||!str(r?.authorizedBy)||!str(r?.evidenceReference))add("REOPENING_RATIONALE_AUTHORITY_EVIDENCE_MISSING","BLOCKER",at,"Reopening requires reason, authorizer and evidence reference.");
  if(r?.status!=="open"&&r?.status!=="closed")add("REOPENING_STATUS_INVALID","BLOCKER",`${at}.status`,"Status must be open or closed.");
  if(!reopeningByIncident.has(iid))reopeningByIncident.set(iid,[]);reopeningByIncident.get(iid).push(r);
  const incident=im.get(iid);if(incident&&Number.isFinite(when)&&Number.isFinite(time(incident.resolvedAt))&&when<time(incident.resolvedAt))add("REOPENING_PRECEDES_RESOLUTION","BLOCKER",at,"Reopening predates the incident's recorded resolution.");
 });
 const recurrenceByIncident=new Map();
 recurrences.forEach((r,i)=>{const at=`recurrences[${i}]`,iid=str(r?.incidentId),related=str(r?.relatedIncidentId);
  if(!im.has(iid))add("RECURRENCE_INCIDENT_ORPHAN","BLOCKER",`${at}.incidentId`,"Recurrence references unknown primary incident.");
  if(related&&!im.has(related))add("RECURRENCE_RELATED_INCIDENT_ORPHAN","BLOCKER",`${at}.relatedIncidentId`,"Related incident reference is unknown.");
  if(!Number.isFinite(time(r?.occurredAt)))add("RECURRENCE_TIME_INVALID","BLOCKER",`${at}.occurredAt`,"occurredAt must be UTC ISO-8601.");
  if(!["same_root_cause","related_cause","unrelated","undetermined"].includes(str(r?.classification)))add("RECURRENCE_CLASSIFICATION_INVALID","BLOCKER",`${at}.classification`,"Classification must be same_root_cause, related_cause, unrelated, or undetermined.");
  if(!str(r?.classifiedBy)||!str(r?.classificationEvidence))add("RECURRENCE_CLASSIFICATION_TRACE_MISSING","BLOCKER",at,"Classification requires classifier and evidence reference.");
  if(!recurrenceByIncident.has(iid))recurrenceByIncident.set(iid,[]);recurrenceByIncident.get(iid).push(r);
 });
 const actionById=am;
 actions.forEach((x,i)=>{const at=`correctiveActions[${i}]`;
  if(!str(x?.incidentId)||!im.has(str(x.incidentId)))add("ACTION_INCIDENT_ORPHAN","BLOCKER",`${at}.incidentId`,"Corrective action must reference a known incident.");
  if(!str(x?.owner)||!str(x?.description)||!str(x?.dueAt))add("ACTION_PLAN_INCOMPLETE","BLOCKER",at,"Action requires owner, description and dueAt.");
  if(!Number.isFinite(time(x?.dueAt)))add("ACTION_DUE_DATE_INVALID","BLOCKER",`${at}.dueAt`,"dueAt must be UTC ISO-8601.");
  if(!["planned","in_progress","implemented","verified","cancelled"].includes(str(x?.status)))add("ACTION_STATUS_INVALID","BLOCKER",`${at}.status`,"Invalid corrective-action status.");
  if(["implemented","verified"].includes(str(x?.status))&&!str(x?.implementationEvidence))add("ACTION_IMPLEMENTATION_EVIDENCE_MISSING","BLOCKER",at,"Implemented action requires evidence.");
 });
 reviews.forEach((v,i)=>{const at=`effectivenessReviews[${i}]`,aid=str(v?.correctiveActionId),action=actionById.get(aid);
  if(!action)add("EFFECTIVENESS_ACTION_ORPHAN","BLOCKER",`${at}.correctiveActionId`,"Review references unknown corrective action.");
  if(!Number.isFinite(time(v?.reviewedAt)))add("EFFECTIVENESS_REVIEW_TIME_INVALID","BLOCKER",`${at}.reviewedAt`,"reviewedAt must be UTC ISO-8601.");
  if(!str(v?.reviewer)||!str(v?.evidenceReference))add("EFFECTIVENESS_REVIEW_TRACE_MISSING","BLOCKER",at,"Review requires independent reviewer and evidence.");
  if(v?.reviewer&&action&&str(v.reviewer)===str(action.owner))add("EFFECTIVENESS_REVIEW_SOD_VIOLATION","BLOCKER",at,"Action owner cannot independently approve effectiveness.");
  if(!["effective","partially_effective","ineffective","inconclusive"].includes(str(v?.result)))add("EFFECTIVENESS_RESULT_INVALID","BLOCKER",`${at}.result`,"Invalid effectiveness result.");
  if(!str(v?.measurementMethod)||!str(v?.observationWindow))add("EFFECTIVENESS_METHOD_OR_WINDOW_MISSING","BLOCKER",at,"Record measurement method and observation window.");
 });
 for(const [iid,incident] of im){
  const rs=reopeningByIncident.get(iid)||[],cs=recurrenceByIncident.get(iid)||[];
  if(incident?.status==="reopened"&&rs.filter(r=>r.status==="open").length===0)add("REOPENED_INCIDENT_WITHOUT_OPEN_REOPENING","BLOCKER",`incidents[${iid}]`,"Incident status is reopened but no open reopening record exists.");
  if(cs.length&& !str(incident?.rootCauseReference))add("RECURRENCE_ROOT_CAUSE_LINK_MISSING","WARNING",`incidents[${iid}]`,"Recurring incident should link its root-cause analysis.");
 }
 const actionIds=new Set(actions.map(x=>str(x.id)));
 for(const [aid,action] of am){
  const linked=reviews.filter(v=>str(v.correctiveActionId)===aid);
  if(action.status==="verified"&&linked.length===0)add("VERIFIED_ACTION_WITHOUT_EFFECTIVENESS_REVIEW","BLOCKER",`correctiveActions[${aid}]`,"Verified action requires an effectiveness review.");
  if(linked.some(v=>v.result==="ineffective")&&action.status==="verified")add("INEFFECTIVE_ACTION_MARKED_VERIFIED","BLOCKER",`correctiveActions[${aid}]`,"Ineffective action cannot remain marked verified.");
 }
 const blockers=findings.filter(f=>f.severity==="BLOCKER").length,warnings=findings.filter(f=>f.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_INCIDENT_REOPENING_RECURRENCE_AND_CORRECTIVE_ACTION_EFFECTIVENESS_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{incidentCount:incidents.length,reopeningCount:reopenings.length,recurrenceCount:recurrences.length,correctiveActionCount:actions.length,effectivenessReviewCount:reviews.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function safe(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const f={schemaVersion:1,incidents:[{id:"i1",status:"resolved",resolvedAt:"2027-01-01T00:00:00Z",rootCauseReference:"RCA-1"}],reopenings:[{id:"r1",incidentId:"i1",reopenedAt:"2027-01-01T01:00:00Z",reason:"Regression",authorizedBy:"lead",evidenceReference:"EV-R",status:"closed"}],recurrences:[{id:"c1",incidentId:"i1",relatedIncidentId:"i1",occurredAt:"2027-01-01T02:00:00Z",classification:"same_root_cause",classifiedBy:"analyst",classificationEvidence:"EV-C"}],correctiveActions:[{id:"a1",incidentId:"i1",owner:"engineer",description:"Fix root cause",dueAt:"2027-01-02T00:00:00Z",status:"verified",implementationEvidence:"EV-I"}],effectivenessReviews:[{id:"v1",correctiveActionId:"a1",reviewedAt:"2027-01-03T00:00:00Z",reviewer:"qa",evidenceReference:"EV-V",result:"effective",measurementMethod:"regression suite",observationWindow:"7 days"}]};
 if(evaluate(f).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(f);bad.effectivenessReviews[0].reviewer="engineer";if(evaluate(bad).status!=="BLOCKED")throw new Error("Self-review should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase253-governance-reopening-recurrence-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(safe(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(safe(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}

#!/usr/bin/env node
/**
 * Phase 397 — Remediation Effectiveness and Repeat-Failure Trend Assurance
 * Read-only deterministic audit of supplied outcome and recurrence metadata.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const num=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
const dt=v=>{if(v===undefined||v===null||v==="")return null;const d=new Date(v);return Number.isFinite(d.getTime())?d:null;};
const add=(out,severity,code,message,records=[])=>out.push({severity,code,message,records:[...new Set(records)].sort()});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(!now)throw new TypeError("nowValue must be a valid date");
 const actions=Array.isArray(input?.actions)?input.actions:[],observations=Array.isArray(input?.observations)?input.observations:[],findings=Array.isArray(input?.findings)?input.findings:[];
 const issues=[],actionMap=new Map(),observationMap=new Map(),groups=new Map();
 for(const [i,a0] of actions.entries()){
  const a=a0&&typeof a0==="object"?a0:{},id=str(a.id)||`action-${i+1}`;
  if(actionMap.has(id))add(issues,"BLOCKER","DUPLICATE_ACTION_ID","Action identifier is duplicated.",[id]);else actionMap.set(id,a);
  if(!str(a.controlId)||!str(a.rootCause))add(issues,"REVIEW","TREND_DIMENSION_MISSING","Action lacks control or root-cause classification.",[id]);
  const key=[str(a.controlId)||"UNCLASSIFIED_CONTROL",str(a.rootCause)||"UNCLASSIFIED_CAUSE"].join("|");
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(id);
  if(!str(a.owner))add(issues,"REVIEW","ACTION_OWNER_MISSING","Remediation owner is missing.",[id]);
  if(a.status==="closed"){
   const baseline=num(a.baselineValue),target=num(a.targetValue),actual=num(a.validatedValue);
   if(baseline===null||target===null||actual===null)add(issues,"REVIEW","OUTCOME_METRICS_MISSING","Closed action lacks numeric baseline, target or validated outcome.",[id]);
   else{
    const direction=a.improvementDirection==="decrease"?"decrease":a.improvementDirection==="increase"?"increase":null;
    if(!direction)add(issues,"REVIEW","IMPROVEMENT_DIRECTION_MISSING","Improvement direction must be increase or decrease.",[id]);
    else{
     const achieved=direction==="decrease"?actual<=target:actual>=target;
     if(!achieved)add(issues,"BLOCKER","REMEDIATION_TARGET_NOT_MET","Validated outcome does not meet the declared target.",[id]);
     if(direction==="decrease"&&actual>baseline)add(issues,"REVIEW","OUTCOME_WORSENED","Validated outcome is worse than baseline for a decrease target.",[id]);
     if(direction==="increase"&&actual<baseline)add(issues,"REVIEW","OUTCOME_WORSENED","Validated outcome is worse than baseline for an increase target.",[id]);
    }
   }
   if(!dt(a.validatedAt))add(issues,"REVIEW","VALIDATION_DATE_MISSING","Closed action has no valid outcome validation date.",[id]);
   if(!str(a.validationEvidenceReference))add(issues,"REVIEW","VALIDATION_EVIDENCE_MISSING","Closed action has no validation evidence reference.",[id]);
   if(!str(a.validator))add(issues,"REVIEW","VALIDATOR_MISSING","Closed action has no named validator.",[id]);
   else if(str(a.validator)===str(a.owner))add(issues,"REVIEW","VALIDATOR_NOT_INDEPENDENT","Validator matches action owner; independence is not established.",[id]);
   if(!dt(a.nextReviewAt))add(issues,"REVIEW","SUSTAINMENT_REVIEW_MISSING","No follow-up review date is recorded.",[id]);
   else if(dt(a.nextReviewAt)<=now)add(issues,"REVIEW","SUSTAINMENT_REVIEW_DUE","Follow-up effectiveness review is due or overdue.",[id]);
  }
 }
 for(const [i,o0] of observations.entries()){
  const o=o0&&typeof o0==="object"?o0:{},id=str(o.id)||`observation-${i+1}`,aid=str(o.actionId);
  if(observationMap.has(id))add(issues,"BLOCKER","DUPLICATE_OBSERVATION_ID","Observation identifier is duplicated.",[id]);else observationMap.set(id,o);
  if(!actionMap.has(aid))add(issues,"REVIEW","OBSERVATION_ACTION_UNLINKED","Outcome observation references an unknown action.",[id,aid||"MISSING_ACTION_ID"]);
  if(!dt(o.observedAt))add(issues,"REVIEW","OBSERVATION_DATE_MISSING","Outcome observation date is missing or invalid.",[id]);
  if(!str(o.evidenceReference))add(issues,"REVIEW","OBSERVATION_EVIDENCE_MISSING","Outcome observation has no evidence reference.",[id]);
  if(o.result==="failure"&&actionMap.has(aid))add(issues,"BLOCKER","POST_REMEDIATION_FAILURE","A post-remediation observation records a failure.",[id,aid]);
 }
 for(const [key,ids] of groups){
  if(ids.length>1)add(issues,"REVIEW","REPEAT_REMEDIATION_PATTERN","Multiple actions share the same control and root-cause classification.",ids);
 }
 const findingIds=new Set();
 for(const [i,f0] of findings.entries()){
  const f=f0&&typeof f0==="object"?f0:{},id=str(f.id)||`finding-${i+1}`;
  if(findingIds.has(id))add(issues,"BLOCKER","DUPLICATE_FINDING_ID","Finding identifier is duplicated.",[id]);findingIds.add(id);
  const key=[str(f.controlId)||"UNCLASSIFIED_CONTROL",str(f.rootCause)||"UNCLASSIFIED_CAUSE"].join("|");
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(id);
 }
 const recurrence=[...groups.entries()].map(([key,ids])=>({classification:key,recordCount:ids.length,recordIds:[...new Set(ids)].sort()}))
  .filter(x=>x.recordCount>1).sort((a,b)=>a.classification.localeCompare(b.classification));
 const rank={BLOCKER:0,REVIEW:1};issues.sort((a,b)=>rank[a.severity]-rank[b.severity]||a.code.localeCompare(b.code)||a.records.join(",").localeCompare(b.records.join(",")));
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:397,audit:"remediation-effectiveness-and-repeat-failure-trend",
  readOnly:true,mutated:false,evaluatedAt:now.toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
  summary:{actionCount:actions.length,observationCount:observations.length,findingCount:findings.length,
   recurrenceGroupCount:recurrence.length,blockerCount:blockers,reviewIssueCount:issues.length-blockers},
  recurrence,issues};
}
function selfTest(){
 const good={actions:[{id:"A1",controlId:"C1",rootCause:"training",owner:"owner",status:"closed",
  baselineValue:10,targetValue:5,validatedValue:4,improvementDirection:"decrease",validatedAt:"2026-12-20",
  validationEvidenceReference:"evidence://a1",validator:"reviewer",nextReviewAt:"2027-02-01"}],
  observations:[{id:"O1",actionId:"A1",observedAt:"2026-12-22",evidenceReference:"evidence://o1",result:"success"}],
  findings:[]};
 if(evaluate(good).status!=="PASS")throw new Error("Valid effectiveness fixture should PASS");
 const bad={...good,actions:[{...good.actions[0],validatedValue:9}],observations:[{...good.observations[0],result:"failure"}]};
 const r=evaluate(bad);
 if(!r.issues.some(x=>x.code==="REMEDIATION_TARGET_NOT_MET")||!r.issues.some(x=>x.code==="POST_REMEDIATION_FAILURE"))
  throw new Error("Expected target and recurrence failure findings");
 process.stdout.write("Phase 397 self-test: PASS\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
 const i=process.argv.indexOf("--input");
 if(i<0||!process.argv[i+1]){process.stderr.write("Usage: node audit.mjs --input register.json [--output report.json] [--self-test]\\n");process.exitCode=2;}
 else{
  const input=JSON.parse(fs.readFileSync(process.argv[i+1],"utf8")),report=evaluate(input,process.env.AUDIT_NOW||"2027-01-02T00:00:00.000Z");
  const output=JSON.stringify(report,null,2)+"\\n",o=process.argv.indexOf("--output");
  if(o>=0&&process.argv[o+1])fs.writeFileSync(process.argv[o+1],output);else process.stdout.write(output);
  if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
 }
}

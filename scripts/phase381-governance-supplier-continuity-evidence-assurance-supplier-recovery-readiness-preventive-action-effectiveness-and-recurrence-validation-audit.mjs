#!/usr/bin/env node
/**
 * Phase 381 — Preventive Action Effectiveness and Recurrence Validation.
 * Deterministic, read-only metadata audit; evidence is not independently authenticated.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const list=v=>Array.isArray(v)?v:[];
const dt=v=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d;};
const add=(issues,severity,code,path,message)=>issues.push({severity,code,path,message});
const round=v=>Number(v.toFixed(2));

export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(!now)throw new TypeError("nowValue must be a valid date");
 const issues=[],actions=list(input?.preventiveActions),observations=list(input?.recurrenceObservations);
 const policy=input?.policy??{},minSamples=Number.isInteger(policy.minimumPostActionSamples)&&policy.minimumPostActionSamples>0?policy.minimumPostActionSamples:3;
 const target=Number.isFinite(policy.minimumReductionPercent)?policy.minimumReductionPercent:0;
 const actionMap=new Map(),observationIds=new Set(),results=[];
 for(let i=0;i<actions.length;i++){
  const a=actions[i]??{},p=`preventiveActions[${i}]`,id=str(a.id);
  if(!id)add(issues,"BLOCKER","ACTION_ID_MISSING",p+".id","Action identifier is required.");
  else if(actionMap.has(id))add(issues,"BLOCKER","DUPLICATE_ACTION_ID",p+".id","Duplicate action identifier.");
  else actionMap.set(id,a);
  if(!str(a.owner))add(issues,"REVIEW","OWNER_MISSING",p+".owner","Preventive action has no accountable owner.");
  if(!str(a.rootCause))add(issues,"REVIEW","ROOT_CAUSE_MISSING",p+".rootCause","Action is not mapped to a root cause.");
  const status=str(a.status).toLowerCase();
  if(["effective","completed","closed"].includes(status)&&!dt(a.effectivenessReviewedAt))
   add(issues,"REVIEW","EFFECTIVENESS_REVIEW_DATE_MISSING",p+".effectivenessReviewedAt","Action is described as effective/closed without an effectiveness review date.");
  if(dt(a.effectivenessReviewedAt)&&dt(a.effectivenessReviewedAt)>now)
   add(issues,"BLOCKER","FUTURE_EFFECTIVENESS_REVIEW",p+".effectivenessReviewedAt","Effectiveness review date is in the future.");
  if(a.evidenceRequired===true&&!list(a.evidenceRefs).some(str))
   add(issues,"REVIEW","EFFECTIVENESS_EVIDENCE_MISSING",p+".evidenceRefs","Evidence is required but no evidence references are recorded.");
  if(a.nextReviewAt&& !dt(a.nextReviewAt))add(issues,"BLOCKER","INVALID_NEXT_REVIEW_DATE",p+".nextReviewAt","Next review date is invalid.");
  if(dt(a.nextReviewAt)&&dt(a.nextReviewAt)<now&&!["retired","cancelled"].includes(status))
   add(issues,"REVIEW","EFFECTIVENESS_REVIEW_OVERDUE",p+".nextReviewAt","Scheduled effectiveness review is overdue.");
 }
 const byAction=new Map();
 for(let i=0;i<observations.length;i++){
  const o=observations[i]??{},p=`recurrenceObservations[${i}]`,id=str(o.id),actionId=str(o.actionId);
  if(!id)add(issues,"BLOCKER","OBSERVATION_ID_MISSING",p+".id","Observation identifier is required.");
  else if(observationIds.has(id))add(issues,"BLOCKER","DUPLICATE_OBSERVATION_ID",p+".id","Duplicate observation identifier.");
  observationIds.add(id);
  if(!actionMap.has(actionId))add(issues,"REVIEW","UNKNOWN_ACTION_LINK",p+".actionId","Observation references no supplied preventive action.");
  const observedAt=dt(o.observedAt);
  if(!observedAt)add(issues,"BLOCKER","OBSERVATION_DATE_INVALID",p+".observedAt","A valid observation date is required.");
  else if(observedAt>now)add(issues,"REVIEW","FUTURE_OBSERVATION",p+".observedAt","Observation date is later than the audit clock.");
  const before=Number(o.baselineIncidents),after=Number(o.postActionIncidents);
  if(!Number.isFinite(before)||before<0||!Number.isFinite(after)||after<0)
   add(issues,"BLOCKER","INVALID_INCIDENT_COUNTS",p,"Baseline and post-action incident counts must be non-negative numbers.");
  if(Number.isFinite(before)&&before>0&&Number.isFinite(after)&&after>=0){
   const reduction=round((before-after)/before*100);
   const entry={id:id||null,actionId:actionId||null,rootCause:str(o.rootCause),observedAt:observedAt?.toISOString()??null,
    baselineIncidents:before,postActionIncidents:after,reductionPercent:reduction,
    sampleCount:Number.isInteger(o.postActionSampleCount)&&o.postActionSampleCount>=0?o.postActionSampleCount:null,
    evidenceRefs:list(o.evidenceRefs).filter(x=>typeof x==="string"&&x.trim())};
   const bucket=byAction.get(actionId)??[];bucket.push(entry);byAction.set(actionId,bucket);
  } else if(before===0&&Number.isFinite(after))
   add(issues,"REVIEW","ZERO_BASELINE",p,"Percentage reduction is undefined when baseline incident count is zero.");
 }
 for(const [id,action] of actionMap){
  const obs=(byAction.get(id)??[]).sort((x,y)=>(x.observedAt??"").localeCompare(y.observedAt??""));
  const p="preventiveActions."+id;
  if(!obs.length){
   add(issues,"REVIEW","NO_EFFECTIVENESS_OBSERVATIONS",p,"No linked before/after recurrence observations are recorded.");
   results.push({actionId:id,status:"UNVERIFIED",observations:0,meanReductionPercent:null,latestReductionPercent:null});
   continue;
  }
  const latest=obs[obs.length-1],samples=obs.reduce((n,x)=>n+(x.sampleCount??0),0);
  const mean=round(obs.reduce((n,x)=>n+x.reductionPercent,0)/obs.length);
  const adequate=obs.length>=minSamples&&samples>=minSamples;
  const meets=latest.reductionPercent>=target;
  let status="REVIEW";
  if(!adequate)add(issues,"REVIEW","INSUFFICIENT_VALIDATION_SAMPLE",p,`Only ${obs.length} observation(s) and ${samples} post-action sample(s); minimum is ${minSamples}.`);
  if(!meets)add(issues,"REVIEW","EFFECTIVENESS_TARGET_NOT_MET",p,`Latest measured reduction ${latest.reductionPercent}% is below target ${target}%.`);
  if(adequate&&meets&&latest.evidenceRefs.length)status="SUPPORTED";
  else if(adequate&&meets)add(issues,"REVIEW","OUTCOME_WITHOUT_EVIDENCE_REFERENCE",p,"Numerical target is met but the latest observation has no evidence reference.");
  const state=str(action.status).toLowerCase();
  if(["effective","completed","closed"].includes(state)&&status!=="SUPPORTED")
   add(issues,"REVIEW","CLOSED_ACTION_NOT_VALIDATED",p,"Action is marked effective/closed but available recurrence evidence does not support validation.");
  results.push({actionId:id,status,observations:obs.length,postActionSamples:samples,meanReductionPercent:mean,
   latestReductionPercent:latest.reductionPercent,latestObservedAt:latest.observedAt});
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:381,audit:"preventive-action-effectiveness-and-recurrence-validation",readOnly:true,mutated:false,
  evaluatedAt:now.toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
  summary:{actions:actions.length,observations:observations.length,supported:results.filter(x=>x.status==="SUPPORTED").length,
   unverified:results.filter(x=>x.status==="UNVERIFIED").length,reviewRequired:results.filter(x=>x.status==="REVIEW").length,
   blockers,issues:issues.length,minimumPostActionSamples:minSamples,minimumReductionPercent:target},
  actionResults:results,issues};
}
function selfTest(){
 const r=evaluate({policy:{minimumPostActionSamples:2,minimumReductionPercent:25},
  preventiveActions:[{id:"A1",owner:"ops",rootCause:"training",status:"closed",effectivenessReviewedAt:"2026-12-20"}],
  recurrenceObservations:[
   {id:"O1",actionId:"A1",observedAt:"2026-12-21",baselineIncidents:8,postActionIncidents:4,postActionSampleCount:1,evidenceRefs:["E1"]},
   {id:"O2",actionId:"A1",observedAt:"2026-12-28",baselineIncidents:8,postActionIncidents:3,postActionSampleCount:1,evidenceRefs:["E2"]}]});
 if(!r.readOnly||r.mutated||r.status!=="PASS"||r.summary.supported!==1)throw Error("Phase 381 self-test failed");
 const weak=evaluate({preventiveActions:[{id:"A2",status:"closed"}],recurrenceObservations:[]});
 if(!weak.issues.some(x=>x.code==="NO_EFFECTIVENESS_OBSERVATIONS"))throw Error("Missing-evidence self-test failed");
 return {passed:2,readOnly:true};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{
 const args=process.argv.slice(2),i=args.indexOf("--input");
 if(i<0||!args[i+1]){console.error("Usage: node phase381-...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
 const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),body=JSON.stringify(report,null,2)+"\n";
 if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],body);else process.stdout.write(body);
 if(report.status==="BLOCKED")process.exitCode=2;
}

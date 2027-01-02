#!/usr/bin/env node
/**
 * Phase 399 — Sustainment Exception Trend and Systemic Control Improvement
 * Deterministic, read-only metadata audit. No network, filesystem writes, or runtime mutation.
 */
import fs from "node:fs";

const iso = v => {
  if (typeof v !== "string" || !v.trim()) return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const arr = v => Array.isArray(v) ? v : [];
const str = v => typeof v === "string" ? v.trim() : "";
const idOf = (v, prefix) => str(v?.id) || prefix;
const daysBetween = (a,b) => Math.floor((b-a)/86400000);
const issue = (issues,severity,code,message,refs=[]) => issues.push({severity,code,message,refs});

export function evaluate(input={}, nowValue="2027-01-02T00:00:00.000Z") {
  const now=iso(nowValue);
  if (now===null) throw new TypeError("nowValue must be a valid ISO date");
  const issues=[];
  const exceptions=arr(input.exceptions);
  const reviews=arr(input.reviewPeriods);
  const actions=arr(input.improvementActions);
  const targets=input.targets && typeof input.targets==="object" ? input.targets : {};
  const recurrencePeriods=Math.max(1,Number.isInteger(input.recurrencePeriods)?input.recurrencePeriods:2);
  const maxReviewAgeDays=Math.max(1,Number.isFinite(input.maxReviewAgeDays)?input.maxReviewAgeDays:120);
  const actionOverdueGraceDays=Math.max(0,Number.isFinite(input.actionOverdueGraceDays)?input.actionOverdueGraceDays:0);

  const exceptionIds=new Set();
  const normalized=exceptions.map((e,i)=>{
    const id=idOf(e,`exception-${i+1}`);
    if(exceptionIds.has(id)) issue(issues,"BLOCKER","DUPLICATE_EXCEPTION_ID",`Duplicate exception id: ${id}`,[id]);
    exceptionIds.add(id);
    const detected=iso(e?.detectedAt);
    if(!detected) issue(issues,"REVIEW","INVALID_EXCEPTION_DATE",`Exception ${id} has no valid detectedAt date.`,[id]);
    else if(detected>now) issue(issues,"REVIEW","FUTURE_EXCEPTION_DATE",`Exception ${id} is dated in the future.`,[id]);
    const control=str(e?.controlId), root=str(e?.rootCause), period=str(e?.reviewPeriodId);
    if(!control) issue(issues,"REVIEW","MISSING_CONTROL_ID",`Exception ${id} is not linked to a control.`,[id]);
    if(!root) issue(issues,"REVIEW","MISSING_ROOT_CAUSE",`Exception ${id} has no root-cause classification.`,[id]);
    if(!period) issue(issues,"REVIEW","MISSING_REVIEW_PERIOD",`Exception ${id} is not assigned to a review period.`,[id]);
    return {id,control,root,period,detected,status:str(e?.status)||"unspecified",severity:str(e?.severity)||"unspecified"};
  });

  const periodIds=new Set();
  const periodOrder=[];
  for(let i=0;i<reviews.length;i++){
    const r=reviews[i], id=idOf(r,`review-${i+1}`), date=iso(r?.reviewedAt);
    if(periodIds.has(id)) issue(issues,"BLOCKER","DUPLICATE_REVIEW_PERIOD_ID",`Duplicate review period id: ${id}`,[id]);
    periodIds.add(id);
    if(!date) issue(issues,"REVIEW","INVALID_REVIEW_DATE",`Review period ${id} has no valid reviewedAt date.`,[id]);
    else {
      if(date>now) issue(issues,"REVIEW","FUTURE_REVIEW_DATE",`Review period ${id} is dated in the future.`,[id]);
      if(daysBetween(date,now)>maxReviewAgeDays) issue(issues,"REVIEW","STALE_REVIEW_PERIOD",`Review period ${id} is older than ${maxReviewAgeDays} days.`,[id]);
    }
    periodOrder.push({id,date,label:str(r?.label)||id});
  }
  periodOrder.sort((a,b)=>(a.date??0)-(b.date??0)||a.id.localeCompare(b.id));
  const knownPeriods=new Set(periodOrder.map(p=>p.id));
  for(const e of normalized) if(e.period && !knownPeriods.has(e.period))
    issue(issues,"REVIEW","UNKNOWN_REVIEW_PERIOD",`Exception ${e.id} references unknown review period ${e.period}.`,[e.id,e.period]);

  const buckets=new Map();
  for(const e of normalized){
    if(!e.control||!e.root||!e.period) continue;
    const key=`${e.control}::${e.root}`;
    if(!buckets.has(key)) buckets.set(key,{controlId:e.control,rootCause:e.root,periods:new Map(),exceptionIds:[]});
    const b=buckets.get(key);
    b.periods.set(e.period,(b.periods.get(e.period)||0)+1);
    b.exceptionIds.push(e.id);
  }
  const recurrence=[];
  for(const b of buckets.values()){
    const observedPeriods=[...b.periods.keys()].filter(p=>knownPeriods.has(p)).sort((a,b)=>periodOrder.findIndex(x=>x.id===a)-periodOrder.findIndex(x=>x.id===b));
    const repeated=observedPeriods.length>=recurrencePeriods;
    recurrence.push({...b,periodsObserved:observedPeriods.length,reviewPeriodIds:observedPeriods,
      countsByPeriod:Object.fromEntries(observedPeriods.map(p=>[p,b.periods.get(p)])),repeated});
    if(repeated) issue(issues,"REVIEW","REPEATED_SUSTAINMENT_EXCEPTION",
      `Control ${b.controlId} / root cause ${b.rootCause} recurs across ${observedPeriods.length} review periods.`,b.exceptionIds);
  }
  recurrence.sort((a,b)=>a.controlId.localeCompare(b.controlId)||a.rootCause.localeCompare(b.rootCause));

  const actionIds=new Set(), actionByKey=new Map(), actionResults=[];
  for(let i=0;i<actions.length;i++){
    const a=actions[i], id=idOf(a,`improvement-${i+1}`);
    if(actionIds.has(id)) issue(issues,"BLOCKER","DUPLICATE_IMPROVEMENT_ID",`Duplicate improvement action id: ${id}`,[id]);
    actionIds.add(id);
    const control=str(a?.controlId), root=str(a?.rootCause), owner=str(a?.owner);
    const due=iso(a?.dueAt), completed=iso(a?.completedAt), validated=iso(a?.validatedAt);
    const status=str(a?.status).toLowerCase()||"unspecified";
    if(!control) issue(issues,"REVIEW","IMPROVEMENT_MISSING_CONTROL",`Improvement ${id} has no controlId.`,[id]);
    if(!owner) issue(issues,"REVIEW","IMPROVEMENT_MISSING_OWNER",`Improvement ${id} has no accountable owner.`,[id]);
    if(!due) issue(issues,"REVIEW","IMPROVEMENT_MISSING_DUE_DATE",`Improvement ${id} has no valid dueAt date.`,[id]);
    const overdue=!!due && due<now && !["closed","validated","cancelled"].includes(status) &&
      (!completed || completed>due+actionOverdueGraceDays*86400000);
    if(overdue) issue(issues,"REVIEW","OVERDUE_SYSTEMIC_IMPROVEMENT",`Improvement ${id} is overdue and not closed.`,[id]);
    const evidence=arr(a?.validationEvidence).filter(x=>str(x));
    const isClosed=["closed","validated"].includes(status);
    if(isClosed && (!validated || evidence.length===0))
      issue(issues,"REVIEW","CLOSED_WITHOUT_VALIDATION",`Improvement ${id} is closed without a validation date and evidence reference.`,[id]);
    if(validated && validated>now) issue(issues,"REVIEW","FUTURE_VALIDATION_DATE",`Improvement ${id} has a future validation date.`,[id]);
    const key=`${control}::${root}`;
    if(control){
      if(!actionByKey.has(key)) actionByKey.set(key,[]);
      actionByKey.get(key).push(id);
    }
    actionResults.push({id,controlId:control||null,rootCause:root||null,owner:owner||null,status,
      dueAt:due?new Date(due).toISOString():null,overdue,completedAt:completed?new Date(completed).toISOString():null,
      validatedAt:validated?new Date(validated).toISOString():null,validationEvidenceCount:evidence.length});
  }

  const improvementCoverage=recurrence.map(r=>({
    controlId:r.controlId,rootCause:r.rootCause,recurring:r.repeated,
    actionIds:actionByKey.get(`${r.controlId}::${r.rootCause}`)||[],
    hasSystemicAction:(actionByKey.get(`${r.controlId}::${r.rootCause}`)||[]).length>0
  }));
  for(const c of improvementCoverage) if(c.recurring&&!c.hasSystemicAction)
    issue(issues,"REVIEW","RECURRING_CAUSE_WITHOUT_ACTION",`Recurring cause ${c.controlId} / ${c.rootCause} has no linked systemic improvement action.`,[c.controlId,c.rootCause]);

  const targetsByKey=targets && typeof targets==="object" ? targets : {};
  const targetComparisons=[];
  for(const [key,target] of Object.entries(targetsByKey)){
    const parts=key.split("::");
    const control=parts[0]||"", root=parts.slice(1).join("::");
    const matching=recurrence.find(r=>r.controlId===control&&r.rootCause===root);
    const targetMax=Number(target?.maxExceptions);
    if(!Number.isFinite(targetMax)||targetMax<0){
      issue(issues,"REVIEW","INVALID_IMPROVEMENT_TARGET",`Target ${key} must define non-negative maxExceptions.`,[key]);
      continue;
    }
    const observed=matching?matching.exceptionIds.length:0;
    const achieved=observed<=targetMax;
    targetComparisons.push({controlId:control,rootCause:root,maxExceptions:targetMax,observedExceptions:observed,achieved});
    if(!achieved) issue(issues,"REVIEW","IMPROVEMENT_TARGET_NOT_MET",`Target for ${key} is not met: observed ${observed}, target ${targetMax}.`,matching?.exceptionIds||[key]);
  }

  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  const status=blockers?"BLOCKED":issues.length?"REVIEW":"PASS";
  return {schemaVersion:1,phase:399,audit:"sustainment-exception-trend-and-systemic-control-improvement",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status,issues,
    summary:{exceptions:normalized.length,reviewPeriods:periodOrder.length,recurrenceGroups:recurrence.length,
      repeatedRecurrenceGroups:recurrence.filter(x=>x.repeated).length,improvementActions:actionResults.length,
      overdueImprovementActions:actionResults.filter(x=>x.overdue).length,targetsEvaluated:targetComparisons.length,
      targetsAchieved:targetComparisons.filter(x=>x.achieved).length},
    recurrence,improvementCoverage,improvementActions:actionResults,targetComparisons};
}

function selfTest(){
  const fixture={reviewPeriods:[
    {id:"p1",reviewedAt:"2026-10-01T00:00:00Z"},{id:"p2",reviewedAt:"2026-11-01T00:00:00Z"}],
    exceptions:[
      {id:"e1",controlId:"C1",rootCause:"training",reviewPeriodId:"p1",detectedAt:"2026-10-01T00:00:00Z"},
      {id:"e2",controlId:"C1",rootCause:"training",reviewPeriodId:"p2",detectedAt:"2026-11-01T00:00:00Z"}],
    improvementActions:[{id:"a1",controlId:"C1",rootCause:"training",owner:"team",status:"in_progress",dueAt:"2027-02-01T00:00:00Z"}],
    targets:{"C1::training":{maxExceptions:1}}};
  const a=evaluate(fixture), b=evaluate(fixture);
  if(JSON.stringify(a)!==JSON.stringify(b)) throw new Error("Determinism test failed");
  if(a.status!=="REVIEW"||a.summary.repeatedRecurrenceGroups!==1) throw new Error("Recurrence test failed");
  if(a.mutated!==false||a.readOnly!==true) throw new Error("Read-only contract failed");
  console.log("Phase 399 self-test: PASS");
}
if(process.argv.includes("--self-test")) selfTest();
else if(process.argv[1] && import.meta.url===new URL(`file://${process.argv[1]}`).href){
  const args=process.argv.slice(2), at=args.indexOf("--input");
  if(at<0||!args[at+1]){console.error("Usage: node phase399...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
  const input=JSON.parse(fs.readFileSync(args[at+1],"utf8"));
  const report=evaluate(input);
  const oi=args.indexOf("--output");
  const json=JSON.stringify(report,null,2)+"\n";
  if(oi>=0&&args[oi+1]) fs.writeFileSync(args[oi+1],json); else process.stdout.write(json);
  if(report.status==="BLOCKED") process.exitCode=2; else if(report.status==="REVIEW") process.exitCode=1;
}

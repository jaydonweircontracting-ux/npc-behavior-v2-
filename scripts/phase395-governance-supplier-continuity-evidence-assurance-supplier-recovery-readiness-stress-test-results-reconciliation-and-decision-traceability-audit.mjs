#!/usr/bin/env node
/**
 * Phase 395 — Stress-Test Results Reconciliation and Decision Traceability
 * Read-only metadata reconciliation. Does not validate the underlying model or evidence.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const finite=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
const date=v=>{if(v===undefined||v===null||v==="")return null;const d=new Date(v);return Number.isFinite(d.getTime())?d:null;};
const add=(issues,severity,code,message,records=[])=>issues.push({severity,code,message,records:[...new Set(records)].sort()});

export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
  const now=date(nowValue);if(!now)throw new TypeError("nowValue must be a valid date");
  const scenarios=Array.isArray(input?.scenarios)?input.scenarios:[];
  const results=Array.isArray(input?.results)?input.results:[];
  const decisions=Array.isArray(input?.decisions)?input.decisions:[];
  const issues=[],scenarioMap=new Map(),resultMap=new Map();
  for(const [i,s0] of scenarios.entries()){
    const s=s0&&typeof s0==="object"?s0:{},id=str(s.id)||`#${i+1}`;
    if(scenarioMap.has(id))add(issues,"BLOCKER","DUPLICATE_SCENARIO_ID","Scenario identifier is duplicated.",[id]);
    else scenarioMap.set(id,s);
    if(!str(s.version))add(issues,"REVIEW","SCENARIO_VERSION_MISSING","Scenario version is missing.",[id]);
    if(!date(s.baselineAt))add(issues,"REVIEW","BASELINE_DATE_MISSING","Scenario baseline date is missing or invalid.",[id]);
  }
  const reconciliations=[];
  for(const [i,r0] of results.entries()){
    const r=r0&&typeof r0==="object"?r0:{},id=str(r.id)||`result-${i+1}`,sid=str(r.scenarioId);
    if(resultMap.has(id))add(issues,"BLOCKER","DUPLICATE_RESULT_ID","Result identifier is duplicated.",[id]);
    else resultMap.set(id,r);
    const scenario=scenarioMap.get(sid);
    if(!scenario)add(issues,"REVIEW","RESULT_SCENARIO_UNKNOWN","Result references an unknown scenario.",[id,sid||"MISSING_SCENARIO_ID"]);
    const expectedVersion=str(r.scenarioVersion),currentVersion=str(scenario?.version);
    if(!expectedVersion)add(issues,"REVIEW","RESULT_VERSION_MISSING","Result does not identify the scenario version used.",[id]);
    else if(currentVersion&&expectedVersion!==currentVersion)
      add(issues,"BLOCKER","RESULT_VERSION_SUPERSEDED","Result uses a scenario version different from the current scenario version.",[id,sid]);
    if(!date(r.executedAt))add(issues,"REVIEW","RESULT_DATE_MISSING","Result execution date is missing or invalid.",[id]);
    if(!str(r.evidenceReference))add(issues,"REVIEW","RESULT_EVIDENCE_MISSING","Result evidence reference is missing.",[id]);
    const expected=finite(r.expectedValue),actual=finite(r.actualValue),tolerance=finite(r.tolerance);
    let variance=null,withinTolerance=null;
    if(expected===null||actual===null)add(issues,"REVIEW","RESULT_VALUE_MISSING","Expected or actual numeric result is missing.",[id]);
    else{
      variance=actual-expected;
      if(tolerance!==null&&tolerance<0)add(issues,"REVIEW","NEGATIVE_TOLERANCE","Result tolerance cannot be negative.",[id]);
      if(tolerance!==null&&tolerance>=0)withinTolerance=Math.abs(variance)<=tolerance;
      if(withinTolerance===false)add(issues,"BLOCKER","RESULT_VARIANCE_EXCEEDS_TOLERANCE","Actual result differs from expected result beyond configured tolerance.",[id]);
    }
    const baseline=finite(r.baselineValue);
    if(baseline===null)add(issues,"REVIEW","BASELINE_VALUE_MISSING","Result baseline value is missing or invalid.",[id]);
    reconciliations.push({id,scenarioId:sid||null,scenarioVersion:expectedVersion||null,
      expectedValue:expected,actualValue:actual,variance,baselineValue:baseline,tolerance,withinTolerance});
  }
  const decisionsSeen=new Set();
  for(const [i,d0] of decisions.entries()){
    const d=d0&&typeof d0==="object"?d0:{},id=str(d.id)||`decision-${i+1}`;
    if(decisionsSeen.has(id))add(issues,"BLOCKER","DUPLICATE_DECISION_ID","Decision identifier is duplicated.",[id]);
    decisionsSeen.add(id);
    const resultId=str(d.resultId),result=resultMap.get(resultId);
    if(!result)add(issues,"REVIEW","DECISION_RESULT_UNLINKED","Decision does not link to a known result.",[id,resultId||"MISSING_RESULT_ID"]);
    if(!str(d.owner))add(issues,"REVIEW","DECISION_OWNER_MISSING","Decision owner is missing.",[id]);
    if(!str(d.rationale))add(issues,"REVIEW","DECISION_RATIONALE_MISSING","Decision rationale is missing.",[id]);
    if(!str(d.approver)||!date(d.approvedAt))add(issues,"REVIEW","DECISION_APPROVAL_INCOMPLETE","Decision approver or approval date is missing.",[id]);
    if(!date(d.decidedAt))add(issues,"REVIEW","DECISION_DATE_MISSING","Decision date is missing or invalid.",[id]);
    if(result&&str(result.scenarioVersion)&&str(d.scenarioVersion)!==str(result.scenarioVersion))
      add(issues,"BLOCKER","DECISION_VERSION_MISMATCH","Decision does not identify the version used by its linked result.",[id,resultId]);
    if(d.superseded===true)add(issues,"REVIEW","DECISION_SUPERSEDED","Decision is marked superseded.",[id]);
    if(!Array.isArray(d.actionIds)||d.actionIds.length===0)add(issues,"REVIEW","FOLLOWUP_ACTIONS_MISSING","Decision has no linked follow-up action identifiers.",[id]);
  }
  const actions=Array.isArray(input?.actions)?input.actions:[];
  for(const [i,a0] of actions.entries()){
    const a=a0&&typeof a0==="object"?a0:{},id=str(a.id)||`action-${i+1}`;
    if(!str(a.decisionId)||!decisionsSeen.has(str(a.decisionId)))
      add(issues,"REVIEW","ACTION_DECISION_UNLINKED","Follow-up action does not link to a known decision.",[id]);
    if(!str(a.owner))add(issues,"REVIEW","ACTION_OWNER_MISSING","Follow-up action owner is missing.",[id]);
    if(!date(a.dueAt))add(issues,"REVIEW","ACTION_DUE_DATE_MISSING","Follow-up action due date is missing or invalid.",[id]);
    else if(date(a.dueAt)<=now&&a.status!=="closed")add(issues,"BLOCKER","FOLLOWUP_ACTION_OVERDUE","Open follow-up action is overdue.",[id]);
    if(a.status==="closed"&&!str(a.closureEvidenceReference))
      add(issues,"REVIEW","ACTION_CLOSURE_EVIDENCE_MISSING","Closed action has no closure evidence reference.",[id]);
  }
  const order={BLOCKER:0,REVIEW:1};
  issues.sort((a,b)=>order[a.severity]-order[b.severity]||a.code.localeCompare(b.code)||a.records.join(",").localeCompare(b.records.join(",")));
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {schemaVersion:1,phase:395,audit:"stress-test-results-reconciliation-and-decision-traceability",
    readOnly:true,mutated:false,evaluatedAt:now.toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
    summary:{scenarioCount:scenarios.length,resultCount:results.length,decisionCount:decisions.length,
      actionCount:actions.length,blockerCount:blockers,reviewCount:issues.length-blockers},
    reconciliations,issues};
}
function selfTest(){
  const input={scenarios:[{id:"S1",version:"2",baselineAt:"2026-12-01"}],
    results:[{id:"R1",scenarioId:"S1",scenarioVersion:"2",executedAt:"2026-12-20",evidenceReference:"evidence://r1",
      expectedValue:100,actualValue:103,baselineValue:90,tolerance:5}],
    decisions:[{id:"D1",resultId:"R1",scenarioVersion:"2",owner:"owner",rationale:"Accept variance",
      approver:"committee",approvedAt:"2026-12-21",decidedAt:"2026-12-21",actionIds:["A1"]}],
    actions:[{id:"A1",decisionId:"D1",owner:"owner",dueAt:"2027-02-01",status:"open"}]};
  const pass=evaluate(input);
  if(pass.status!=="PASS"||pass.reconciliations[0].variance!==3)throw new Error("Valid reconciliation fixture should PASS");
  const blocked=evaluate({...input,results:[{...input.results[0],scenarioVersion:"1",actualValue:120}]});
  if(!blocked.issues.some(x=>x.code==="RESULT_VERSION_SUPERSEDED")||
     !blocked.issues.some(x=>x.code==="RESULT_VARIANCE_EXCEEDS_TOLERANCE"))
    throw new Error("Expected version and variance blockers");
  process.stdout.write("Phase 395 self-test: PASS\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
  const i=process.argv.indexOf("--input");
  if(i<0||!process.argv[i+1]){process.stderr.write("Usage: node audit.mjs --input register.json [--output report.json] [--self-test]\\n");process.exitCode=2;}
  else{
    const input=JSON.parse(fs.readFileSync(process.argv[i+1],"utf8"));
    const report=evaluate(input,process.env.AUDIT_NOW||"2027-01-02T00:00:00.000Z");
    const output=JSON.stringify(report,null,2)+"\\n",o=process.argv.indexOf("--output");
    if(o>=0&&process.argv[o+1])fs.writeFileSync(process.argv[o+1],output);else process.stdout.write(output);
    if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
  }
}

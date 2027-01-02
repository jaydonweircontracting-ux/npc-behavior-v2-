#!/usr/bin/env node
/**
 * Phase 393 — Risk Acceptance Correlation Scenario and Aggregate Stress Testing
 * Deterministic read-only scenario arithmetic over declared metadata and assumptions.
 * Not an actuarial model, probability estimate, or proof of supplier resilience.
 */
import fs from "node:fs";

const str=v=>typeof v==="string"?v.trim():"";
const finite=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
const date=v=>{if(v===undefined||v===null||v==="")return null;const d=new Date(v);return Number.isFinite(d.getTime())?d:null;};
const add=(issues,severity,code,message,records=[])=>issues.push({severity,code,message,records:[...new Set(records)].sort()});

export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
  const now=date(nowValue);if(!now)throw new TypeError("nowValue must be a valid date");
  const acceptances=Array.isArray(input?.acceptances)?input.acceptances:[];
  const scenarios=Array.isArray(input?.scenarios)?input.scenarios:[];
  const issues=[],byId=new Map();
  for(const [i,a0] of acceptances.entries()){
    const a=a0&&typeof a0==="object"?a0:{},id=str(a.id)||`#${i+1}`;
    if(byId.has(id))add(issues,"BLOCKER","DUPLICATE_ACCEPTANCE_ID","Acceptance ID is duplicated.",[id]);
    else byId.set(id,a);
    if(finite(a.exposureValue)===null||a.exposureValue<0)add(issues,"REVIEW","INVALID_BASE_EXPOSURE","Acceptance exposure must be a finite non-negative number.",[id]);
    if(!str(a.currency))add(issues,"REVIEW","MISSING_CURRENCY","Acceptance currency is missing.",[id]);
  }
  const scenarioReports=[];
  const scenarioIds=new Set();
  for(const [i,s0] of scenarios.entries()){
    const s=s0&&typeof s0==="object"?s0:{},sid=str(s.id)||`scenario-${i+1}`;
    if(scenarioIds.has(sid))add(issues,"BLOCKER","DUPLICATE_SCENARIO_ID","Scenario ID is duplicated.",[sid]);
    scenarioIds.add(sid);
    const assumptions=Array.isArray(s.assumptions)?s.assumptions:[];
    const impacts=Array.isArray(s.impacts)?s.impacts:[];
    if(!str(s.owner))add(issues,"REVIEW","SCENARIO_OWNER_MISSING","Scenario owner is missing.",[sid]);
    if(!str(s.description))add(issues,"REVIEW","SCENARIO_DESCRIPTION_MISSING","Scenario description is missing.",[sid]);
    if(!date(s.reviewedAt))add(issues,"REVIEW","SCENARIO_REVIEW_DATE_MISSING","Scenario review date is missing or invalid.",[sid]);
    if(!assumptions.length)add(issues,"REVIEW","SCENARIO_ASSUMPTIONS_MISSING","Scenario has no recorded assumptions.",[sid]);
    if(!str(s.evidenceReference))add(issues,"REVIEW","SCENARIO_EVIDENCE_MISSING","Scenario evidence reference is missing.",[sid]);
    const assumptionsValid=assumptions.every(x=>str(x));
    if(!assumptionsValid)add(issues,"REVIEW","INVALID_SCENARIO_ASSUMPTION","Scenario contains an empty or non-text assumption.",[sid]);
    const seenImpact=new Set(),currencyTotals=new Map(),impactIds=[];
    for(const impact of impacts){
      const aid=str(impact?.acceptanceId),a=byId.get(aid),currency=str(impact?.currency||a?.currency).toUpperCase();
      const multiplier=finite(impact?.stressMultiplier),fixed=finite(impact?.additionalExposure);
      if(!aid||!a){add(issues,"REVIEW","UNKNOWN_ACCEPTANCE_REFERENCE","Scenario impact references an unknown acceptance.",[sid,aid||"MISSING_ID"]);continue;}
      if(seenImpact.has(aid))add(issues,"REVIEW","DUPLICATE_SCENARIO_IMPACT","Acceptance appears more than once in a scenario; totals may double-count it.",[sid,aid]);
      seenImpact.add(aid);impactIds.push(aid);
      const base=finite(a.exposureValue);
      if(!currency)add(issues,"REVIEW","IMPACT_CURRENCY_MISSING","Scenario impact has no currency.",[sid,aid]);
      if(base===null||base<0){add(issues,"REVIEW","IMPACT_BASE_UNAVAILABLE","Cannot calculate stressed exposure without valid base exposure.",[sid,aid]);continue;}
      if((multiplier===null||multiplier<1)&&(fixed===null||fixed<0)){
        add(issues,"REVIEW","INVALID_STRESS_ASSUMPTION","Impact requires a multiplier >= 1 or non-negative additional exposure.",[sid,aid]);continue;
      }
      const stressed=base*(multiplier===null?1:multiplier)+(fixed===null?0:fixed);
      if(!Number.isFinite(stressed)){add(issues,"REVIEW","STRESS_RESULT_NONFINITE","Stress arithmetic produced a non-finite result.",[sid,aid]);continue;}
      const key=currency||"UNSPECIFIED";
      currencyTotals.set(key,(currencyTotals.get(key)||0)+stressed);
    }
    const limits=s.thresholds&&typeof s.thresholds==="object"?s.thresholds:{};
    const totals=[...currencyTotals.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([currency,stressedExposure])=>{
      const threshold=finite(limits[currency]);
      const breached=threshold!==null&&stressedExposure>threshold;
      if(breached)add(issues,"BLOCKER","SCENARIO_THRESHOLD_BREACH",`Scenario stressed exposure exceeds configured ${currency} threshold.`,[sid]);
      return {currency,stressedExposure,threshold,breached};
    });
    const linkedGroups=Array.isArray(s.correlatedDependencyGroups)?s.correlatedDependencyGroups:[];
    for(const group of linkedGroups){
      if(!str(group?.groupId)||!Array.isArray(group?.acceptanceIds)||group.acceptanceIds.length<2)
        add(issues,"REVIEW","CORRELATION_GROUP_INCOMPLETE","Correlated dependency group requires an ID and at least two acceptance IDs.",[sid]);
      const unknown=(group?.acceptanceIds||[]).filter(id=>!byId.has(str(id)));
      if(unknown.length)add(issues,"REVIEW","CORRELATION_GROUP_UNKNOWN_MEMBER","Correlated dependency group contains unknown acceptance IDs.",[sid,...unknown.map(str)]);
      if(!str(group?.evidenceReference))add(issues,"REVIEW","CORRELATION_EVIDENCE_MISSING","Correlated dependency group lacks an evidence reference.",[sid,str(group?.groupId)||"UNNAMED_GROUP"]);
    }
    scenarioReports.push({id:sid,owner:str(s.owner)||null,impactCount:impactIds.length,totals,correlatedGroupCount:linkedGroups.length});
  }
  const order={BLOCKER:0,REVIEW:1};
  issues.sort((a,b)=>order[a.severity]-order[b.severity]||a.code.localeCompare(b.code)||a.records.join(",").localeCompare(b.records.join(",")));
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {schemaVersion:1,phase:393,audit:"risk-acceptance-correlation-scenario-and-aggregate-stress-testing",
    readOnly:true,mutated:false,evaluatedAt:now.toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
    summary:{acceptanceCount:acceptances.length,scenarioCount:scenarios.length,
      blockerCount:blockers,reviewCount:issues.length-blockers},
    scenarioReports,issues};
}

function selfTest(){
  const acceptances=[{id:"A1",exposureValue:100,currency:"CAD"},{id:"A2",exposureValue:50,currency:"CAD"}];
  const scenario={id:"S1",owner:"risk-owner",description:"Shared provider outage",reviewedAt:"2026-12-01",
    evidenceReference:"evidence://scenario-1",assumptions:["Both services unavailable"],
    impacts:[{acceptanceId:"A1",stressMultiplier:2},{acceptanceId:"A2",additionalExposure:25}],
    thresholds:{CAD:300},correlatedDependencyGroups:[{groupId:"provider-x",acceptanceIds:["A1","A2"],evidenceReference:"evidence://provider-x"}]};
  const pass=evaluate({acceptances,scenarios:[scenario]});
  if(pass.status!=="PASS"||pass.scenarioReports[0].totals[0].stressedExposure!==275)throw new Error("Expected deterministic 275 CAD scenario");
  const blocked=evaluate({acceptances,scenarios:[{...scenario,id:"S2",thresholds:{CAD:200}}]});
  if(!blocked.issues.some(x=>x.code==="SCENARIO_THRESHOLD_BREACH"))throw new Error("Expected scenario threshold blocker");
  process.stdout.write("Phase 393 self-test: PASS\\n");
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

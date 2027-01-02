#!/usr/bin/env node
/** Phase 401 — Systemic Risk Treatment Prioritization and Accountability Audit. Read-only. */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const date=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null};
const arr=v=>Array.isArray(v)?v:[];
const add=(issues,severity,code,message,refs=[])=>issues.push({severity,code,message,refs});
export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new TypeError("nowValue must be a valid date");
 const issues=[],risks=arr(input.risks),treatments=arr(input.treatments),dependencies=arr(input.dependencies);
 const riskMap=new Map(),treatmentMap=new Map();
 const policy=input.policy&&typeof input.policy==="object"?input.policy:{};
 const highRisk=Number.isFinite(policy.highResidualRiskScore)?policy.highResidualRiskScore:8;
 const overdueGrace=Math.max(0,Number.isFinite(policy.overdueGraceDays)?policy.overdueGraceDays:0);
 const minReduction=Number.isFinite(policy.minimumResidualRiskReduction)?policy.minimumResidualRiskReduction:1;
 const maxPriority=Number.isInteger(policy.maxPriorityRank)&&policy.maxPriorityRank>0?policy.maxPriorityRank:5;
 for(let i=0;i<risks.length;i++){
  const r=risks[i],id=s(r?.id)||`risk-${i+1}`,score=Number(r?.residualRiskScore);
  if(riskMap.has(id))add(issues,"BLOCKER","DUPLICATE_RISK_ID",`Duplicate risk id ${id}`,[id]);
  if(!Number.isFinite(score)||score<0)add(issues,"REVIEW","INVALID_RESIDUAL_SCORE",`Risk ${id} has no valid non-negative residualRiskScore.`,[id]);
  if(!s(r?.owner))add(issues,"REVIEW","RISK_OWNER_MISSING",`Risk ${id} has no accountable owner.`,[id]);
  riskMap.set(id,{id,score:Number.isFinite(score)?score:null,owner:s(r?.owner),status:s(r?.status)||"unspecified"});
 }
 const dependencyByRisk=new Map();
 const depIds=new Set();
 for(let i=0;i<dependencies.length;i++){
  const d=dependencies[i],id=s(d?.id)||`dependency-${i+1}`,from=s(d?.riskId),to=s(d?.dependsOnRiskId);
  if(depIds.has(id))add(issues,"BLOCKER","DUPLICATE_DEPENDENCY_ID",`Duplicate dependency id ${id}`,[id]);depIds.add(id);
  if(!riskMap.has(from)||!riskMap.has(to))add(issues,"REVIEW","UNKNOWN_RISK_DEPENDENCY",`Dependency ${id} references an unknown risk.`,[id,from,to]);
  if(from===to)add(issues,"REVIEW","SELF_RISK_DEPENDENCY",`Dependency ${id} points to itself.`,[id,from]);
  if(from){if(!dependencyByRisk.has(from))dependencyByRisk.set(from,[]);dependencyByRisk.get(from).push(to);}
 }
 for(let i=0;i<treatments.length;i++){
  const x=treatments[i],id=s(x?.id)||`treatment-${i+1}`,riskId=s(x?.riskId),rank=Number(x?.priorityRank);
  if(treatmentMap.has(id))add(issues,"BLOCKER","DUPLICATE_TREATMENT_ID",`Duplicate treatment id ${id}`,[id]);
  if(!riskMap.has(riskId))add(issues,"REVIEW","TREATMENT_UNKNOWN_RISK",`Treatment ${id} references unknown risk ${riskId}.`,[id,riskId]);
  if(!Number.isInteger(rank)||rank<1||rank>maxPriority)add(issues,"REVIEW","INVALID_PRIORITY_RANK",`Treatment ${id} priorityRank must be an integer from 1 to ${maxPriority}.`,[id]);
  const owner=s(x?.owner),due=date(x?.dueAt),status=s(x?.status).toLowerCase()||"unspecified";
  if(!owner)add(issues,"REVIEW","TREATMENT_OWNER_MISSING",`Treatment ${id} has no accountable owner.`,[id]);
  if(!due)add(issues,"REVIEW","TREATMENT_DUE_DATE_MISSING",`Treatment ${id} has no valid dueAt date.`,[id]);
  const closed=["closed","completed","validated"].includes(status);
  const overdue=!!due&&due+overdueGrace*86400000<now&&!closed;
  if(overdue)add(issues,"REVIEW","TREATMENT_OVERDUE",`Treatment ${id} is overdue and not closed.`,[id]);
  const budget=x?.resourceCommitment;
  const hasResource=budget!==undefined&&budget!==null&&((typeof budget==="number"&&Number.isFinite(budget)&&budget>=0)||(typeof budget==="string"&&budget.trim().length>0));
  if(!hasResource)add(issues,"REVIEW","RESOURCE_COMMITMENT_MISSING",`Treatment ${id} has no valid resource commitment.`,[id]);
  if(typeof budget==="number"&&budget<0)add(issues,"REVIEW","NEGATIVE_RESOURCE_COMMITMENT",`Treatment ${id} has a negative resource commitment.`,[id]);
  const baseline=Number(x?.baselineResidualRiskScore),target=Number(x?.targetResidualRiskScore),actual=Number(x?.actualResidualRiskScore);
  if(Number.isFinite(baseline)&&Number.isFinite(target)){
   if(target>baseline)add(issues,"REVIEW","TARGET_WORSENS_RISK",`Treatment ${id} target residual risk exceeds its baseline.`,[id]);
   if(Number.isFinite(actual)&&actual>baseline)add(issues,"REVIEW","OBSERVED_RISK_NOT_REDUCED",`Treatment ${id} actual residual risk remains above baseline.`,[id]);
   if(Number.isFinite(actual)&&Number.isFinite(target)&&actual>target)add(issues,"REVIEW","RISK_REDUCTION_TARGET_NOT_MET",`Treatment ${id} actual residual risk exceeds its target.`,[id]);
   if(Number.isFinite(actual)&&baseline-actual<minReduction)add(issues,"REVIEW","INSUFFICIENT_RISK_REDUCTION",`Treatment ${id} achieved less than the configured minimum reduction of ${minReduction}.`,[id]);
  }else if(closed)add(issues,"REVIEW","CLOSED_WITHOUT_RISK_MEASURES",`Closed treatment ${id} lacks numeric baseline and target residual-risk measures.`,[id]);
  if(closed&&!date(x?.validatedAt))add(issues,"REVIEW","CLOSED_TREATMENT_NOT_VALIDATED",`Closed treatment ${id} has no validation date.`,[id]);
  if(date(x?.validatedAt)&&date(x?.validatedAt)>now)add(issues,"REVIEW","FUTURE_TREATMENT_VALIDATION",`Treatment ${id} has a future validation date.`,[id]);
  const evidence=arr(x?.validationEvidence).filter(v=>s(v));
  if(closed&&!evidence.length)add(issues,"REVIEW","TREATMENT_VALIDATION_EVIDENCE_MISSING",`Closed treatment ${id} has no validation evidence reference.`,[id]);
  const risk=riskMap.get(riskId);
  if(risk?.score!==null&&risk?.score!==undefined&&risk.score>=highRisk&&Number.isInteger(rank)&&rank>Math.ceil(maxPriority/2))
   add(issues,"REVIEW","HIGH_RISK_PRIORITY_MISMATCH",`High residual-risk item ${riskId} has a relatively low treatment priority (rank ${rank}).`,[id,riskId]);
  if(risk?.owner&&owner&&risk.owner!==owner&&!s(x?.handoffReference))
   add(issues,"REVIEW","OWNER_HANDOFF_UNDOCUMENTED",`Treatment ${id} owner differs from risk owner without a handoff reference.`,[id,riskId]);
  const row={id,riskId:riskId||null,priorityRank:Number.isInteger(rank)?rank:null,owner:owner||null,status,
   dueAt:due?new Date(due).toISOString():null,overdue,resourceCommitment:budget??null,
   baselineResidualRiskScore:Number.isFinite(baseline)?baseline:null,targetResidualRiskScore:Number.isFinite(target)?target:null,
   actualResidualRiskScore:Number.isFinite(actual)?actual:null,validationEvidenceCount:evidence.length};
  treatmentMap.set(id,row);
 }
 const byRisk=new Map();
 for(const x of treatmentMap.values()){if(!byRisk.has(x.riskId))byRisk.set(x.riskId,[]);byRisk.get(x.riskId).push(x);}
 const coverage=[...riskMap.values()].map(r=>{
  const linked=byRisk.get(r.id)||[];
  return {riskId:r.id,residualRiskScore:r.score,treatmentIds:linked.map(x=>x.id),
   treatmentCount:linked.length,hasOpenTreatment:linked.some(x=>!["closed","completed","validated","cancelled"].includes(x.status)),
   dependencies:dependencyByRisk.get(r.id)||[]};
 });
 for(const r of coverage)if(r.residualRiskScore!==null&&r.residualRiskScore>=highRisk&&!r.treatmentCount)
  add(issues,"REVIEW","HIGH_RISK_WITHOUT_TREATMENT",`High residual-risk item ${r.riskId} has no linked treatment.`,[r.riskId]);
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:401,audit:"systemic-risk-treatment-prioritization-and-accountability",readOnly:true,mutated:false,
  evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
  summary:{risks:riskMap.size,treatments:treatmentMap.size,overdueTreatments:[...treatmentMap.values()].filter(x=>x.overdue).length,
   highRiskWithoutTreatment:coverage.filter(x=>x.residualRiskScore!==null&&x.residualRiskScore>=highRisk&&!x.treatmentCount).length,
   treatmentPriorityMismatches:issues.filter(x=>x.code==="HIGH_RISK_PRIORITY_MISMATCH").length,
   riskReductionTargetsNotMet:issues.filter(x=>x.code==="RISK_REDUCTION_TARGET_NOT_MET").length},
  riskTreatmentCoverage:coverage,treatments:[...treatmentMap.values()]};
}
function selfTest(){
 const f={risks:[{id:"R1",owner:"risk-owner",residualRiskScore:9}],treatments:[{id:"T1",riskId:"R1",priorityRank:1,owner:"risk-owner",dueAt:"2027-02-01T00:00:00Z",status:"in_progress",resourceCommitment:"2 staff-weeks",baselineResidualRiskScore:9,targetResidualRiskScore:4,actualResidualRiskScore:5}]};
 const x=evaluate(f),y=evaluate(f);
 if(JSON.stringify(x)!==JSON.stringify(y)||x.mutated!==false||x.summary.risks!==1)throw Error("Phase 401 self-test failed");
 console.log("Phase 401 self-test: PASS");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href){
 const args=process.argv.slice(2),i=args.indexOf("--input");
 if(i<0||!args[i+1]){console.error("Usage: node phase401...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
 const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";
 if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}

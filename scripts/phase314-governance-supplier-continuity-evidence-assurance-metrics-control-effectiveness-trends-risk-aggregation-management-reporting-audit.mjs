#!/usr/bin/env node
/**
 * Phase 314 — Evidence assurance metrics, control trends and risk aggregation.
 * Deterministic, local, read-only register audit.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const n=v=>Number(v);
const dt=v=>s(v)?Date.parse(v):NaN;
const add=(a,code,severity,message,id)=>a.push({code,severity,message,...(id?{recordId:id}:{})});
const map=items=>new Map(items.filter(x=>s(x?.id)).map(x=>[s(x.id),x]));

export function evaluate(input={},nowValue=Date.now()){
 const issues=[];
 const definitions=arr(input.metricDefinitions),observations=arr(input.metricObservations);
 const controls=arr(input.controlAssessments),risks=arr(input.riskRegister);
 const periods=arr(input.reportingPeriods),reports=arr(input.managementReports);
 const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 const groups={metricDefinitions:definitions,metricObservations:observations,controlAssessments:controls,riskRegister:risks,reportingPeriods:periods,managementReports:reports};
 for(const [name,items] of Object.entries(groups)){
  const seen=new Set();
  for(const x of items){const id=s(x?.id);if(!id)add(issues,"MISSING_ID","ERROR",name+" record has no id");else if(seen.has(id))add(issues,"DUPLICATE_ID","ERROR",name+" contains duplicate id",id);else seen.add(id);}
 }
 const defs=map(definitions),ctrls=map(controls),riskMap=map(risks),periodMap=map(periods);
 for(const d of definitions){
  if(!s(d?.id))continue;
  if(!s(d?.name)||!s(d?.unit)||!["higher","lower","boolean"].includes(s(d?.direction).toLowerCase()))
   add(issues,"METRIC_DEFINITION_INCOMPLETE","ERROR","Metric requires name, unit and supported direction",d.id);
  if(d?.target!==undefined&&!Number.isFinite(n(d.target)))add(issues,"METRIC_TARGET_INVALID","ERROR","Metric target must be numeric",d.id);
 }
 for(const o of observations){
  if(!s(o?.id))continue;
  if(!defs.has(s(o?.metricId)))add(issues,"OBSERVATION_METRIC_UNLINKED","ERROR","Observation references unknown metric",o.id);
  if(!periodMap.has(s(o?.periodId)))add(issues,"OBSERVATION_PERIOD_UNLINKED","ERROR","Observation references unknown reporting period",o.id);
  if(!Number.isFinite(n(o?.value))||!dt(o?.measuredAt))add(issues,"OBSERVATION_VALUE_INVALID","ERROR","Observation requires numeric value and valid measurement timestamp",o.id);
  if(!s(o?.sourceReference))add(issues,"OBSERVATION_SOURCE_MISSING","ERROR","Observation requires a source evidence reference",o.id);
 }
 for(const p of periods){
  if(!s(p?.id))continue;
  const start=dt(p?.startsAt),end=dt(p?.endsAt);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)
   add(issues,"REPORTING_PERIOD_INVALID","ERROR","Reporting period requires valid ordered start and end dates",p.id);
  if(s(p?.status).toLowerCase()==="closed"&&!dt(p?.closedAt))
   add(issues,"PERIOD_CLOSURE_DATE_MISSING","ERROR","Closed reporting period requires closure timestamp",p.id);
 }
 for(const c of controls){
  if(!s(c?.id))continue;
  if(!s(c?.controlId)||!s(c?.periodId)||!periodMap.has(s(c?.periodId)))
   add(issues,"CONTROL_ASSESSMENT_LINK_MISSING","ERROR","Control assessment requires control identifier and valid reporting period",c.id);
  if(!["effective","partially_effective","ineffective","not_tested"].includes(s(c?.result).toLowerCase()))
   add(issues,"CONTROL_RESULT_INVALID","ERROR","Control result is unsupported or missing",c.id);
  if(!s(c?.assessor)||!dt(c?.assessedAt)||!s(c?.evidenceReference))
   add(issues,"CONTROL_ASSESSMENT_EVIDENCE_MISSING","ERROR","Control assessment requires assessor, date and evidence reference",c.id);
  if(s(c?.result).toLowerCase()==="effective"&&c?.testPassed!==true)
   add(issues,"EFFECTIVE_CONTROL_WITHOUT_PASS","ERROR","Control marked effective without an explicit passing test",c.id);
 }
 for(const r of risks){
  if(!s(r?.id))continue;
  const inherent=n(r?.inherentScore),residual=n(r?.residualScore);
  if(!s(r?.owner)||!s(r?.status)||!s(r?.category))
   add(issues,"RISK_REGISTER_INCOMPLETE","ERROR","Risk requires owner, status and category",r.id);
  if(!Number.isFinite(inherent)||!Number.isFinite(residual)||inherent<1||inherent>25||residual<1||residual>25)
   add(issues,"RISK_SCORE_INVALID","ERROR","Inherent and residual scores must be numeric values from 1 to 25",r.id);
  if(!s(r?.treatment)||!s(r?.reviewedAt)||!dt(r?.reviewedAt))
   add(issues,"RISK_TREATMENT_REVIEW_MISSING","ERROR","Risk requires treatment and valid review date",r.id);
  if(s(r?.status).toLowerCase()==="closed"&&(!s(r?.closureEvidenceReference)||!dt(r?.closedAt)))
   add(issues,"RISK_CLOSURE_UNPROVEN","ERROR","Closed risk requires closure date and evidence",r.id);
  if(dt(r?.nextReviewAt)&&dt(r.nextReviewAt)<now&&!["closed","accepted"].includes(s(r?.status).toLowerCase()))
   add(issues,"RISK_REVIEW_OVERDUE","WARNING","Open risk review date is overdue",r.id);
 }
 for(const report of reports){
  if(!s(report?.id))continue;
  if(!periodMap.has(s(report?.periodId)))add(issues,"REPORT_PERIOD_UNLINKED","ERROR","Management report references unknown period",report.id);
  if(!s(report?.preparedBy)||!dt(report?.preparedAt)||!s(report?.audience))
   add(issues,"MANAGEMENT_REPORT_METADATA_MISSING","ERROR","Report requires preparer, timestamp and audience",report.id);
  if(!s(report?.metricsSnapshotReference)||!s(report?.riskSummaryReference)||!s(report?.controlSummaryReference))
   add(issues,"MANAGEMENT_REPORT_EVIDENCE_MISSING","ERROR","Report requires metric, risk and control summary references",report.id);
  if(s(report?.status).toLowerCase()==="approved"&&(!s(report?.approvedBy)||!dt(report?.approvedAt)))
   add(issues,"REPORT_APPROVAL_UNPROVEN","ERROR","Approved report requires approver and approval timestamp",report.id);
 }
 // Trend consistency: a metric may have at most one observation per metric and period.
 const seenPairs=new Set();
 for(const o of observations){
  const key=s(o?.metricId)+"::"+s(o?.periodId);
  if(s(o?.metricId)&&s(o?.periodId)&&seenPairs.has(key))
   add(issues,"DUPLICATE_METRIC_PERIOD","ERROR","More than one observation exists for the same metric and period",o.id);
  seenPairs.add(key);
 }
 // Cross-register references from risk/control assessments are explicit and resolvable where supplied.
 for(const c of controls){
  if(c?.riskId&&!riskMap.has(s(c.riskId)))add(issues,"CONTROL_RISK_UNLINKED","ERROR","Control assessment references unknown risk",c.id);
 }
 const metricSummary=definitions.map(d=>{
  const rows=observations.filter(o=>s(o?.metricId)===s(d?.id)&&Number.isFinite(n(o?.value)));
  const sorted=rows.slice().sort((a,b)=>(dt(a.measuredAt)||0)-(dt(b.measuredAt)||0));
  const first=sorted[0],last=sorted[sorted.length-1];
  const target=n(d?.target),value=last?n(last.value):null;
  const direction=s(d?.direction).toLowerCase();
  const targetMet=last&&Number.isFinite(target)?(direction==="higher"?value>=target:direction==="lower"?value<=target:direction==="boolean"?value===1:null):null;
  return {metricId:s(d?.id),name:s(d?.name),observations:rows.length,latestValue:value,
   change:first&&last?value-n(first.value):null,targetMet};
 });
 const effective=controls.filter(c=>s(c?.result).toLowerCase()==="effective").length;
 const partially=controls.filter(c=>s(c?.result).toLowerCase()==="partially_effective").length;
 const ineffective=controls.filter(c=>s(c?.result).toLowerCase()==="ineffective").length;
 const tested=effective+partially+ineffective;
 const riskScores=risks.map(r=>n(r?.residualScore)).filter(x=>Number.isFinite(x));
 const errors=issues.filter(x=>x.severity==="ERROR").length,warnings=issues.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":warnings?"REVIEW":"PASS",issues,
 summary:{registerCounts:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])),metrics:metricSummary,
 controlEffectiveness:{tested, effective, partiallyEffective:partially, ineffective, effectiveRate:tested?effective/tested:null},
 riskAggregation:{scoredRisks:riskScores.length,totalResidualScore:riskScores.reduce((a,b)=>a+b,0),maximumResidualScore:riskScores.length?Math.max(...riskScores):null},
 errors,warnings}};
}
function selfTest(){
 const ok=evaluate({metricDefinitions:[{id:"m",name:"backup success",unit:"percent",direction:"higher",target:95}],
 reportingPeriods:[{id:"p",startsAt:"2026-12-01",endsAt:"2026-12-31",status:"open"}],
 metricObservations:[{id:"o",metricId:"m",periodId:"p",value:98,measuredAt:"2026-12-10",sourceReference:"dashboard-export"}],
 controlAssessments:[{id:"c",controlId:"backup-control",periodId:"p",result:"effective",assessor:"reviewer",assessedAt:"2026-12-10",evidenceReference:"test-1",testPassed:true}],
 riskRegister:[{id:"r",owner:"ops",status:"open",category:"availability",inherentScore:20,residualScore:8,treatment:"redundant copies",reviewedAt:"2026-12-10",nextReviewAt:"2027-02-01"}],
 managementReports:[{id:"mr",periodId:"p",preparedBy:"analyst",preparedAt:"2026-12-11",audience:"committee",metricsSnapshotReference:"m1",riskSummaryReference:"r1",controlSummaryReference:"c1",status:"draft"}]
 },Date.parse("2026-12-15"));
 if(ok.status!=="PASS"||ok.summary.metrics[0].targetMet!==true)throw new Error("Expected valid reporting fixture to PASS");
 const bad=evaluate({controlAssessments:[{id:"c",result:"effective"}]},Date.parse("2026-12-15"));
 if(bad.status!=="BLOCKED")throw new Error("Expected incomplete control assessment to BLOCK");
 return {status:"PASS",assertions:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;},input=get("--input"),output=get("--output");
 if(!input)throw new Error("Usage: node phase314-...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(input,"utf8"))),json=JSON.stringify(report,null,2)+"\n";
 if(output)fs.writeFileSync(output,json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main(process.argv.slice(2));

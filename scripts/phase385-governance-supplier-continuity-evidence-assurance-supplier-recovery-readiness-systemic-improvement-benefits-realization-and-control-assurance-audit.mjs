#!/usr/bin/env node
/**
 * Phase 385 — Systemic Improvement Benefits Realization and Control Assurance
 * Deterministic, read-only metadata audit. Does not modify source registers.
 */
import fs from "node:fs";
const list=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"?v.trim():"";
const ts=v=>v==null||v===""?NaN:Date.parse(v);
const add=(issues,severity,code,id,message)=>issues.push({severity,code,recordId:id||null,message});

export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue); if(!Number.isFinite(now))throw new Error("Invalid audit clock");
 const issues=[], benefits=list(input?.benefits), controls=list(input?.controlAssurance), outcomes=list(input?.outcomes);
 const benefitIds=new Set(), controlIds=new Set(), outcomeIds=new Set();
 for(const b of benefits){
  const id=str(b?.id);
  if(!id||benefitIds.has(id))add(issues,"BLOCKER","BENEFIT_ID_MISSING_OR_DUPLICATE",id,"Benefit record ID is missing or duplicated.");
  benefitIds.add(id);
  if(!str(b?.improvementId))add(issues,"REVIEW","IMPROVEMENT_LINK_MISSING",id,"Benefit is not linked to a systemic improvement.");
  if(!str(b?.owner))add(issues,"BLOCKER","BENEFIT_OWNER_MISSING",id,"No accountable benefit owner is recorded.");
  if(!str(b?.metric))add(issues,"REVIEW","BENEFIT_METRIC_MISSING",id,"Benefit metric is not defined.");
  const baseline=Number(b?.baseline), target=Number(b?.target), actual=Number(b?.actual);
  if(!Number.isFinite(baseline)||!Number.isFinite(target))add(issues,"REVIEW","BASELINE_OR_TARGET_INVALID",id,"Numeric baseline and target are required for comparison.");
  if(!Number.isFinite(actual))add(issues,"REVIEW","ACTUAL_OUTCOME_MISSING",id,"Actual outcome measurement is missing or non-numeric.");
  if(Number.isFinite(actual)&&Number.isFinite(target)&&b?.direction==="lower-is-better"&&actual>target)add(issues,"REVIEW","TARGET_NOT_MET",id,"Actual result exceeds the lower-is-better target.");
  if(Number.isFinite(actual)&&Number.isFinite(target)&&b?.direction==="higher-is-better"&&actual<target)add(issues,"REVIEW","TARGET_NOT_MET",id,"Actual result is below the higher-is-better target.");
  if(!["lower-is-better","higher-is-better","informational"].includes(b?.direction))add(issues,"REVIEW","METRIC_DIRECTION_INVALID",id,"Metric direction must be explicitly declared.");
  if(!ts(b?.measuredAt)||!Number.isFinite(ts(b?.measuredAt)))add(issues,"REVIEW","MEASUREMENT_DATE_INVALID",id,"Benefit measurement date is missing or invalid.");
  if(!str(b?.measurementEvidenceRef))add(issues,"REVIEW","MEASUREMENT_EVIDENCE_MISSING",id,"No evidence reference supports the measured outcome.");
  if(b?.status==="realized"&&(!str(b?.validatedBy)||!ts(b?.validatedAt)||!Number.isFinite(ts(b?.validatedAt))))add(issues,"BLOCKER","BENEFIT_VALIDATION_INCOMPLETE",id,"Realized benefit lacks validator identity or valid validation date.");
  if(b?.status==="realized"&&!str(b?.independentValidationRef))add(issues,"REVIEW","INDEPENDENT_VALIDATION_MISSING",id,"No independent validation reference is recorded.");
  if(b?.unintendedConsequencesAssessed!==true)add(issues,"REVIEW","UNINTENDED_CONSEQUENCES_NOT_ASSESSED",id,"No assessment of unintended consequences is declared.");
  if(b?.sustained===true&&(!Number.isInteger(Number(b?.sustainmentObservations))||Number(b.sustainmentObservations)<2))add(issues,"REVIEW","SUSTAINMENT_OBSERVATIONS_INSUFFICIENT",id,"Sustained status requires at least two recorded observations.");
 }
 for(const c of controls){
  const id=str(c?.id);
  if(!id||controlIds.has(id))add(issues,"BLOCKER","CONTROL_ASSURANCE_ID_INVALID",id,"Control assurance ID is missing or duplicated.");
  controlIds.add(id);
  if(!str(c?.controlId))add(issues,"REVIEW","CONTROL_ID_MISSING",id,"Assurance record does not identify the control.");
  if(!str(c?.owner))add(issues,"BLOCKER","CONTROL_OWNER_MISSING",id,"Control assurance owner is missing.");
  if(!ts(c?.testedAt)||!Number.isFinite(ts(c?.testedAt)))add(issues,"REVIEW","CONTROL_TEST_DATE_INVALID",id,"Control test date is missing or invalid.");
  if(!["effective","ineffective","inconclusive"].includes(c?.result))add(issues,"REVIEW","CONTROL_TEST_RESULT_INVALID",id,"Control test result is not classified.");
  if(!str(c?.testEvidenceRef))add(issues,"REVIEW","CONTROL_TEST_EVIDENCE_MISSING",id,"Control test evidence reference is missing.");
  if(c?.result==="ineffective"&&c?.remediationLinked!==true)add(issues,"BLOCKER","INEFFECTIVE_CONTROL_WITHOUT_REMEDIATION",id,"Ineffective control has no linked remediation.");
 }
 for(const o of outcomes){
  const id=str(o?.id);
  if(!id||outcomeIds.has(id))add(issues,"BLOCKER","OUTCOME_ID_INVALID",id,"Outcome record ID is missing or duplicated.");
  outcomeIds.add(id);
  if(!benefitIds.has(str(o?.benefitId)))add(issues,"REVIEW","OUTCOME_BENEFIT_UNKNOWN",id,"Outcome references an unknown benefit record.");
  if(!ts(o?.observedAt)||!Number.isFinite(ts(o?.observedAt)))add(issues,"REVIEW","OUTCOME_DATE_INVALID",id,"Outcome observation date is missing or invalid.");
  if(!str(o?.evidenceRef))add(issues,"REVIEW","OUTCOME_EVIDENCE_MISSING",id,"Outcome evidence reference is missing.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:385,audit:"systemic-improvement-benefits-realization-and-control-assurance",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{benefits:benefits.length,controlAssuranceRecords:controls.length,outcomes:outcomes.length,blockers,reviews:issues.length-blockers},limitations:["Evaluates supplied register metadata and numeric values only.","Does not authenticate evidence, independently test controls, verify causal attribution, or establish that benefits are sustained in operation."]};
}
function selfTest(){
 const clean=evaluate({});if(clean.status!=="PASS"||clean.mutated!==false)throw new Error("empty input test failed");
 const bad=evaluate({benefits:[{id:"B1",status:"realized",direction:"lower-is-better",baseline:10,target:5,actual:8}],controlAssurance:[{id:"C1",result:"ineffective"}],outcomes:[{id:"O1",benefitId:"UNKNOWN"}]});
 for(const code of ["TARGET_NOT_MET","BENEFIT_VALIDATION_INCOMPLETE","INEFFECTIVE_CONTROL_WITHOUT_REMEDIATION","OUTCOME_BENEFIT_UNKNOWN"])if(!bad.issues.some(x=>x.code===code))throw new Error("Missing expected finding "+code);
 return {passed:2};
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
 const args=process.argv.slice(2);if(args.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");process.exit(0);}
 const at=args.indexOf("--input");if(at<0||!args[at+1]){console.error("Usage: node phase385-...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
 const report=evaluate(JSON.parse(fs.readFileSync(args[at+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",oa=args.indexOf("--output");
 if(oa>=0&&args[oa+1])fs.writeFileSync(args[oa+1],out);else process.stdout.write(out);
 process.exit(report.status==="BLOCKED"?2:report.status==="REVIEW"?1:0);
}

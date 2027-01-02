#!/usr/bin/env node
/**
 * Phase 394 — Risk Scenario Assumption Validation and Stress-Test Governance
 * Read-only metadata validation; does not validate real-world truth or predict losses.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const finite=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
const date=v=>{if(v===undefined||v===null||v==="")return null;const d=new Date(v);return Number.isFinite(d.getTime())?d:null;};
const add=(issues,severity,code,message,records=[])=>issues.push({severity,code,message,records:[...new Set(records)].sort()});

export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
  const now=date(nowValue);if(!now)throw new TypeError("nowValue must be a valid date");
  const scenarios=Array.isArray(input?.scenarios)?input.scenarios:[];
  const issues=[],reports=[],seen=new Set();
  for(const [i,s0] of scenarios.entries()){
    const s=s0&&typeof s0==="object"?s0:{},id=str(s.id)||`#${i+1}`;
    if(seen.has(id))add(issues,"BLOCKER","DUPLICATE_SCENARIO_ID","Scenario identifier is duplicated.",[id]);
    seen.add(id);
    if(!str(s.owner))add(issues,"REVIEW","OWNER_MISSING","Scenario owner is missing.",[id]);
    if(!str(s.approver))add(issues,"REVIEW","APPROVER_MISSING","Scenario approver is missing.",[id]);
    if(!date(s.approvedAt))add(issues,"REVIEW","APPROVAL_DATE_INVALID","Approval date is missing or invalid.",[id]);
    if(!str(s.rationale))add(issues,"REVIEW","RATIONALE_MISSING","Scenario rationale is missing.",[id]);
    const version=str(s.version);
    if(!version)add(issues,"REVIEW","VERSION_MISSING","Scenario version is not recorded.",[id]);
    const assumptions=Array.isArray(s.assumptions)?s.assumptions:[];
    if(!assumptions.length)add(issues,"REVIEW","ASSUMPTIONS_MISSING","No assumptions are recorded.",[id]);
    const assumptionIds=new Set();
    for(const a of assumptions){
      const aid=str(a?.id)||"UNIDENTIFIED_ASSUMPTION";
      if(assumptionIds.has(aid))add(issues,"BLOCKER","DUPLICATE_ASSUMPTION_ID","Assumption identifier is duplicated.",[id,aid]);
      assumptionIds.add(aid);
      if(!str(a?.statement))add(issues,"REVIEW","ASSUMPTION_STATEMENT_MISSING","Assumption statement is missing.",[id,aid]);
      if(!str(a?.sourceReference))add(issues,"REVIEW","ASSUMPTION_SOURCE_MISSING","Assumption source reference is missing.",[id,aid]);
      if(!str(a?.sourceOwner))add(issues,"REVIEW","ASSUMPTION_SOURCE_OWNER_MISSING","Source owner is missing.",[id,aid]);
      const observed=date(a?.observedAt);
      if(!observed)add(issues,"REVIEW","ASSUMPTION_RECENCY_UNKNOWN","Assumption observation date is missing or invalid.",[id,aid]);
      else if(observed>now)add(issues,"REVIEW","ASSUMPTION_DATE_IN_FUTURE","Assumption observation date is in the future.",[id,aid]);
      if(!str(a?.qualityRating))add(issues,"REVIEW","SOURCE_QUALITY_UNRATED","Source quality rating is not recorded.",[id,aid]);
      if(a?.confidence!==undefined&&(finite(a.confidence)===null||a.confidence<0||a.confidence>1))
        add(issues,"REVIEW","CONFIDENCE_OUT_OF_RANGE","Confidence must be numeric in the inclusive range 0 to 1.",[id,aid]);
      if(a?.precision!==undefined&&(finite(a.precision)===null||a.precision<0))
        add(issues,"REVIEW","PRECISION_INVALID","Precision metadata must be a non-negative finite number.",[id,aid]);
    }
    const ranges=Array.isArray(s.sensitivityRanges)?s.sensitivityRanges:[];
    if(!ranges.length)add(issues,"REVIEW","SENSITIVITY_RANGE_MISSING","No sensitivity ranges are recorded.",[id]);
    for(const r of ranges){
      const rid=str(r?.id)||"UNIDENTIFIED_RANGE",low=finite(r?.minimum),high=finite(r?.maximum);
      if(low===null||high===null||low>high)add(issues,"REVIEW","SENSITIVITY_RANGE_INVALID","Sensitivity range requires finite minimum and maximum with minimum <= maximum.",[id,rid]);
      if(!str(r?.unit))add(issues,"REVIEW","SENSITIVITY_UNIT_MISSING","Sensitivity range unit is missing.",[id,rid]);
      if(!str(r?.basis))add(issues,"REVIEW","SENSITIVITY_BASIS_MISSING","Sensitivity range basis or rationale is missing.",[id,rid]);
    }
    const reviews=Array.isArray(s.independentReviews)?s.independentReviews:[];
    if(!reviews.length)add(issues,"REVIEW","INDEPENDENT_REVIEW_MISSING","No independent review record is supplied.",[id]);
    for(const review of reviews){
      const reviewer=str(review?.reviewer),reviewed=date(review?.reviewedAt);
      if(!reviewer)add(issues,"REVIEW","REVIEWER_MISSING","Independent reviewer is missing.",[id]);
      if(reviewer&&reviewer===str(s.owner))add(issues,"BLOCKER","REVIEWER_NOT_INDEPENDENT","Scenario owner is also listed as independent reviewer.",[id,reviewer]);
      if(!reviewed)add(issues,"REVIEW","REVIEW_DATE_MISSING","Independent review date is missing or invalid.",[id]);
      if(!str(review?.challengeOutcome))add(issues,"REVIEW","CHALLENGE_OUTCOME_MISSING","Review challenge outcome is not recorded.",[id]);
    }
    const changes=Array.isArray(s.changes)?s.changes:[];
    for(const change of changes){
      const cid=str(change?.id)||"UNIDENTIFIED_CHANGE";
      if(!str(change?.description))add(issues,"REVIEW","CHANGE_DESCRIPTION_MISSING","Scenario change description is missing.",[id,cid]);
      if(!date(change?.changedAt))add(issues,"REVIEW","CHANGE_DATE_MISSING","Scenario change date is missing or invalid.",[id,cid]);
      if(change?.material===true&&!str(change?.reapprovalReference))
        add(issues,"BLOCKER","MATERIAL_CHANGE_NOT_REAPPROVED","Material scenario change has no reapproval reference.",[id,cid]);
      if(change?.material===true&&!str(change?.revalidationReference))
        add(issues,"REVIEW","MATERIAL_CHANGE_NOT_REVALIDATED","Material scenario change has no revalidation reference.",[id,cid]);
    }
    const trigger=date(s.nextRevalidationAt);
    if(!trigger)add(issues,"REVIEW","REVALIDATION_TRIGGER_MISSING","Next revalidation date is missing or invalid.",[id]);
    else if(trigger<=now)add(issues,"BLOCKER","REVALIDATION_OVERDUE","Scenario revalidation date has passed.",[id]);
    reports.push({id,version:version||null,assumptionCount:assumptions.length,sensitivityRangeCount:ranges.length,
      independentReviewCount:reviews.length,changeCount:changes.length,nextRevalidationAt:trigger?trigger.toISOString():null});
  }
  const order={BLOCKER:0,REVIEW:1};
  issues.sort((a,b)=>order[a.severity]-order[b.severity]||a.code.localeCompare(b.code)||a.records.join(",").localeCompare(b.records.join(",")));
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {schemaVersion:1,phase:394,audit:"risk-scenario-assumption-validation-and-stress-test-governance",
    readOnly:true,mutated:false,evaluatedAt:now.toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
    summary:{scenarioCount:scenarios.length,blockerCount:blockers,reviewCount:issues.length-blockers},scenarioReports:reports,issues};
}
function selfTest(){
  const good={id:"SC-1",owner:"risk-owner",approver:"risk-committee",approvedAt:"2026-12-01",rationale:"Supplier outage stress",
    version:"2.0",assumptions:[{id:"A1",statement:"Provider unavailable",sourceReference:"evidence://1",sourceOwner:"vendor",observedAt:"2026-12-01",qualityRating:"high",confidence:0.8,precision:0.1}],
    sensitivityRanges:[{id:"R1",minimum:1,maximum:2,unit:"multiplier",basis:"Historical scenario"}],
    independentReviews:[{reviewer:"independent-audit",reviewedAt:"2026-12-15",challengeOutcome:"accepted with caveat"}],
    changes:[],nextRevalidationAt:"2027-03-01"};
  const pass=evaluate({scenarios:[good]});
  if(pass.status!=="PASS")throw new Error("Complete scenario fixture should PASS");
  const bad=evaluate({scenarios:[{...good,id:"SC-2",owner:"same",independentReviews:[{reviewer:"same",reviewedAt:"2026-12-15",challengeOutcome:"none"}],changes:[{id:"C1",description:"Changed dependency",changedAt:"2026-12-20",material:true}],nextRevalidationAt:"2026-12-31"}]});
  for(const code of ["REVIEWER_NOT_INDEPENDENT","MATERIAL_CHANGE_NOT_REAPPROVED","REVALIDATION_OVERDUE"])
    if(!bad.issues.some(x=>x.code===code))throw new Error("Expected issue "+code);
  process.stdout.write("Phase 394 self-test: PASS\\n");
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

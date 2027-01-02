#!/usr/bin/env node
/**
 * Phase 335 — Supplier exit strategy, service/data portability,
 * transition execution, and termination assurance audit.
 * Deterministic, read-only register assessment.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const has=v=>typeof v==="string"&&v.trim().length>0;
const dt=v=>has(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;

export function evaluate(input, nowValue="2027-01-02T00:00:00.000Z") {
  const now=Date.parse(nowValue);
  if(!Number.isFinite(now)) throw new TypeError("nowValue must be a valid date");
  const exits=arr(input?.exitPlans), issues=[];
  const add=(severity,code,id,message)=>issues.push({severity,code,exitPlanId:id??null,message});
  if(!Array.isArray(input?.exitPlans)) add("BLOCKER","EXIT_PLAN_REGISTER_MISSING",null,"exitPlans must be an array.");
  const seen=new Set();
  for(const [i,p] of exits.entries()) {
    if(!p||typeof p!=="object"||Array.isArray(p)){add("BLOCKER","INVALID_EXIT_PLAN",null,`exitPlans[${i}] must be an object.`);continue;}
    const id=has(p.exitPlanId)?p.exitPlanId:null;
    if(!id)add("BLOCKER","EXIT_PLAN_ID_MISSING",null,`exitPlans[${i}] has no exitPlanId.`);
    else if(seen.has(id))add("BLOCKER","DUPLICATE_EXIT_PLAN_ID",id,"exitPlanId must be unique.");
    else seen.add(id);
    if(!has(p.supplierId))add("BLOCKER","SUPPLIER_LINK_MISSING",id,"Exit plan is not linked to a supplier.");
    if(!has(p.contractId))add("REVIEW","CONTRACT_LINK_MISSING",id,"Contract reference is missing.");
    if(!has(p.exitTrigger))add("REVIEW","EXIT_TRIGGER_UNDEFINED",id,"Exit trigger or decision authority is not documented.");
    if(!has(p.exitStrategyEvidenceId))add("REVIEW","EXIT_STRATEGY_EVIDENCE_MISSING",id,"No approved exit strategy evidence is referenced.");
    if(p.portabilityRequired===true) {
      for(const field of ["dataExportEvidenceId","dataFormat","assetReturnEvidenceId"]) if(!has(p[field]))
        add("REVIEW",`PORTABILITY_${field.toUpperCase()}_MISSING`,id,`${field} is required for the documented portability scope.`);
    } else if(p.portabilityRequired!==false) add("REVIEW","PORTABILITY_SCOPE_UNSET",id,"portabilityRequired must be explicitly true or false.");
    if(p.serviceTransitionRequired===true) {
      if(!has(p.transitionPlanId))add("REVIEW","TRANSITION_PLAN_MISSING",id,"Service transition plan is not referenced.");
      if(!has(p.receivingPartyId))add("REVIEW","RECEIVING_PARTY_MISSING",id,"Receiving party is not identified.");
      if(p.receivingPartyAccepted!==true)add("REVIEW","RECEIVING_PARTY_ACCEPTANCE_MISSING",id,"Receiving party acceptance is not evidenced.");
      if(p.transitionMilestonesComplete!==true)add("REVIEW","TRANSITION_MILESTONES_INCOMPLETE",id,"Transition milestones are not confirmed complete.");
    } else if(p.serviceTransitionRequired!==false) add("REVIEW","TRANSITION_SCOPE_UNSET",id,"serviceTransitionRequired must be explicitly true or false.");
    if(p.terminationStatus==="terminated") {
      if(p.accessRevoked!==true)add("BLOCKER","ACCESS_NOT_REVOKED",id,"Supplier is terminated but access revocation is not confirmed.");
      if(p.residualObligationsClosed!==true)add("REVIEW","RESIDUAL_OBLIGATIONS_OPEN",id,"Residual obligations are not confirmed closed.");
      if(!has(p.terminationEvidenceId))add("BLOCKER","TERMINATION_EVIDENCE_MISSING",id,"Termination evidence reference is missing.");
      if(p.dataDispositionConfirmed!==true)add("REVIEW","DATA_DISPOSITION_UNCONFIRMED",id,"Data return, retention, or secure disposal disposition is not confirmed.");
    }
    if(p.terminationStatus==="in_progress"&&!has(p.transitionOwner))add("REVIEW","TRANSITION_OWNER_MISSING",id,"In-progress exit has no accountable transition owner.");
    if(!has(p.owner))add("REVIEW","ACCOUNTABLE_OWNER_MISSING",id,"No accountable internal exit-plan owner is recorded.");
    const review=dt(p.lastReviewedAt);
    if(!review)add("REVIEW","EXIT_PLAN_REVIEW_DATE_MISSING",id,"A valid lastReviewedAt date is required.");
    else if(review>now)add("REVIEW","EXIT_PLAN_REVIEW_DATE_FUTURE",id,"Review date is later than evaluation date.");
    else if(now-review>(Number.isFinite(input?.policy?.reviewMaxAgeDays)?input.policy.reviewMaxAgeDays:365)*86400000)
      add("REVIEW","EXIT_PLAN_STALE",id,"Exit plan exceeds the configured review freshness window.");
    if(p.terminationStatus==="terminated"&&p.disputesOrClaimsOpen===true&&!has(p.claimsOwner))
      add("REVIEW","OPEN_CLAIMS_OWNER_MISSING",id,"Open claims/disputes have no recorded owner.");
  }
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {schemaVersion:1,phase:335,audit:"supplier-exit-strategy-service-data-portability-transition-execution-termination-assurance",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
    summary:{exitPlans:exits.length,blockers,reviewItems:issues.length-blockers,
      reviewMaxAgeDays:Number.isFinite(input?.policy?.reviewMaxAgeDays)?input.policy.reviewMaxAgeDays:365}};
}
function selfTest(){
  const valid={exitPlans:[{exitPlanId:"exit-1",supplierId:"sup-1",contractId:"ctr-1",exitTrigger:"material breach",
    exitStrategyEvidenceId:"strat-1",portabilityRequired:true,dataExportEvidenceId:"exp-1",dataFormat:"CSV",
    assetReturnEvidenceId:"asset-1",serviceTransitionRequired:true,transitionPlanId:"trans-1",
    receivingPartyId:"recv-1",receivingPartyAccepted:true,transitionMilestonesComplete:true,
    terminationStatus:"terminated",accessRevoked:true,residualObligationsClosed:true,terminationEvidenceId:"term-1",
    dataDispositionConfirmed:true,owner:"vendor-owner",lastReviewedAt:"2026-12-01T00:00:00Z"}]};
  if(evaluate(valid).status!=="PASS")throw new Error("complete exit record should PASS");
  const bad=evaluate({exitPlans:[{exitPlanId:"exit-2",supplierId:"sup-2",terminationStatus:"terminated",accessRevoked:false}]});
  if(bad.status!=="BLOCKED")throw new Error("terminated supplier with access not revoked should BLOCK");
  return {complete:"PASS",accessControl:bad.status};
}
function main(argv){
  if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}
  const i=argv.indexOf("--input");
  if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase335-...mjs --input exit-plans.json [--output report.json] [--self-test]\n");process.exitCode=2;return;}
  const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),json=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
  if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],json);else process.stdout.write(json);
  if(report.status==="BLOCKED")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

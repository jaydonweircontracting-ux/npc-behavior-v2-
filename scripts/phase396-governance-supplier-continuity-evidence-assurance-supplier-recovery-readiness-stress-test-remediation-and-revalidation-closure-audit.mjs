#!/usr/bin/env node
/**
 * Phase 396 — Stress-Test Remediation and Revalidation Closure
 * Deterministic, read-only governance metadata audit.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const date=v=>{if(v===undefined||v===null||v==="")return null;const d=new Date(v);return Number.isFinite(d.getTime())?d:null;};
const issue=(out,severity,code,message,ids=[])=>out.push({severity,code,message,records:[...new Set(ids)].sort()});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
  const now=date(nowValue);if(!now)throw new TypeError("nowValue must be a valid date");
  const findings=Array.isArray(input?.findings)?input.findings:[];
  const actions=Array.isArray(input?.actions)?input.actions:[];
  const reviews=Array.isArray(input?.reviews)?input.reviews:[];
  const issues=[],findingMap=new Map(),actionMap=new Map(),reviewMap=new Map();
  for(const [i,f0] of findings.entries()){
    const f=f0&&typeof f0==="object"?f0:{},id=str(f.id)||`finding-${i+1}`;
    if(findingMap.has(id))issue(issues,"BLOCKER","DUPLICATE_FINDING_ID","Finding identifier is duplicated.",[id]);
    else findingMap.set(id,f);
    if(!str(f.scenarioId)||!str(f.resultId))issue(issues,"REVIEW","ORIGIN_TRACEABILITY_MISSING","Finding lacks its originating scenario or result link.",[id]);
    if(!str(f.severity))issue(issues,"REVIEW","FINDING_SEVERITY_MISSING","Finding severity is missing.",[id]);
    if(f.status==="closed"&&!str(f.closureReviewId))issue(issues,"REVIEW","CLOSURE_REVIEW_LINK_MISSING","Closed finding has no linked closure review.",[id]);
  }
  for(const [i,a0] of actions.entries()){
    const a=a0&&typeof a0==="object"?a0:{},id=str(a.id)||`action-${i+1}`,fid=str(a.findingId),f=findingMap.get(fid);
    if(actionMap.has(id))issue(issues,"BLOCKER","DUPLICATE_ACTION_ID","Remediation action identifier is duplicated.",[id]);
    else actionMap.set(id,a);
    if(!f)issue(issues,"REVIEW","ACTION_FINDING_UNLINKED","Remediation action does not reference a known finding.",[id,fid||"MISSING_FINDING_ID"]);
    if(!str(a.owner))issue(issues,"REVIEW","ACTION_OWNER_MISSING","Remediation action owner is missing.",[id]);
    if(!str(a.plan))issue(issues,"REVIEW","ACTION_PLAN_MISSING","Remediation plan is missing.",[id]);
    if(!date(a.dueAt))issue(issues,"REVIEW","ACTION_DUE_DATE_MISSING","Remediation due date is missing or invalid.",[id]);
    else if(date(a.dueAt)<=now&&a.status!=="closed")issue(issues,"BLOCKER","REMEDIATION_OVERDUE","Remediation action is overdue and not closed.",[id]);
    if(!Array.isArray(a.milestones)||a.milestones.length===0)issue(issues,"REVIEW","MILESTONES_MISSING","Remediation action has no recorded milestones.",[id]);
    if(a.status==="closed"){
      if(!str(a.completedAt)||!date(a.completedAt))issue(issues,"REVIEW","COMPLETION_DATE_MISSING","Closed action has no valid completion date.",[id]);
      if(!str(a.completionEvidenceReference))issue(issues,"REVIEW","COMPLETION_EVIDENCE_MISSING","Closed action has no completion evidence reference.",[id]);
      if(f&&f.status!=="closed")issue(issues,"REVIEW","FINDING_STILL_OPEN","Action is closed while its linked finding remains open.",[id,fid]);
    }
  }
  for(const [i,r0] of reviews.entries()){
    const r=r0&&typeof r0==="object"?r0:{},id=str(r.id)||`review-${i+1}`,fid=str(r.findingId),f=findingMap.get(fid);
    if(reviewMap.has(id))issue(issues,"BLOCKER","DUPLICATE_REVIEW_ID","Revalidation review identifier is duplicated.",[id]);
    else reviewMap.set(id,r);
    if(!f)issue(issues,"REVIEW","REVIEW_FINDING_UNLINKED","Revalidation review does not reference a known finding.",[id,fid||"MISSING_FINDING_ID"]);
    if(!str(r.reviewer))issue(issues,"REVIEW","REVIEWER_MISSING","Revalidation reviewer is missing.",[id]);
    if(f&&str(r.reviewer)===str(f.owner))issue(issues,"REVIEW","REVIEWER_NOT_INDEPENDENT","Reviewer matches finding owner; independence is not established.",[id,fid]);
    if(!date(r.reviewedAt))issue(issues,"REVIEW","REVIEW_DATE_MISSING","Revalidation review date is missing or invalid.",[id]);
    if(!str(r.evidenceReference))issue(issues,"REVIEW","REVALIDATION_EVIDENCE_MISSING","Revalidation evidence reference is missing.",[id]);
    if(!["effective","partially_effective","ineffective"].includes(r.outcome))
      issue(issues,"REVIEW","REVALIDATION_OUTCOME_INVALID","Revalidation outcome is missing or unsupported.",[id]);
    if(r.outcome==="effective"&&!str(r.approver))issue(issues,"REVIEW","CLOSURE_APPROVER_MISSING","Effective revalidation has no closure approver.",[id]);
    if(r.outcome!=="effective"&&f&&f.status==="closed")
      issue(issues,"BLOCKER","INEFFECTIVE_FINDING_CLOSED","Finding is closed despite a non-effective revalidation outcome.",[id,fid]);
    if(r.outcome==="ineffective"&&(!str(r.reopenedAt)||!date(r.reopenedAt)))
      issue(issues,"REVIEW","INEFFECTIVE_REOPENING_MISSING","Ineffective revalidation has no recorded reopening date.",[id,fid]);
    if(r.residualExposure===undefined||r.residualExposure===null||r.residualExposure==="")
      issue(issues,"REVIEW","RESIDUAL_EXPOSURE_MISSING","Residual exposure after remediation is not recorded.",[id]);
  }
  for(const [i,f] of findings.entries()){
    const id=str(f?.id)||`finding-${i+1}`;
    if(f?.status==="closed"){
      const review=reviewMap.get(str(f.closureReviewId));
      if(!review)issue(issues,"BLOCKER","CLOSURE_REVIEW_NOT_FOUND","Closed finding references no available revalidation review.",[id]);
      else if(review.outcome!=="effective")issue(issues,"BLOCKER","CLOSURE_WITHOUT_EFFECTIVE_REVALIDATION","Finding closure is not supported by an effective review.",[id,str(review.id)]);
      if(!date(f.closedAt)||!str(f.closedBy))issue(issues,"REVIEW","CLOSURE_AUTHORIZATION_INCOMPLETE","Closed finding lacks closure date or closing authority.",[id]);
    }
  }
  const rank={BLOCKER:0,REVIEW:1};
  issues.sort((a,b)=>rank[a.severity]-rank[b.severity]||a.code.localeCompare(b.code)||a.records.join(",").localeCompare(b.records.join(",")));
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {schemaVersion:1,phase:396,audit:"stress-test-remediation-and-revalidation-closure",
    readOnly:true,mutated:false,evaluatedAt:now.toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
    summary:{findingCount:findings.length,actionCount:actions.length,reviewCount:reviews.length,
      blockerCount:blockers,reviewIssueCount:issues.length-blockers},issues};
}
function selfTest(){
  const base={findings:[{id:"F1",scenarioId:"S1",resultId:"R1",severity:"high",owner:"risk-owner",status:"closed",
      closureReviewId:"V1",closedAt:"2026-12-22",closedBy:"committee"}],
    actions:[{id:"A1",findingId:"F1",owner:"action-owner",plan:"Correct and retest",dueAt:"2027-02-01",
      milestones:["Implement","Revalidate"],status:"closed",completedAt:"2026-12-20",completionEvidenceReference:"evidence://A1"}],
    reviews:[{id:"V1",findingId:"F1",reviewer:"independent-reviewer",reviewedAt:"2026-12-21",
      evidenceReference:"evidence://V1",outcome:"effective",approver:"committee",residualExposure:2}]};
  if(evaluate(base).status!=="PASS")throw new Error("Valid closure fixture should PASS");
  const bad={...base,reviews:[{...base.reviews[0],outcome:"ineffective"}]};
  if(!evaluate(bad).issues.some(x=>x.code==="INEFFECTIVE_FINDING_CLOSED"))
    throw new Error("Ineffective closure must be blocked");
  process.stdout.write("Phase 396 self-test: PASS\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
  const i=process.argv.indexOf("--input");
  if(i<0||!process.argv[i+1]){process.stderr.write("Usage: node audit.mjs --input register.json [--output report.json] [--self-test]\\n");process.exitCode=2;}
  else{
    const data=JSON.parse(fs.readFileSync(process.argv[i+1],"utf8"));
    const report=evaluate(data,process.env.AUDIT_NOW||"2027-01-02T00:00:00.000Z");
    const output=JSON.stringify(report,null,2)+"\\n",o=process.argv.indexOf("--output");
    if(o>=0&&process.argv[o+1])fs.writeFileSync(process.argv[o+1],output);else process.stdout.write(output);
    if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
  }
}

#!/usr/bin/env node
/**
 * Phase 360 — Supplier governance review and performance escalation audit.
 * Read-only register metadata checks; no supplier systems are contacted.
 */
import fs from "node:fs";
const list=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==="string"?v.trim():"";
const stamp=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};

export function evaluate(input, nowValue="2027-01-02T00:00:00.000Z") {
  const now=stamp(nowValue);
  if(now===null) throw new Error("nowValue must be a valid date");
  const suppliers=list(input?.suppliers), reviews=list(input?.governanceReviews),
    escalations=list(input?.escalations), decisions=list(input?.managementDecisions),
    risks=list(input?.riskAcceptances), actions=list(input?.remediationCommitments);
  const issues=[], ids=new Set();
  const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
  for(const [i,s] of suppliers.entries()){
    const p=`suppliers[${i}]`;
    if(!text(s?.id)||ids.has(s.id)) add("BLOCKER","SUPPLIER_ID_INVALID",p,"Supplier id is missing or duplicated.");
    else ids.add(s.id);
    if(!text(s?.governanceOwner)) add("REVIEW","GOVERNANCE_OWNER_MISSING",p,"Supplier governance owner is not recorded.");
    if(s?.criticality==="critical"&&!text(s?.reviewCadence)) add("BLOCKER","CRITICAL_REVIEW_CADENCE_MISSING",p,"Critical supplier has no recorded governance-review cadence.");
  }
  const reviewIds=new Set();
  for(const [i,r] of reviews.entries()){
    const p=`governanceReviews[${i}]`;
    if(!text(r?.id)||reviewIds.has(r.id)) add("BLOCKER","GOVERNANCE_REVIEW_ID_INVALID",p,"Review id is missing or duplicated.");
    else reviewIds.add(r.id);
    if(!text(r?.supplierId)||!ids.has(r.supplierId)) add("BLOCKER","GOVERNANCE_REVIEW_SUPPLIER_UNRESOLVED",p,"Review does not link to a known supplier.");
    if(!stamp(r?.heldAt)) add("REVIEW","GOVERNANCE_REVIEW_DATE_MISSING",p,"Review date is missing or invalid.");
    else if(stamp(r.heldAt)>now) add("BLOCKER","GOVERNANCE_REVIEW_FUTURE",p,"Review date is in the future.");
    for(const f of ["chair","attendeesRef","performanceSummary","minutesRef"])
      if(!text(r?.[f])) add("REVIEW","GOVERNANCE_REVIEW_FIELD_MISSING",p,`Review field ${f} is missing.`);
    if(r?.underperformanceIdentified===true&&!text(r?.escalationId))
      add("BLOCKER","UNDERPERFORMANCE_NOT_ESCALATED",p,"Review identifies underperformance but has no escalation link.");
  }
  const escalationIds=new Set();
  for(const [i,e] of escalations.entries()){
    const p=`escalations[${i}]`;
    if(!text(e?.id)||escalationIds.has(e.id)) add("BLOCKER","ESCALATION_ID_INVALID",p,"Escalation id is missing or duplicated.");
    else escalationIds.add(e.id);
    if(!text(e?.supplierId)||!ids.has(e.supplierId)) add("BLOCKER","ESCALATION_SUPPLIER_UNRESOLVED",p,"Escalation does not link to a known supplier.");
    for(const f of ["trigger","owner","raisedAt","severity"])
      if(!text(e?.[f])) add("REVIEW","ESCALATION_FIELD_MISSING",p,`Escalation field ${f} is missing.`);
    if(e?.status!=="closed"&&!text(e?.managementDecisionId))
      add("BLOCKER","ESCALATION_WITHOUT_DECISION",p,"Open escalation has no linked management decision.");
    if(e?.status!=="closed"&&stamp(e?.responseDueAt)!==null&&stamp(e.responseDueAt)<now)
      add("BLOCKER","ESCALATION_RESPONSE_OVERDUE",p,"Escalation response deadline has passed.");
  }
  const decisionIds=new Set();
  for(const [i,d] of decisions.entries()){
    const p=`managementDecisions[${i}]`;
    if(!text(d?.id)||decisionIds.has(d.id)) add("BLOCKER","DECISION_ID_INVALID",p,"Management decision id is missing or duplicated.");
    else decisionIds.add(d.id);
    if(!text(d?.escalationId)||!escalationIds.has(d.escalationId)) add("BLOCKER","DECISION_ESCALATION_UNRESOLVED",p,"Decision does not link to a known escalation.");
    for(const f of ["decisionMaker","decidedAt","outcome","rationale","evidenceRef"])
      if(!text(d?.[f])) add("REVIEW","DECISION_FIELD_MISSING",p,`Decision field ${f} is missing.`);
    if(d?.riskAccepted===true&&!text(d?.riskAcceptanceId))
      add("BLOCKER","DECISION_RISK_ACCEPTANCE_UNLINKED",p,"Decision accepts risk but has no risk-acceptance record.");
  }
  for(const [i,e] of escalations.entries()){
    if(text(e?.managementDecisionId)&&!decisionIds.has(e.managementDecisionId))
      add("BLOCKER","ESCALATION_DECISION_UNRESOLVED",`escalations[${i}]`,"Escalation references a missing management decision.");
  }
  const riskIds=new Set();
  for(const [i,r] of risks.entries()){
    const p=`riskAcceptances[${i}]`;
    if(!text(r?.id)||riskIds.has(r.id)) add("BLOCKER","RISK_ACCEPTANCE_ID_INVALID",p,"Risk-acceptance id is missing or duplicated.");
    else riskIds.add(r.id);
    for(const f of ["riskOwner","approver","scope","acceptedAt","expiresAt","reviewDate"])
      if(!text(r?.[f])) add("REVIEW","RISK_ACCEPTANCE_FIELD_MISSING",p,`Risk-acceptance field ${f} is missing.`);
    const expiry=stamp(r?.expiresAt);
    if(expiry!==null&&expiry<now) add("BLOCKER","RISK_ACCEPTANCE_EXPIRED",p,"Risk acceptance has expired.");
    if(stamp(r?.reviewDate)!==null&&stamp(r.reviewDate)<now&&r?.status==="active")
      add("BLOCKER","RISK_ACCEPTANCE_REVIEW_OVERDUE",p,"Active risk acceptance is past its review date.");
  }
  for(const [i,d] of decisions.entries()){
    if(text(d?.riskAcceptanceId)&&!riskIds.has(d.riskAcceptanceId))
      add("BLOCKER","DECISION_RISK_ACCEPTANCE_UNRESOLVED",`managementDecisions[${i}]`,"Decision references a missing risk-acceptance record.");
  }
  for(const [i,a] of actions.entries()){
    const p=`remediationCommitments[${i}]`;
    if(!text(a?.supplierId)||!ids.has(a.supplierId)) add("BLOCKER","REMEDIATION_SUPPLIER_UNRESOLVED",p,"Remediation commitment does not link to a known supplier.");
    for(const f of ["owner","commitment","dueAt"]) if(!text(a?.[f])) add("REVIEW","REMEDIATION_FIELD_MISSING",p,`Remediation field ${f} is missing.`);
    if(stamp(a?.dueAt)!==null&&stamp(a.dueAt)<now&&a?.status!=="closed")
      add("BLOCKER","REMEDIATION_OVERDUE",p,"Supplier remediation commitment is overdue.");
    if(a?.status==="closed"&&!text(a?.verificationRef))
      add("BLOCKER","REMEDIATION_CLOSURE_UNVERIFIED",p,"Closed remediation commitment lacks verification reference.");
  }
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {schemaVersion:1,phase:360,audit:"supplier-governance-review-and-performance-escalation",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
    summary:{suppliers:suppliers.length,governanceReviews:reviews.length,escalations:escalations.length,
      managementDecisions:decisions.length,riskAcceptances:risks.length,remediationCommitments:actions.length,
      blockers,reviews:issues.length-blockers}};
}
function selfTest(){
  const ok=evaluate({suppliers:[{id:"s1",governanceOwner:"ops",criticality:"critical",reviewCadence:"quarterly"}],
    governanceReviews:[{id:"r1",supplierId:"s1",heldAt:"2027-01-01",chair:"c",attendeesRef:"a",performanceSummary:"stable",minutesRef:"m"}]});
  if(ok.status!=="PASS") throw new Error("clean fixture should PASS");
  const bad=evaluate({suppliers:[{id:"s1",criticality:"critical"}],
    governanceReviews:[{id:"r1",supplierId:"s1",heldAt:"2026-01-01",underperformanceIdentified:true}]});
  if(bad.status!=="BLOCKED") throw new Error("adverse fixture should BLOCK");
  return {clean:ok.status,adverse:bad.status};
}
if(process.argv.includes("--self-test")) process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{
  const at=process.argv.indexOf("--input");
  if(at<0||!process.argv[at+1]){process.stderr.write("Usage: node phase360-...mjs --input register.json [--output report.json] [--self-test]\n");process.exitCode=2;}
  else{
    const report=evaluate(JSON.parse(fs.readFileSync(process.argv[at+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n";
    const oi=process.argv.indexOf("--output");
    if(oi>=0&&process.argv[oi+1])fs.writeFileSync(process.argv[oi+1],out);else process.stdout.write(out);
    if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
  }
}

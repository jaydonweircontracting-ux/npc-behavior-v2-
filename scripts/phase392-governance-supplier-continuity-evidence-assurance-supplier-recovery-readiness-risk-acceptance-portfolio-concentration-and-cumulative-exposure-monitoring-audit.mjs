#!/usr/bin/env node
/**
 * Phase 392 — Risk Acceptance Portfolio Concentration and Cumulative Exposure Monitoring
 * Deterministic, read-only metadata audit. No network or runtime mutation.
 */
import fs from "node:fs";
const date = v => { if(v===undefined||v===null||v==="") return null; const d=new Date(v); return Number.isFinite(d.getTime())?d:null; };
const textValue = v => typeof v==="string"?v.trim():"";
const numberValue = v => typeof v==="number"&&Number.isFinite(v)?v:null;
const issue = (out,severity,code,message,records=[]) => out.push({severity,code,message,records:[...new Set(records)].sort()});

export function evaluate(input, nowValue="2027-01-02T00:00:00.000Z") {
  const now=date(nowValue); if(!now) throw new TypeError("nowValue must be a valid date");
  const acceptances=Array.isArray(input?.acceptances)?input.acceptances:[];
  const thresholds=input?.thresholds&&typeof input.thresholds==="object"?input.thresholds:{};
  const issues=[], groups=new Map(), seen=new Set();
  const dimensions=(r)=>[
    ["supplier",textValue(r.supplierId)],
    ["service",textValue(r.serviceId)],
    ["category",textValue(r.riskCategory)],
    ["supplier-service",textValue(r.supplierId)&&textValue(r.serviceId)?textValue(r.supplierId)+"::"+textValue(r.serviceId):""],
    ["supplier-category",textValue(r.supplierId)&&textValue(r.riskCategory)?textValue(r.supplierId)+"::"+textValue(r.riskCategory):""]
  ];
  for(const [i,r0] of acceptances.entries()){
    const r=r0&&typeof r0==="object"?r0:{}, id=textValue(r.id)||`#${i+1}`;
    if(seen.has(id)) issue(issues,"BLOCKER","DUPLICATE_ACCEPTANCE_ID","Acceptance identifier is duplicated.",[id]);
    seen.add(id);
    const supplier=textValue(r.supplierId),service=textValue(r.serviceId),category=textValue(r.riskCategory);
    const exposure=numberValue(r.exposureValue),currency=textValue(r.currency).toUpperCase();
    if(!supplier) issue(issues,"REVIEW","MISSING_SUPPLIER","Supplier identifier is missing.",[id]);
    if(!service) issue(issues,"REVIEW","MISSING_SERVICE","Service identifier is missing.",[id]);
    if(!category) issue(issues,"REVIEW","MISSING_RISK_CATEGORY","Risk category is missing.",[id]);
    if(exposure===null||exposure<0) issue(issues,"REVIEW","INVALID_EXPOSURE_VALUE","Exposure is missing, non-numeric, or negative and is excluded from totals.",[id]);
    if(!currency) issue(issues,"REVIEW","MISSING_CURRENCY","Currency is missing; cross-currency aggregation is not attempted.",[id]);
    for(const [dimension,value] of dimensions(r)){
      if(!value) continue;
      const key=`${dimension}|${value}|${currency||"UNSPECIFIED"}`;
      if(!groups.has(key)) groups.set(key,{dimension,value,currency:currency||"UNSPECIFIED",exposure:0,count:0,missing:0,ids:[]});
      const g=groups.get(key); g.count++;g.ids.push(id);
      if(exposure===null||exposure<0) g.missing++; else g.exposure+=exposure;
    }
    if(!textValue(r.portfolioOwner)) issue(issues,"REVIEW","MISSING_PORTFOLIO_OWNER","Portfolio owner is not recorded.",[id]);
    if(!textValue(r.escalationRoute)) issue(issues,"REVIEW","MISSING_ESCALATION_ROUTE","Escalation route is not recorded.",[id]);
    if(!textValue(r.approval?.authority)) issue(issues,"REVIEW","MISSING_APPROVAL_AUTHORITY","Approving authority is not recorded.",[id]);
    if(!date(r.approval?.approvedAt)) issue(issues,"REVIEW","MISSING_APPROVAL_DATE","Approval date is missing or invalid.",[id]);
    const expiry=date(r.expiresAt);
    if(!expiry) issue(issues,"REVIEW","MISSING_EXPIRY","Acceptance expiry is missing or invalid.",[id]);
    else if(expiry<=now) issue(issues,"BLOCKER","EXPIRED_ACCEPTANCE","Risk acceptance has expired.",[id]);
    if(r.status==="accepted"&&r.reviewStatus==="overdue") issue(issues,"BLOCKER","OVERDUE_ACCEPTANCE_REVIEW","Accepted risk has an explicitly overdue review.",[id]);
    if(Array.isArray(r.linkedRiskIds)&&r.linkedRiskIds.filter(textValue).length>1)
      issue(issues,"REVIEW","OVERLAPPING_RISK_LINKS","Multiple linked risk identifiers require duplicate/overlap review.",[id]);
  }
  const concentrationFindings=[];
  for(const g of [...groups.values()].sort((a,b)=>a.dimension.localeCompare(b.dimension)||a.value.localeCompare(b.value)||a.currency.localeCompare(b.currency))){
    const threshold=numberValue(thresholds?.[g.dimension]?.[g.currency]);
    concentrationFindings.push({dimension:g.dimension,value:g.value,currency:g.currency,recordCount:g.count,knownExposure:g.exposure,missingExposureCount:g.missing,threshold});
    if(threshold!==null&&g.exposure>threshold)
      issue(issues,"BLOCKER","CONCENTRATION_THRESHOLD_EXCEEDED",`${g.dimension} exposure exceeds its configured ${g.currency} threshold.`,g.ids);
    if(g.missing>0)
      issue(issues,"REVIEW","INCOMPLETE_CONCENTRATION_DATA","Aggregate is incomplete because member exposure data is missing or invalid.",g.ids);
  }
  const dependencies=Array.isArray(input?.correlatedDependencies)?input.correlatedDependencies:[];
  for(const d of dependencies){
    const id=textValue(d?.id)||"UNIDENTIFIED_DEPENDENCY";
    if(!textValue(d?.dependencyGroup)||!Array.isArray(d?.acceptanceIds)||d.acceptanceIds.length<2)
      issue(issues,"REVIEW","INCOMPLETE_CORRELATED_DEPENDENCY","Correlated dependency needs a group and at least two acceptance identifiers.",[id]);
    if(!textValue(d?.owner)) issue(issues,"REVIEW","CORRELATION_OWNER_MISSING","Correlated dependency owner is missing.",[id]);
    if(!date(d?.lastReviewedAt)) issue(issues,"REVIEW","CORRELATION_REVIEW_MISSING","Correlated dependency review date is missing or invalid.",[id]);
  }
  const order={BLOCKER:0,REVIEW:1};
  issues.sort((a,b)=>order[a.severity]-order[b.severity]||a.code.localeCompare(b.code)||a.records.join(",").localeCompare(b.records.join(",")));
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {schemaVersion:1,phase:392,audit:"risk-acceptance-portfolio-concentration-and-cumulative-exposure-monitoring",
    readOnly:true,mutated:false,evaluatedAt:now.toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
    summary:{acceptanceCount:acceptances.length,concentrationGroupCount:concentrationFindings.length,
      correlatedDependencyCount:dependencies.length,blockerCount:blockers,reviewCount:issues.length-blockers},
    concentrationFindings,issues};
}
function selfTest(){
  const base={supplierId:"SUP-1",serviceId:"PAY",riskCategory:"availability",exposureValue:40,currency:"CAD",
    portfolioOwner:"owner",escalationRoute:"route",approval:{authority:"CRO",approvedAt:"2026-12-01"},
    expiresAt:"2027-06-01",status:"accepted",reviewStatus:"current"};
  const pass=evaluate({acceptances:[{...base,id:"A1"}],thresholds:{supplier:{CAD:50}}});
  if(pass.status!=="PASS") throw new Error("Clean fixture should PASS");
  const blocked=evaluate({acceptances:[{...base,id:"A2",exposureValue:80,expiresAt:"2026-12-31",reviewStatus:"overdue"}],
    thresholds:{supplier:{CAD:50}}});
  for(const code of ["EXPIRED_ACCEPTANCE","OVERDUE_ACCEPTANCE_REVIEW","CONCENTRATION_THRESHOLD_EXCEEDED"])
    if(!blocked.issues.some(x=>x.code===code)) throw new Error("Missing expected issue: "+code);
  process.stdout.write("Phase 392 self-test: PASS\\n");
}
if(process.argv.includes("--self-test")) selfTest();
else if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href){
  const i=process.argv.indexOf("--input");
  if(i<0||!process.argv[i+1]){process.stderr.write("Usage: node audit.mjs --input register.json [--output report.json] [--self-test]\\n");process.exitCode=2;}
  else{
    const input=JSON.parse(fs.readFileSync(process.argv[i+1],"utf8"));
    const report=evaluate(input,process.env.AUDIT_NOW||"2027-01-02T00:00:00.000Z");
    const output=JSON.stringify(report,null,2)+"\\n",o=process.argv.indexOf("--output");
    if(o>=0&&process.argv[o+1]) fs.writeFileSync(process.argv[o+1],output); else process.stdout.write(output);
    if(report.status==="BLOCKED") process.exitCode=2; else if(report.status==="REVIEW") process.exitCode=1;
  }
}

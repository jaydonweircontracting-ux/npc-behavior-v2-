#!/usr/bin/env node
/**
 * Phase 366 — Supplier onboarding and pre-engagement due diligence.
 * Deterministic, read-only audit of supplied register metadata.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const date=v=>{if(!str(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const list=v=>Array.isArray(v)?v:[];
const issue=(out,severity,code,path,message)=>out.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],suppliers=list(input?.suppliers),reviews=list(input?.dueDiligenceReviews),exceptions=list(input?.exceptions),ids=new Set();
 if(!suppliers.length)issue(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier onboarding records supplied.");
 const requiredDomains=["ownership","security","privacy","compliance","financial","continuity"];
 for(const [i,s] of suppliers.entries()){
  const p="suppliers["+i+"]",id=str(s?.id),status=str(s?.status).toLowerCase(),tier=str(s?.riskTier).toLowerCase();
  if(!id)issue(issues,"BLOCKER","SUPPLIER_ID_MISSING",p,"Supplier ID missing.");
  else if(ids.has(id))issue(issues,"BLOCKER","SUPPLIER_ID_DUPLICATE",p,"Supplier ID duplicated.");else ids.add(id);
  if(!str(s?.legalName))issue(issues,"REVIEW","LEGAL_NAME_MISSING",p,"Supplier legal name is missing.");
  if(!str(s?.businessOwner))issue(issues,"REVIEW","BUSINESS_OWNER_MISSING",p,"Internal business owner is missing.");
  if(!str(s?.serviceDescription))issue(issues,"REVIEW","SERVICE_SCOPE_MISSING",p,"Proposed service/product scope is missing.");
  if(!["low","medium","high","critical"].includes(tier))issue(issues,"BLOCKER","RISK_TIER_INVALID",p,"Risk tier is missing or unrecognized.");
  if(!date(s?.assessmentStartedAt))issue(issues,"REVIEW","ASSESSMENT_START_MISSING",p,"Due-diligence start date missing.");
  const review=reviews.find(r=>str(r?.supplierId)===id);
  if(!review)issue(issues,"BLOCKER","DUE_DILIGENCE_REVIEW_MISSING",p,"No due-diligence review is linked to this supplier.");
  else{
   if(!date(review.completedAt))issue(issues,"BLOCKER","DUE_DILIGENCE_INCOMPLETE",p,"Due-diligence completion date missing.");
   for(const domain of requiredDomains){
    const item=review.domains?.[domain];
    if(!item||!str(item.status))issue(issues,"REVIEW","DOMAIN_STATUS_MISSING",p+".domains."+domain,"Due-diligence domain has no recorded disposition.");
    else if(["failed","adverse","unresolved"].includes(str(item.status).toLowerCase())&&!str(item.resolutionReference))
     issue(issues,"BLOCKER","ADVERSE_DOMAIN_UNRESOLVED",p+".domains."+domain,"Adverse/unresolved finding has no resolution reference.");
   }
   if(!str(review.ownership?.beneficialOwnersDeclaration))issue(issues,"REVIEW","BENEFICIAL_OWNERSHIP_DECLARATION_MISSING",p,"Beneficial ownership declaration/reference missing.");
   if(!str(review.ownership?.controlChangesDisclosure))issue(issues,"REVIEW","CONTROL_DISCLOSURE_MISSING",p,"Ownership/control-change disclosure missing.");
   if(review.independentReviewRequired===true&&!str(review.independentReviewer))issue(issues,"BLOCKER","INDEPENDENT_REVIEWER_MISSING",p,"Required independent review has no reviewer.");
   if(!str(review.recommendation))issue(issues,"REVIEW","DUE_DILIGENCE_RECOMMENDATION_MISSING",p,"Due-diligence recommendation missing.");
  }
  const approval=str(s?.approvalStatus).toLowerCase();
  if(["engaged","active","production"].includes(status)&&approval!=="approved")
   issue(issues,"BLOCKER","ENGAGEMENT_WITHOUT_APPROVAL",p,"Supplier is engaged/active without recorded approval.");
  if(["engaged","active","production"].includes(status)&&!date(s?.approvedAt))
   issue(issues,"REVIEW","APPROVAL_DATE_MISSING",p,"Engaged supplier has no approval date.");
  if(["engaged","active","production"].includes(status)&&!str(s?.approvalReference))
   issue(issues,"REVIEW","APPROVAL_EVIDENCE_MISSING",p,"Engaged supplier has no approval evidence reference.");
  if(["high","critical"].includes(tier)&&s?.enhancedReviewRequired!==true)
   issue(issues,"REVIEW","ENHANCED_REVIEW_NOT_FLAGGED",p,"High/critical supplier is not flagged for enhanced due diligence.");
  if(s?.reassessmentRequired===true){
   const due=date(s?.nextReviewDueAt),last=date(s?.lastReviewedAt);
   if(!due)issue(issues,"REVIEW","REASSESSMENT_DATE_MISSING",p,"Periodic reassessment due date missing.");
   else if(due<now)issue(issues,"BLOCKER","REASSESSMENT_OVERDUE",p,"Supplier reassessment is overdue.");
   if(last&&due&&last>due)issue(issues,"REVIEW","REASSESSMENT_ORDER_INVALID",p,"Last review is later than the recorded next review due date.");
  }
  if(s?.riskAccepted===true&&(!str(s?.riskOwner)||!date(s?.riskAcceptanceExpiresAt)))
   issue(issues,"BLOCKER","RISK_ACCEPTANCE_INCOMPLETE",p,"Risk acceptance lacks owner or expiry.");
 }
 for(const [i,e] of exceptions.entries()){
  const p="exceptions["+i+"]";
  if(!ids.has(str(e?.supplierId)))issue(issues,"BLOCKER","EXCEPTION_SUPPLIER_UNRESOLVED",p,"Exception does not resolve to a registered supplier.");
  if(!str(e?.scope))issue(issues,"REVIEW","EXCEPTION_SCOPE_MISSING",p,"Exception scope missing.");
  if(!str(e?.approver))issue(issues,"BLOCKER","EXCEPTION_APPROVER_MISSING",p,"Exception approver missing.");
  const expiry=date(e?.expiresAt);
  if(!expiry)issue(issues,"BLOCKER","EXCEPTION_EXPIRY_MISSING",p,"Exception expiry missing.");
  else if(expiry<now)issue(issues,"BLOCKER","EXCEPTION_EXPIRED",p,"Exception is expired.");
  if(!str(e?.compensatingControls))issue(issues,"REVIEW","COMPENSATING_CONTROLS_MISSING",p,"Compensating controls are not documented.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:366,audit:"Supplier onboarding and pre-engagement due diligence",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,dueDiligenceReviews:reviews.length,exceptions:exceptions.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1",legalName:"Example Ltd",businessOwner:"Procurement",serviceDescription:"Managed service",riskTier:"high",status:"engaged",assessmentStartedAt:"2026-12-01",approvalStatus:"approved",approvedAt:"2026-12-10",approvalReference:"approval/1",enhancedReviewRequired:true,reassessmentRequired:true,lastReviewedAt:"2026-12-10",nextReviewDueAt:"2027-06-10"}],dueDiligenceReviews:[{supplierId:"s1",completedAt:"2026-12-09",recommendation:"approve",independentReviewRequired:true,independentReviewer:"Internal Audit",ownership:{beneficialOwnersDeclaration:"ownership/1",controlChangesDisclosure:"control/1"},domains:Object.fromEntries(["ownership","security","privacy","compliance","financial","continuity"].map(k=>[k,{status:"clear"}]))}],exceptions:[]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.suppliers[0].approvalStatus="pending";
 if(evaluate(bad).status!=="BLOCKED")throw new Error("unapproved engagement should BLOCK");
 return "2 self-tests passed";
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase366-audit.mjs --input register.json [--output report.json] [--self-test]");const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),v=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],v);else process.stdout.write(v);process.exitCode=r.status==="BLOCKED"?2:r.status==="REVIEW"?1:0;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

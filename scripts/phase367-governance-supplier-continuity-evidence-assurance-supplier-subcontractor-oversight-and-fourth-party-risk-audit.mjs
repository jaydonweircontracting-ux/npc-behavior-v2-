#!/usr/bin/env node
/**
 * Phase 367 — Supplier subcontractor oversight and fourth-party risk.
 * Deterministic, read-only audit of supplied downstream dependency metadata.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const date=v=>{if(!str(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const list=v=>Array.isArray(v)?v:[];
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],suppliers=list(input?.suppliers),subcontractors=list(input?.subcontractors),dependencies=list(input?.dependencies),ids=new Set(),subIds=new Set();
 for(const [i,s] of suppliers.entries()){const id=str(s?.id);if(id)ids.add(id);}
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier records supplied.");
 for(const [i,x] of subcontractors.entries()){
  const p="subcontractors["+i+"]",id=str(x?.id),supplierId=str(x?.supplierId),status=str(x?.status).toLowerCase();
  if(!id)add(issues,"BLOCKER","SUBCONTRACTOR_ID_MISSING",p,"Downstream provider ID missing.");
  else if(subIds.has(id))add(issues,"BLOCKER","SUBCONTRACTOR_ID_DUPLICATE",p,"Downstream provider ID duplicated.");else subIds.add(id);
  if(!ids.has(supplierId))add(issues,"BLOCKER","PARENT_SUPPLIER_UNRESOLVED",p,"Parent supplier does not resolve.");
  if(!str(x?.legalName))add(issues,"REVIEW","DOWNSTREAM_LEGAL_NAME_MISSING",p,"Subcontractor legal name missing.");
  if(!str(x?.serviceScope))add(issues,"REVIEW","DOWNSTREAM_SCOPE_MISSING",p,"Subcontracted service/data/system scope missing.");
  if(!str(x?.riskTier))add(issues,"REVIEW","DOWNSTREAM_RISK_TIER_MISSING",p,"Fourth-party risk tier missing.");
  if(x?.critical===true&&!str(x?.criticalityRationale))add(issues,"REVIEW","CRITICALITY_RATIONALE_MISSING",p,"Criticality rationale missing.");
  if(x?.approvalRequired!==false&&["active","engaged","production"].includes(status)&&str(x?.approvalStatus).toLowerCase()!=="approved")
   add(issues,"BLOCKER","DOWNSTREAM_ACTIVE_WITHOUT_APPROVAL",p,"Active downstream provider lacks recorded approval.");
  if(x?.approvalRequired!==false&&["active","engaged","production"].includes(status)&&!str(x?.approvalReference))
   add(issues,"REVIEW","DOWNSTREAM_APPROVAL_EVIDENCE_MISSING",p,"Approval evidence reference missing.");
  if(x?.notificationRequired===true&&!date(x?.notifiedAt))add(issues,"BLOCKER","DOWNSTREAM_NOTICE_MISSING",p,"Required subcontractor notification has no date.");
  const due=date(x?.notificationDueAt),notice=date(x?.notifiedAt);
  if(due&&notice&&notice>due)add(issues,"BLOCKER","DOWNSTREAM_NOTICE_LATE",p,"Notification is recorded after its deadline.");
  if(x?.notificationRequired===true&&!str(x?.noticeEvidence))add(issues,"REVIEW","DOWNSTREAM_NOTICE_EVIDENCE_MISSING",p,"Notice evidence reference missing.");
  if(x?.flowDownRequired===true){
   if(!str(x?.flowDownObligations))add(issues,"BLOCKER","FLOWDOWN_TERMS_MISSING",p,"Required contractual/security flow-down obligations are not described.");
   if(!str(x?.flowDownEvidence))add(issues,"REVIEW","FLOWDOWN_EVIDENCE_MISSING",p,"Flow-down evidence reference missing.");
  }
  if(x?.dataAccess===true&&!str(x?.dataHandlingAssessment))add(issues,"BLOCKER","DATA_HANDLING_REVIEW_MISSING",p,"Downstream data access lacks a data-handling assessment reference.");
  if(x?.securityAccess===true&&!str(x?.securityAssuranceReference))add(issues,"BLOCKER","SECURITY_ASSURANCE_MISSING",p,"Downstream security access lacks assurance evidence reference.");
  if(x?.locationSensitive===true&&!str(x?.processingLocations))add(issues,"REVIEW","PROCESSING_LOCATION_MISSING",p,"Processing/storage locations are not recorded.");
  if(x?.monitoringRequired===true){
   if(!str(x?.monitoringOwner))add(issues,"REVIEW","MONITORING_OWNER_MISSING",p,"Downstream monitoring owner missing.");
   if(!date(x?.lastReviewedAt))add(issues,"REVIEW","MONITORING_REVIEW_MISSING",p,"No last monitoring review date.");
   const next=date(x?.nextReviewDueAt);if(!next)add(issues,"REVIEW","MONITORING_DUE_DATE_MISSING",p,"Next monitoring review due date missing.");else if(next<now)add(issues,"BLOCKER","MONITORING_OVERDUE",p,"Downstream monitoring review is overdue.");
  }
  if(x?.concentrationRisk===true&&!str(x?.concentrationMitigation))add(issues,"REVIEW","CONCENTRATION_MITIGATION_MISSING",p,"Concentration risk has no recorded mitigation.");
  if(x?.exitRequired===true&&!str(x?.exitPlanReference))add(issues,"REVIEW","DOWNSTREAM_EXIT_PLAN_MISSING",p,"Required downstream exit/replacement plan reference missing.");
  if(x?.status==="terminated"&&!date(x?.terminatedAt))add(issues,"REVIEW","TERMINATION_DATE_MISSING",p,"Terminated provider lacks termination date.");
 }
 for(const [i,d] of dependencies.entries()){
  const p="dependencies["+i+"]",supplierId=str(d?.supplierId),subId=str(d?.subcontractorId);
  if(!ids.has(supplierId))add(issues,"BLOCKER","DEPENDENCY_SUPPLIER_UNRESOLVED",p,"Dependency parent supplier does not resolve.");
  if(!subIds.has(subId))add(issues,"BLOCKER","DEPENDENCY_SUBCONTRACTOR_UNRESOLVED",p,"Dependency subcontractor does not resolve.");
  if(!str(d?.serviceOrAsset))add(issues,"REVIEW","DEPENDENCY_ASSET_MISSING",p,"Dependent service, asset, system, or data flow missing.");
  if(!str(d?.criticality))add(issues,"REVIEW","DEPENDENCY_CRITICALITY_MISSING",p,"Dependency criticality missing.");
  if(d?.singlePointOfFailure===true&&!str(d?.contingencyReference))add(issues,"BLOCKER","SPOF_CONTINGENCY_MISSING",p,"Single point of failure has no contingency reference.");
  if(d?.concentration===true&&!str(d?.diversificationPlan))add(issues,"REVIEW","DEPENDENCY_DIVERSIFICATION_MISSING",p,"Concentration exposure lacks diversification plan.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:367,audit:"Supplier subcontractor oversight and fourth-party risk",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,subcontractors:subcontractors.length,dependencies:dependencies.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1"}],subcontractors:[{id:"sub1",supplierId:"s1",legalName:"Downstream Co",serviceScope:"Data hosting",riskTier:"high",critical:true,criticalityRationale:"Hosts critical workload",status:"active",approvalStatus:"approved",approvalReference:"approval/1",notificationRequired:true,notifiedAt:"2026-11-01",notificationDueAt:"2026-11-10",noticeEvidence:"notice/1",flowDownRequired:true,flowDownObligations:"Security and incident clauses",flowDownEvidence:"contract/1",dataAccess:true,dataHandlingAssessment:"privacy/1",securityAccess:true,securityAssuranceReference:"security/1",monitoringRequired:true,monitoringOwner:"Vendor Risk",lastReviewedAt:"2026-12-01",nextReviewDueAt:"2027-03-01"}],dependencies:[{supplierId:"s1",subcontractorId:"sub1",serviceOrAsset:"Primary data store",criticality:"high"}]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.subcontractors[0].approvalStatus="pending";
 if(evaluate(bad).status!=="BLOCKED")throw new Error("active unapproved downstream provider should BLOCK");
 return "2 self-tests passed";
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase367-audit.mjs --input register.json [--output report.json] [--self-test]");const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),v=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],v);else process.stdout.write(v);process.exitCode=r.status==="BLOCKED"?2:r.status==="REVIEW"?1:0;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

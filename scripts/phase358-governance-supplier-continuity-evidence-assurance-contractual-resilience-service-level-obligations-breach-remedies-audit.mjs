#!/usr/bin/env node
/** Phase 358 — Contractual resilience commitments, service levels, and breach remedies. Read-only metadata audit. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"?v.trim():"";
const validDate=v=>Number.isFinite(Date.parse(v));
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue); if(!Number.isFinite(now)) throw new Error("Invalid nowValue");
 const suppliers=arr(input?.suppliers), contracts=arr(input?.contracts), issues=[];
 const ids=new Set(suppliers.map(x=>str(x.id)).filter(Boolean));
 const add=(severity,code,id,message)=>issues.push({severity,code,recordId:str(id)||null,message});
 for(const c of contracts){
  const id=str(c.id), sid=str(c.supplierId);
  if(!id)add("BLOCKER","CONTRACT_ID_MISSING",id,"Contract has no stable identifier.");
  if(!ids.has(sid))add("BLOCKER","CONTRACT_SUPPLIER_UNRESOLVED",id,"Contract supplier does not resolve to the supplier register.");
  for(const [field,code,label] of [["owner","CONTRACT_OWNER_MISSING","accountable contract owner"],["effectiveDate","EFFECTIVE_DATE_MISSING","effective date"],["expiryDate","EXPIRY_DATE_MISSING","expiry/renewal date"],["serviceScope","SERVICE_SCOPE_MISSING","covered service scope"]]){
   if(!str(c[field]))add("REVIEW",code,id,label+" is missing.");
  }
  if(c.effectiveDate&&c.expiryDate&&validDate(c.effectiveDate)&&validDate(c.expiryDate)&&Date.parse(c.expiryDate)<=Date.parse(c.effectiveDate))add("BLOCKER","CONTRACT_DATE_ORDER_INVALID",id,"Contract expiry must follow its effective date.");
  if(c.expiryDate&&validDate(c.expiryDate)&&Date.parse(c.expiryDate)<now&&c.status!=="terminated")add("REVIEW","CONTRACT_EXPIRED_UNRESOLVED",id,"Contract expiry is in the past but status is not terminated.");
  if(!str(c.continuityCommitment))add("REVIEW","CONTINUITY_COMMITMENT_MISSING",id,"Contractual continuity commitment is not recorded.");
  if(!str(c.disasterRecoveryObligation))add("REVIEW","DR_OBLIGATION_MISSING",id,"Disaster recovery obligation is not recorded.");
  if(!str(c.securityIncidentNotice))add("REVIEW","INCIDENT_NOTICE_MISSING",id,"Security/availability incident notice obligation is not recorded.");
  if(!str(c.slaReference))add("REVIEW","SLA_REFERENCE_MISSING",id,"Service-level schedule/reference is missing.");
  if(!str(c.measurementMethod))add("REVIEW","SLA_MEASUREMENT_MISSING",id,"SLA measurement method is not recorded.");
  if(!str(c.serviceCreditOrRemedy))add("REVIEW","BREACH_REMEDY_MISSING",id,"Service credit or other breach remedy is not recorded.");
  if(!str(c.materialBreachTermination))add("REVIEW","BREACH_TERMINATION_MISSING",id,"Material-breach termination rights/process are not recorded.");
  if(!str(c.auditRights))add("REVIEW","AUDIT_RIGHTS_MISSING",id,"Audit/assurance rights are not recorded.");
  if(c.lastReviewedAt&&(!validDate(c.lastReviewedAt)||Date.parse(c.lastReviewedAt)>now))add("REVIEW","CONTRACT_REVIEW_DATE_INVALID",id,"Contract review date is invalid or in the future.");
  if(c.critical===true&&(!str(c.continuityEvidence)||!str(c.slaEvidence)))add("BLOCKER","CRITICAL_CONTRACT_EVIDENCE_MISSING",id,"Critical supplier contract lacks continuity or SLA evidence references.");
  if(c.critical===true&&c.exceptionAccepted===true&&(!str(c.exceptionApprover)||!c.exceptionExpiry||!validDate(c.exceptionExpiry)||Date.parse(c.exceptionExpiry)<=now))add("BLOCKER","CONTRACT_EXCEPTION_INVALID",id,"Critical contract exception lacks approver or a future expiry.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:358,audit:"contractual-resilience-service-level-obligations-breach-remedies",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,contracts:contracts.length,blockerCount:blockers,reviewCount:issues.length-blockers}};
}
function selfTest(){
 const ok=evaluate({suppliers:[{id:"s1"}],contracts:[{id:"c1",supplierId:"s1",owner:"Legal",effectiveDate:"2025-01-01",expiryDate:"2028-01-01",serviceScope:"hosting",continuityCommitment:"C1",disasterRecoveryObligation:"DR1",securityIncidentNotice:"24h",slaReference:"SLA1",measurementMethod:"monthly",serviceCreditOrRemedy:"credits",materialBreachTermination:"clause 9",auditRights:"annual",critical:true,continuityEvidence:"E1",slaEvidence:"E2"}]});
 if(ok.status!=="PASS")throw new Error("Complete fixture should PASS");
 const bad=evaluate({suppliers:[],contracts:[{id:"c",supplierId:"unknown",critical:true}]});
 if(bad.status!=="BLOCKED")throw new Error("Deficient fixture should BLOCK");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv.includes("--input")){const i=process.argv.indexOf("--input");const report=evaluate(JSON.parse(fs.readFileSync(process.argv[i+1],"utf8")));const o=process.argv.indexOf("--output");if(o>=0)fs.writeFileSync(process.argv[o+1],JSON.stringify(report,null,2)+"\n");else console.log(JSON.stringify(report,null,2));}
else{console.error("Usage: node phase358-...mjs --input contracts.json [--output report.json] | --self-test");process.exitCode=2;}

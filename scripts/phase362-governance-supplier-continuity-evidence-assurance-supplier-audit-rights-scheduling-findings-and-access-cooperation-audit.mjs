#!/usr/bin/env node
/**
 * Phase 362 — Supplier audit rights, scheduling, findings and access cooperation.
 * Read-only metadata checks; no contracts, audit evidence or systems are accessed.
 */
import fs from "node:fs";
const t=v=>typeof v==="string"?v.trim():"";
const d=v=>{if(!t(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
const add=(issues,severity,code,path,message)=>issues.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=d(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[], suppliers=arr(input?.suppliers), contracts=arr(input?.contracts), audits=arr(input?.audits), findings=arr(input?.findings);
 const sids=new Set(suppliers.map(x=>t(x?.id)).filter(Boolean));
 const cids=new Set(contracts.map(x=>t(x?.id)).filter(Boolean));
 const aids=new Set();
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier records supplied.");
 for(const [i,s] of suppliers.entries()){
  const p=`suppliers[${i}]`;
  if(!t(s?.id))add(issues,"BLOCKER","SUPPLIER_ID_MISSING",p,"Supplier ID missing.");
  if(!t(s?.owner))add(issues,"REVIEW","SUPPLIER_OWNER_MISSING",p,"Internal relationship owner missing.");
 }
 for(const [i,c] of contracts.entries()){
  const p=`contracts[${i}]`;
  if(!t(c?.id))add(issues,"BLOCKER","CONTRACT_ID_MISSING",p,"Contract ID missing.");
  if(!sids.has(t(c?.supplierId)))add(issues,"BLOCKER","CONTRACT_SUPPLIER_UNRESOLVED",p,"Contract supplier reference does not resolve.");
  if(c?.auditRight!==true)add(issues,"REVIEW","AUDIT_RIGHT_NOT_CONFIRMED",p,"Contract register does not confirm an audit right.");
  if(!t(c?.auditScope))add(issues,"REVIEW","AUDIT_SCOPE_MISSING",p,"Permitted audit scope is not recorded.");
  if(!t(c?.noticePeriod))add(issues,"REVIEW","NOTICE_PERIOD_MISSING",p,"Audit notice period is not recorded.");
  if(!t(c?.accessObligations))add(issues,"REVIEW","ACCESS_OBLIGATIONS_MISSING",p,"Supplier access/cooperation obligations are not described.");
  if(!t(c?.remedy))add(issues,"REVIEW","REMEDY_MISSING",p,"Remedy for denied or obstructed audit access is not recorded.");
  const expiry=d(c?.expiresAt);
  if(expiry!==null&&expiry<now)add(issues,"BLOCKER","CONTRACT_EXPIRED",p,"Contract is expired; audit-right availability requires confirmation.");
  if(c?.auditRight===true&&!t(c?.auditRightReference))add(issues,"REVIEW","AUDIT_RIGHT_REFERENCE_MISSING",p,"Evidence reference for contractual audit right is missing.");
 }
 for(const [i,a] of audits.entries()){
  const p=`audits[${i}]`,id=t(a?.id);
  if(!id)add(issues,"BLOCKER","AUDIT_ID_MISSING",p,"Audit ID missing.");
  else if(aids.has(id))add(issues,"BLOCKER","AUDIT_ID_DUPLICATE",p,"Audit ID duplicated.");else aids.add(id);
  if(!sids.has(t(a?.supplierId)))add(issues,"BLOCKER","AUDIT_SUPPLIER_UNRESOLVED",p,"Audit supplier reference does not resolve.");
  if(!cids.has(t(a?.contractId)))add(issues,"REVIEW","AUDIT_CONTRACT_UNRESOLVED",p,"Audit does not reference a supplied contract.");
  if(!t(a?.owner))add(issues,"REVIEW","AUDIT_OWNER_MISSING",p,"Audit owner missing.");
  if(!t(a?.scope))add(issues,"REVIEW","AUDIT_SCOPE_UNDEFINED",p,"Audit scope missing.");
  const planned=d(a?.plannedAt),notice=d(a?.noticeSentAt);
  if(planned===null)add(issues,"REVIEW","AUDIT_DATE_MISSING",p,"Planned audit date missing.");
  if(notice===null)add(issues,"REVIEW","NOTICE_EVIDENCE_MISSING",p,"Notice date/evidence missing.");
  else if(planned!==null&&notice>planned)add(issues,"REVIEW","NOTICE_AFTER_PLANNED_DATE",p,"Notice was recorded after the planned audit date.");
  if(a?.accessRequired===true&&a?.accessConfirmed!==true)add(issues,"REVIEW","ACCESS_NOT_CONFIRMED",p,"Required supplier access is not confirmed.");
  if(a?.accessDenied===true||a?.obstructed===true){
   if(!t(a?.escalationOwner)||!t(a?.escalationReference))add(issues,"BLOCKER","ACCESS_OBSTRUCTION_UNRESOLVED",p,"Denied/obstructed access lacks an escalation owner or record reference.");
  }
  if(["completed","closed"].includes(t(a?.status).toLowerCase())&&!t(a?.reportReference))
   add(issues,"REVIEW","AUDIT_REPORT_MISSING",p,"Completed audit has no report reference.");
  if(a?.status==="completed"&&a?.findingsRecorded!==true)
   add(issues,"REVIEW","FINDINGS_DISPOSITION_UNCONFIRMED",p,"Completed audit has no explicit findings disposition.");
 }
 const findingIds=new Set();
 for(const [i,f] of findings.entries()){
  const p=`findings[${i}]`,id=t(f?.id),status=t(f?.status).toLowerCase();
  if(!id)add(issues,"BLOCKER","FINDING_ID_MISSING",p,"Finding ID missing.");
  else if(findingIds.has(id))add(issues,"BLOCKER","FINDING_ID_DUPLICATE",p,"Finding ID duplicated.");else findingIds.add(id);
  if(!aids.has(t(f?.auditId)))add(issues,"REVIEW","FINDING_AUDIT_UNRESOLVED",p,"Finding does not resolve to a supplied audit.");
  if(!t(f?.owner))add(issues,"REVIEW","FINDING_OWNER_MISSING",p,"Finding owner missing.");
  if(!d(f?.dueAt))add(issues,"REVIEW","FINDING_DUE_DATE_MISSING",p,"Finding due date missing.");
  else if(d(f.dueAt)<now&&!["closed","accepted"].includes(status))add(issues,"BLOCKER","FINDING_OVERDUE",p,"Open finding is overdue.");
  if(status==="closed"&&!t(f?.closureEvidence))add(issues,"REVIEW","CLOSURE_EVIDENCE_MISSING",p,"Closed finding lacks closure evidence reference.");
  if(status==="accepted"&&(!t(f?.riskOwner)||!d(f?.acceptanceExpiresAt)))add(issues,"REVIEW","RISK_ACCEPTANCE_INCOMPLETE",p,"Accepted finding lacks risk owner or expiry.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:362,audit:"Supplier audit rights, scheduling, findings and access cooperation",readOnly:true,mutated:false,
  evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
  summary:{suppliers:suppliers.length,contracts:contracts.length,audits:audits.length,findings:findings.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1",owner:"Vendor manager"}],contracts:[{id:"c1",supplierId:"s1",auditRight:true,auditScope:"controls",noticePeriod:"30 days",accessObligations:"provide access",remedy:"escalate",auditRightReference:"contract#12",expiresAt:"2028-01-01"}],audits:[{id:"a1",supplierId:"s1",contractId:"c1",owner:"Audit lead",scope:"security",plannedAt:"2027-03-01",noticeSentAt:"2027-01-01",accessRequired:true,accessConfirmed:true,status:"completed",reportReference:"audit/1",findingsRecorded:true}],findings:[]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.audits[0].accessDenied=true;
 if(evaluate(bad).status!=="BLOCKED")throw new Error("unresolved obstruction should BLOCK");
 return "2 self-tests passed";
}
function main(){
 const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase362...mjs --input register.json [--output report.json] [--self-test]");
 const result=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),s=JSON.stringify(result,null,2)+"\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],s);else process.stdout.write(s);
 process.exitCode=result.status==="BLOCKED"?2:result.status==="REVIEW"?1:0;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

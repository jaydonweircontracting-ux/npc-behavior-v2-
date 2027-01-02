#!/usr/bin/env node
/**
 * Phase 320 — Supplier continuity contractual obligations, SLA, breach and remedy audit.
 * Local, deterministic, read-only register audit.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(!s(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(a,code,severity,message,ref=null)=>a.push({code,severity,message,...(ref?{ref}:{})});
export function evaluate(input={},nowValue=Date.now()){
 const issues=[],contracts=arr(input.contracts),obligations=arr(input.obligations),slas=arr(input.slas),
 measures=arr(input.measurements),breaches=arr(input.breaches),remedies=arr(input.remedies),
 notices=arr(input.notices),suppliers=arr(input.suppliers);
 const contractMap=new Map(),obligationMap=new Map(),breachMap=new Map(),supplierIds=new Set(suppliers.map(x=>s(x.id)).filter(Boolean));
 const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 for(const c of contracts){const id=s(c.id);if(!id){add(issues,"CONTRACT_ID_MISSING","ERROR","Contract has no identifier.");continue;}
  if(contractMap.has(id))add(issues,"CONTRACT_ID_DUPLICATE","ERROR","Contract identifier is duplicated.",id);
  contractMap.set(id,c);
  if(!supplierIds.has(s(c.supplierId)))add(issues,"CONTRACT_SUPPLIER_DANGLING","ERROR","Contract references an unknown supplier.",id);
  if(!s(c.owner))add(issues,"CONTRACT_OWNER_MISSING","ERROR","Contract has no accountable owner.",id);
  if(!s(c.version))add(issues,"CONTRACT_VERSION_MISSING","ERROR","Contract version is missing.",id);
  const start=dt(c.effectiveAt),end=dt(c.expiresAt);
  if(!start)add(issues,"CONTRACT_START_INVALID","ERROR","Contract effective date is missing or invalid.",id);
  if(c.expiresAt&&!end)add(issues,"CONTRACT_END_INVALID","ERROR","Contract expiry date is invalid.",id);
  if(start&&end&&end<=start)add(issues,"CONTRACT_DATE_ORDER","ERROR","Contract expiry must follow its effective date.",id);
  if(c.status==="active"&&end&&end<now)add(issues,"CONTRACT_EXPIRED_ACTIVE","ERROR","Expired contract remains active.",id);
  if(c.status==="active"&&!s(c.evidenceId))add(issues,"CONTRACT_EVIDENCE_MISSING","ERROR","Active contract has no evidence reference.",id);
 }
 for(const o of obligations){const id=s(o.id);if(!id){add(issues,"OBLIGATION_ID_MISSING","ERROR","Contract obligation has no identifier.");continue;}
  if(obligationMap.has(id))add(issues,"OBLIGATION_ID_DUPLICATE","ERROR","Obligation identifier is duplicated.",id);
  obligationMap.set(id,o);
  if(!contractMap.has(s(o.contractId)))add(issues,"OBLIGATION_CONTRACT_DANGLING","ERROR","Obligation references an unknown contract.",id);
  if(!s(o.description))add(issues,"OBLIGATION_DESCRIPTION_MISSING","ERROR","Obligation description is missing.",id);
  if(!s(o.responsibleParty))add(issues,"OBLIGATION_PARTY_MISSING","ERROR","Obligation responsible party is missing.",id);
  if(!["supplier","customer","shared"].includes(s(o.partyType)))add(issues,"OBLIGATION_PARTY_TYPE_INVALID","ERROR","Obligation partyType must be supplier, customer or shared.",id);
  if(!s(o.dueRule)&&!dt(o.dueAt))add(issues,"OBLIGATION_DUE_MISSING","ERROR","Obligation has neither a due rule nor a due date.",id);
  if(o.status==="complete"&&!s(o.completionEvidenceId))add(issues,"OBLIGATION_COMPLETION_EVIDENCE_MISSING","ERROR","Completed obligation has no completion evidence.",id);
  if(o.status!=="complete"&&dt(o.dueAt)&&dt(o.dueAt)<now)add(issues,"OBLIGATION_OVERDUE","ERROR","Contract obligation is overdue.",id);
 }
 for(const sla of slas){const id=s(sla.id);
  if(!contractMap.has(s(sla.contractId)))add(issues,"SLA_CONTRACT_DANGLING","ERROR","SLA references an unknown contract.",id||null);
  if(!s(sla.name))add(issues,"SLA_NAME_MISSING","ERROR","SLA name is missing.",id||null);
  if(!s(sla.unit))add(issues,"SLA_UNIT_MISSING","ERROR","SLA measurement unit is missing.",id||null);
  if(!Number.isFinite(Number(sla.target)))add(issues,"SLA_TARGET_INVALID","ERROR","SLA target is missing or non-numeric.",id||null);
  if(!["higher","lower","equal"].includes(s(sla.direction)))add(issues,"SLA_DIRECTION_INVALID","ERROR","SLA direction must be higher, lower or equal.",id||null);
  if(!s(sla.measurementWindow))add(issues,"SLA_WINDOW_MISSING","ERROR","SLA measurement window is missing.",id||null);
  if(sla.status==="active"&&!s(sla.owner))add(issues,"SLA_OWNER_MISSING","ERROR","Active SLA has no owner.",id||null);
 }
 for(const m of measures){const id=s(m.id),sla=slas.find(x=>s(x.id)===s(m.slaId));
  if(!sla)add(issues,"MEASUREMENT_SLA_DANGLING","ERROR","Measurement references an unknown SLA.",id||null);
  if(!dt(m.periodStart)||!dt(m.periodEnd)||dt(m.periodEnd)<=dt(m.periodStart))add(issues,"MEASUREMENT_PERIOD_INVALID","ERROR","Measurement period is missing or invalid.",id||null);
  if(!Number.isFinite(Number(m.value)))add(issues,"MEASUREMENT_VALUE_INVALID","ERROR","Measurement value is missing or non-numeric.",id||null);
  if(!s(m.evidenceId))add(issues,"MEASUREMENT_EVIDENCE_MISSING","ERROR","Measurement has no supporting evidence.",id||null);
  if(sla&&Number.isFinite(Number(m.value))&&Number.isFinite(Number(sla.target))){
   const pass=sla.direction==="higher"?Number(m.value)>=Number(sla.target):sla.direction==="lower"?Number(m.value)<=Number(sla.target):Number(m.value)===Number(sla.target);
   if(!pass)add(issues,"SLA_TARGET_MISSED","REVIEW","Measured service level misses the contractual target.",id||null);
  }
 }
 for(const b of breaches){const id=s(b.id);if(!id){add(issues,"BREACH_ID_MISSING","ERROR","Contract breach has no identifier.");continue;}
  if(breachMap.has(id))add(issues,"BREACH_ID_DUPLICATE","ERROR","Breach identifier is duplicated.",id);
  breachMap.set(id,b);
  if(!contractMap.has(s(b.contractId)))add(issues,"BREACH_CONTRACT_DANGLING","ERROR","Breach references an unknown contract.",id);
  if(!s(b.description))add(issues,"BREACH_DESCRIPTION_MISSING","ERROR","Breach description is missing.",id);
  if(!dt(b.detectedAt))add(issues,"BREACH_DATE_INVALID","ERROR","Breach detection date is missing or invalid.",id);
  if(!s(b.severity))add(issues,"BREACH_SEVERITY_MISSING","ERROR","Breach severity is missing.",id);
  if(!s(b.owner))add(issues,"BREACH_OWNER_MISSING","ERROR","Breach has no accountable owner.",id);
  if(b.status==="closed"&&!dt(b.closedAt))add(issues,"BREACH_CLOSURE_DATE_MISSING","ERROR","Closed breach has no closure date.",id);
  if(b.status==="closed"&&!s(b.closureEvidenceId))add(issues,"BREACH_CLOSURE_EVIDENCE_MISSING","ERROR","Closed breach has no closure evidence.",id);
 }
 for(const r of remedies){const id=s(r.id);
  if(!breachMap.has(s(r.breachId)))add(issues,"REMEDY_BREACH_DANGLING","ERROR","Remedy references an unknown breach.",id||null);
  if(!s(r.type))add(issues,"REMEDY_TYPE_MISSING","ERROR","Remedy type is missing.",id||null);
  if(!s(r.owner))add(issues,"REMEDY_OWNER_MISSING","ERROR","Remedy has no owner.",id||null);
  if(!dt(r.dueAt))add(issues,"REMEDY_DUE_INVALID","ERROR","Remedy due date is missing or invalid.",id||null);
  if(r.status==="complete"&&!s(r.completionEvidenceId))add(issues,"REMEDY_EVIDENCE_MISSING","ERROR","Completed remedy has no evidence.",id||null);
  if(r.status!=="complete"&&dt(r.dueAt)&&dt(r.dueAt)<now)add(issues,"REMEDY_OVERDUE","ERROR","Contract remedy is overdue.",id||null);
 }
 for(const n of notices){const id=s(n.id);
  if(!contractMap.has(s(n.contractId)))add(issues,"NOTICE_CONTRACT_DANGLING","ERROR","Contract notice references an unknown contract.",id||null);
  if(!s(n.noticeType))add(issues,"NOTICE_TYPE_MISSING","ERROR","Notice type is missing.",id||null);
  if(!dt(n.issuedAt))add(issues,"NOTICE_DATE_INVALID","ERROR","Notice issue date is missing or invalid.",id||null);
  if(!s(n.recipient))add(issues,"NOTICE_RECIPIENT_MISSING","ERROR","Notice recipient is missing.",id||null);
  if(!s(n.deliveryEvidenceId))add(issues,"NOTICE_DELIVERY_EVIDENCE_MISSING","ERROR","Notice delivery evidence is missing.",id||null);
 }
 const errors=issues.filter(x=>x.severity==="ERROR").length,reviews=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":reviews?"REVIEW":"PASS",issues,
 summary:{contracts:contracts.length,obligations:obligations.length,slas:slas.length,measurements:measures.length,breaches:breaches.length,remedies:remedies.length,notices:notices.length,errors,reviewItems:reviews}};
}
function selfTest(){const r=evaluate({suppliers:[{id:"s1"}],contracts:[{id:"c1",supplierId:"s1",owner:"Owner",version:"1",effectiveAt:"2026-01-01",expiresAt:"2027-01-01",status:"active",evidenceId:"ev1"}],
 slas:[{id:"sla1",contractId:"c1",name:"Availability",unit:"percent",target:99,direction:"higher",measurementWindow:"monthly",status:"active",owner:"Ops"}],
 measurements:[{id:"m1",slaId:"sla1",periodStart:"2026-02-01",periodEnd:"2026-03-01",value:99.5,evidenceId:"ev2"}]},Date.parse("2026-03-02"));
 if(r.status!=="PASS")throw new Error(JSON.stringify(r));return r;}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){selfTest();process.stdout.write("PASS self-test\\n");return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase320-*.mjs --input contract-register.json [--output report.json] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),json=JSON.stringify(r,null,2)+"\\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],json);else process.stdout.write(json);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(import.meta.url===new URL(process.argv[1],"file:").href)main();

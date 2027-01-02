#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.remedies)){add("INVALID_REGISTER","BLOCKER","Input must contain a remedies array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,r] of input.remedies.entries()){
  const id=typeof r?.id==="string"?r.id:String(i);
  if(!r||typeof r!=="object"){add("INVALID_RECORD","BLOCKER","Remedy record must be an object.",id);continue;}
  for(const k of ["id","supplier","breachReference","contractualRemedy","remedyOwner","status","identifiedAt"])if(r[k]===undefined||r[k]===null||r[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(r.id))add("DUPLICATE_ID","BLOCKER","Remedy IDs must be unique.",id);ids.add(r.id);
  for(const k of ["identifiedAt","dueAt","appliedAt","verifiedAt"])if(r[k]&&Number.isNaN(Date.parse(r[k])))add("INVALID_DATE","BLOCKER",k+" must be a parseable date.",id);
  if(r.dueAt&&r.identifiedAt&&Date.parse(r.dueAt)<Date.parse(r.identifiedAt))add("INVALID_REMEDY_DUE_DATE","BLOCKER","Remedy due date precedes breach identification.",id);
  if(r.status==="applied"&&!r.appliedAt)add("APPLICATION_DATE_MISSING","HIGH","Applied remedy has no application date.",id);
  if(r.status==="applied"&&r.applicationEvidence===undefined)add("APPLICATION_EVIDENCE_MISSING","HIGH","Applied remedy has no application evidence.",id);
  if(r.status==="closed"&&!r.closureEvidence)add("CLOSURE_EVIDENCE_MISSING","BLOCKER","Closed remedy lacks closure evidence.",id);
  if(r.status==="closed"&&r.effectivenessVerified!==true)add("EFFECTIVENESS_UNVERIFIED","HIGH","Remedy closure effectiveness is not verified.",id);
  if(r.status!=="closed"&&r.dueAt&&Date.parse(r.dueAt)<Date.now())add("REMEDY_OVERDUE","HIGH","Remedy is overdue and remains open.",id);
  if(r.remedyType==="service-credit"){
   if(r.creditAmount===undefined||!Number.isFinite(r.creditAmount)||r.creditAmount<0)add("INVALID_CREDIT_AMOUNT","BLOCKER","Service credit requires a non-negative numeric creditAmount.",id);
   if(!r.creditCurrency)add("CREDIT_CURRENCY_MISSING","BLOCKER","Service credit currency is missing.",id);
   if(r.creditAmount>0&&r.creditApplied!==true)add("SERVICE_CREDIT_NOT_APPLIED","HIGH","Calculated service credit is not recorded as applied.",id);
   if(r.creditApplied===true&&!r.creditEvidence)add("CREDIT_EVIDENCE_MISSING","HIGH","Applied service credit lacks supporting evidence.",id);
  }
  if(r.remedyRequired===true&&r.status==="not-required"&&!r.waiverApproval)add("REMEDY_WAIVER_UNAPPROVED","BLOCKER","Required remedy marked not-required lacks approved waiver.",id);
  if(r.recoveryOutcome==="unsuccessful"&&!r.escalationReference)add("UNSUCCESSFUL_REMEDY_NOT_ESCALATED","HIGH","Unsuccessful remedy lacks escalation reference.",id);
  if(r.customerNotificationRequired===true&&r.customerNotified!==true)add("CUSTOMER_NOTIFICATION_MISSING","HIGH","Required customer notification is not evidenced.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.remedies.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={remedies:[{id:"r1",supplier:"Supplier A",breachReference:"breach-1",contractualRemedy:"Service credit",remedyOwner:"Vendor manager",status:"closed",identifiedAt:"2026-01-01",dueAt:"2026-02-01",appliedAt:"2026-01-15",applicationEvidence:"credit-note-1",closureEvidence:"close-1",effectivenessVerified:true,remedyType:"service-credit",creditAmount:500,creditCurrency:"CAD",creditApplied:true,creditEvidence:"ledger-1"}]};
 const bad={remedies:[{id:"r1",supplier:"Supplier A",breachReference:"breach-1",contractualRemedy:"Service credit",remedyOwner:"Vendor manager",status:"closed",identifiedAt:"2026-01-01",remedyType:"service-credit",creditAmount:-10}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase291 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase291-governance-supplier-performance-remedies-service-credits-effectiveness-audit.mjs --input remedies.json [--output report.json] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

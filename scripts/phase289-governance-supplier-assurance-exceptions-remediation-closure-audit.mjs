#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.exceptions)){add("INVALID_REGISTER","BLOCKER","Input must contain an exceptions array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,e] of input.exceptions.entries()){
  const id=typeof e?.id==="string"?e.id:String(i);
  if(!e||typeof e!=="object"){add("INVALID_RECORD","BLOCKER","Exception entry must be an object.",id);continue;}
  for(const k of ["id","supplier","requirement","reason","riskOwner","approvedBy","approvedAt","expiresAt","status","remediationPlan"])if(e[k]===undefined||e[k]===null||e[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(e.id))add("DUPLICATE_ID","BLOCKER","Exception IDs must be unique.",id);ids.add(e.id);
  if(e.approvedAt&&Number.isNaN(Date.parse(e.approvedAt)))add("INVALID_APPROVAL_DATE","BLOCKER","approvedAt must be a parseable date.",id);
  if(e.expiresAt&&Number.isNaN(Date.parse(e.expiresAt)))add("INVALID_EXPIRY_DATE","BLOCKER","expiresAt must be a parseable date.",id);
  if(e.approvedAt&&e.expiresAt&&Date.parse(e.expiresAt)<Date.parse(e.approvedAt))add("INVALID_EXCEPTION_PERIOD","BLOCKER","Exception expiry precedes approval.",id);
  if(e.expiresAt&&Date.parse(e.expiresAt)<Date.now()&&e.status!=="closed")add("EXCEPTION_EXPIRED","HIGH","Exception has expired but remains open.",id);
  if(e.status==="open"&&!e.remediationDueAt)add("REMEDIATION_DUE_DATE_MISSING","HIGH","Open exception has no remediation due date.",id);
  if(e.status==="closed"&&!e.closureEvidence)add("CLOSURE_EVIDENCE_MISSING","BLOCKER","Closed exception has no closure evidence.",id);
  if(e.status==="closed"&&e.effectivenessVerified!==true)add("CLOSURE_NOT_EFFECTIVENESS_VERIFIED","HIGH","Closure effectiveness has not been verified.",id);
  if(e.residualRisk==="critical"&&!e.executiveAcceptance)add("CRITICAL_RISK_NOT_ACCEPTED","BLOCKER","Critical residual risk lacks executive acceptance.",id);
  if(e.reassessmentRequired===true&&!e.reassessedAt)add("REASSESSMENT_MISSING","HIGH","Required risk reassessment is not recorded.",id);
  if(e.remediationOverdue===true&&e.status!=="closed")add("REMEDIATION_OVERDUE","HIGH","Remediation is overdue.",id);
  if(e.status==="open"&&e.expiresAt&&!e.approvedBy)add("APPROVAL_UNTRACEABLE","BLOCKER","Open exception approval is not attributable.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.exceptions.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={exceptions:[{id:"x1",supplier:"Supplier A",requirement:"Annual assurance",reason:"Temporary gap",riskOwner:"Vendor risk",approvedBy:"CRO",approvedAt:"2026-01-01",expiresAt:"2099-01-01",status:"closed",remediationPlan:"Completed",closureEvidence:"ticket-123",effectivenessVerified:true}]};
 const bad={exceptions:[{id:"x1",supplier:"Supplier A",requirement:"Assurance",reason:"Gap",riskOwner:"Risk",approvedBy:"CRO",approvedAt:"2026-02-01",expiresAt:"2026-01-01",status:"closed",remediationPlan:"Fix"}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase289 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase289-governance-supplier-assurance-exceptions-remediation-closure-audit.mjs --input <register.json> [--output <report.json>] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

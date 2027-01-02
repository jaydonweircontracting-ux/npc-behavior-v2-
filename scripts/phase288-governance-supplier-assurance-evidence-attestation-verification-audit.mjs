#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.evidence)){add("INVALID_REGISTER","BLOCKER","Input must contain an evidence array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,e] of input.evidence.entries()){
  const id=typeof e?.id==="string"?e.id:String(i);
  if(!e||typeof e!=="object"){add("INVALID_RECORD","BLOCKER","Evidence entry must be an object.",id);continue;}
  for(const k of ["id","supplier","serviceScope","evidenceType","issuer","issuedAt","validUntil","reviewer","independence","verified","sourceReference"])if(e[k]===undefined||e[k]===null||e[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(e.id))add("DUPLICATE_ID","BLOCKER","Evidence IDs must be unique.",id);ids.add(e.id);
  if(e.issuedAt&&Number.isNaN(Date.parse(e.issuedAt)))add("INVALID_ISSUE_DATE","BLOCKER","issuedAt must be a parseable date.",id);
  if(e.validUntil&&Number.isNaN(Date.parse(e.validUntil)))add("INVALID_VALIDITY_DATE","BLOCKER","validUntil must be a parseable date.",id);
  if(e.issuedAt&&e.validUntil&&Date.parse(e.validUntil)<Date.parse(e.issuedAt))add("INVALID_VALIDITY_RANGE","BLOCKER","validUntil precedes issuedAt.",id);
  if(e.validUntil&&Date.parse(e.validUntil)<Date.now())add("EVIDENCE_EXPIRED","HIGH","Assurance evidence is expired.",id);
  if(e.verified!==true)add("NOT_INDEPENDENTLY_VERIFIED","HIGH","Evidence has not been marked independently verified.",id);
  if(e.independence==="self-attested"||e.independence==="unknown")add("REVIEWER_INDEPENDENCE_WEAK","HIGH","Reviewer independence is insufficient or unknown.",id);
  if(e.scopeMatch===false)add("SCOPE_MISMATCH","BLOCKER","Evidence does not cover the contracted service scope.",id);
  if(e.authenticity==="unverified"||e.authenticity==="disputed")add("AUTHENTICITY_UNCONFIRMED","HIGH","Evidence authenticity is unconfirmed or disputed.",id);
  if(e.compensatingControlRequired===true&&!e.compensatingControl)add("COMPENSATING_CONTROL_MISSING","HIGH","Evidence gap has no compensating control.",id);
  if(e.sourceReference&&typeof e.sourceReference!=="string")add("INVALID_SOURCE_REFERENCE","BLOCKER","sourceReference must be a string.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.evidence.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={evidence:[{id:"e1",supplier:"Supplier A",serviceScope:"Hosting",evidenceType:"SOC report",issuer:"Auditor",issuedAt:"2026-01-01",validUntil:"2099-01-01",reviewer:"Risk",independence:"independent",verified:true,sourceReference:"vault://e1",scopeMatch:true,authenticity:"confirmed"}]};
 const bad={evidence:[{id:"e1",supplier:"Supplier A",serviceScope:"Hosting",evidenceType:"SOC report",issuer:"Auditor",issuedAt:"2026-01-01",validUntil:"bad",reviewer:"Risk",independence:"unknown",verified:false,sourceReference:"vault://e1"}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase288 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase288-governance-supplier-assurance-evidence-attestation-verification-audit.mjs --input <register.json> [--output <report.json>] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

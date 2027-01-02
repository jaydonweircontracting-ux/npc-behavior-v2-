#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const REQUIRED=["id","name","owner","criticality","dependencies","singlePointOfFailure","fallback","lastReviewedAt"];
const VALID=new Set(["critical","high","medium","low"]);
function evaluate(input){
 const issues=[];
 const add=(code,severity,message,recordId=null)=>issues.push({code,severity,message,recordId});
 if(!input||typeof input!=="object"||!Array.isArray(input.dependencies)){add("INVALID_REGISTER","BLOCKER","Input must contain a dependencies array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,r] of input.dependencies.entries()){
  const id=typeof r?.id==="string"?r.id:String(i);
  if(!r||typeof r!=="object"){add("INVALID_RECORD","BLOCKER","Dependency entry must be an object.",id);continue;}
  for(const k of REQUIRED)if(r[k]===undefined||r[k]===null||r[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(r.id))add("DUPLICATE_ID","BLOCKER","Dependency IDs must be unique.",id);ids.add(r.id);
  if(!VALID.has(r.criticality))add("INVALID_CRITICALITY","BLOCKER","Criticality must be critical, high, medium, or low.",id);
  if(!Array.isArray(r.dependencies))add("INVALID_DEPENDENCIES","BLOCKER","dependencies must be an array.",id);
  if(r.singlePointOfFailure===true&&(!r.fallback||r.fallback==="none"))add("UNMITIGATED_SINGLE_POINT","HIGH","Single point of failure has no documented fallback.",id);
  if(r.fallback==="none"&&["critical","high"].includes(r.criticality))add("NO_FALLBACK","HIGH","Critical/high dependency has no fallback strategy.",id);
  if(r.lastReviewedAt&&Number.isNaN(Date.parse(r.lastReviewedAt)))add("INVALID_REVIEW_DATE","BLOCKER","lastReviewedAt must be a parseable date.",id);
  if(r.concentrationRisk==="high"&&!r.mitigation)add("CONCENTRATION_WITHOUT_MITIGATION","HIGH","High concentration risk lacks a mitigation plan.",id);
  if(r.geographicDependency===true&&!r.region)add("REGION_UNSPECIFIED","MEDIUM","Geographic dependency has no assigned region.",id);
  if(r.substitutability==="none"&&!r.contingency)add("NO_SUBSTITUTION_CONTINGENCY","HIGH","Non-substitutable dependency lacks a contingency.",id);
 }
 const known=new Set(input.dependencies.map(r=>r?.id).filter(Boolean));
 for(const r of input.dependencies)for(const dep of Array.isArray(r?.dependencies)?r.dependencies:[]){const target=typeof dep==="string"?dep:dep?.id;if(target&&!known.has(target))add("UNRESOLVED_DEPENDENCY","HIGH","Dependency reference "+target+" is absent from the register.",r.id??null);}
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.dependencies.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={dependencies:[{id:"d1",name:"Identity provider",owner:"Platform",criticality:"critical",dependencies:[],singlePointOfFailure:false,fallback:"secondary provider",lastReviewedAt:"2026-01-01"}]};
 const bad={dependencies:[{id:"d1",name:"Provider",owner:"Ops",criticality:"critical",dependencies:[],singlePointOfFailure:true,fallback:"none",lastReviewedAt:"bad-date"}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase284 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase284-governance-operational-resilience-dependency-concentration-audit.mjs --input <register.json> [--output <report.json>] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

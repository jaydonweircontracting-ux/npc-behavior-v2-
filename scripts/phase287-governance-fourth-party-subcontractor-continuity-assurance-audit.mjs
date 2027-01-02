#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.relationships)){add("INVALID_REGISTER","BLOCKER","Input must contain a relationships array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,r] of input.relationships.entries()){
  const id=typeof r?.id==="string"?r.id:String(i);
  if(!r||typeof r!=="object"){add("INVALID_RECORD","BLOCKER","Relationship entry must be an object.",id);continue;}
  for(const k of ["id","primarySupplier","downstreamParty","service","owner","criticality","visibility","continuityEvidence","lastReviewedAt"])if(r[k]===undefined||r[k]===null||r[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(r.id))add("DUPLICATE_ID","BLOCKER","Relationship IDs must be unique.",id);ids.add(r.id);
  if(!["critical","high","medium","low"].includes(r.criticality))add("INVALID_CRITICALITY","BLOCKER","Criticality must be critical, high, medium, or low.",id);
  if(r.visibility==="unknown"||r.visibility==="none")add("FOURTH_PARTY_VISIBILITY_GAP","HIGH","Downstream party visibility is absent or unknown.",id);
  if(r.continuityEvidence==="missing"||r.continuityEvidence==="none")add("CONTINUITY_EVIDENCE_MISSING","BLOCKER","No downstream continuity evidence is linked.",id);
  if(r.criticality==="critical"&&r.assessed!==true)add("CRITICAL_PARTY_NOT_ASSESSED","HIGH","Critical downstream party has not been assessed.",id);
  if(r.dataAccess===true&&!r.dataHandlingTerms)add("DATA_HANDLING_TERMS_MISSING","HIGH","Downstream data access lacks documented handling terms.",id);
  if(r.subcontractingAllowed===true&&!r.flowDownObligations)add("FLOWDOWN_OBLIGATIONS_MISSING","HIGH","Subcontracting is permitted but flow-down obligations are not recorded.",id);
  if(r.concentrationRisk==="high"&&!r.alternativeOrMitigation)add("DOWNSTREAM_CONCENTRATION_UNMITIGATED","HIGH","High downstream concentration risk has no alternative or mitigation.",id);
  if(r.lastReviewedAt&&Number.isNaN(Date.parse(r.lastReviewedAt)))add("INVALID_REVIEW_DATE","BLOCKER","lastReviewedAt must be a parseable date.",id);
  if(r.reviewOverdue===true)add("REVIEW_OVERDUE","HIGH","Downstream relationship review is overdue.",id);
  if(r.exitDependency===true&&!r.transitionPlan)add("TRANSITION_PLAN_MISSING","HIGH","Downstream dependency has no transition plan.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.relationships.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={relationships:[{id:"r1",primarySupplier:"Supplier A",downstreamParty:"Cloud subcontractor",service:"Hosting",owner:"Vendor risk",criticality:"critical",visibility:"known",continuityEvidence:"assessment-2026",lastReviewedAt:"2026-01-01",assessed:true}]};
 const bad={relationships:[{id:"r1",primarySupplier:"Supplier A",downstreamParty:"Unknown",service:"Hosting",owner:"Vendor risk",criticality:"critical",visibility:"unknown",continuityEvidence:"none",lastReviewedAt:"bad"}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase287 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase287-governance-fourth-party-subcontractor-continuity-assurance-audit.mjs --input <register.json> [--output <report.json>] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

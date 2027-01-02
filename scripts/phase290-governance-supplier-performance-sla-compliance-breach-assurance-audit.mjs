#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.slaRecords)){add("INVALID_REGISTER","BLOCKER","Input must contain an slaRecords array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,r] of input.slaRecords.entries()){
  const id=typeof r?.id==="string"?r.id:String(i);
  if(!r||typeof r!=="object"){add("INVALID_RECORD","BLOCKER","SLA record must be an object.",id);continue;}
  for(const k of ["id","supplier","service","metric","target","unit","measurementWindow","actual","measuredAt","evidenceReference","owner"])if(r[k]===undefined||r[k]===null||r[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(r.id))add("DUPLICATE_ID","BLOCKER","SLA record IDs must be unique.",id);ids.add(r.id);
  for(const k of ["target","actual"])if(r[k]!==undefined&&(!Number.isFinite(r[k])||r[k]<0))add("INVALID_METRIC_VALUE","BLOCKER",k+" must be a finite non-negative number.",id);
  if(r.measuredAt&&Number.isNaN(Date.parse(r.measuredAt)))add("INVALID_MEASUREMENT_DATE","BLOCKER","measuredAt must be a parseable date.",id);
  if(r.periodStart&&Number.isNaN(Date.parse(r.periodStart)))add("INVALID_PERIOD_START","BLOCKER","periodStart must be a parseable date.",id);
  if(r.periodEnd&&Number.isNaN(Date.parse(r.periodEnd)))add("INVALID_PERIOD_END","BLOCKER","periodEnd must be a parseable date.",id);
  if(r.periodStart&&r.periodEnd&&Date.parse(r.periodEnd)<Date.parse(r.periodStart))add("INVALID_MEASUREMENT_WINDOW","BLOCKER","Measurement period ends before it starts.",id);
  if(r.evidenceReference&&typeof r.evidenceReference!=="string")add("INVALID_EVIDENCE_REFERENCE","BLOCKER","evidenceReference must be a string.",id);
  if(r.compliant===false)add("SLA_BREACH","HIGH","Record is explicitly marked non-compliant.",id);
  if(r.compliant===undefined&&Number.isFinite(r.target)&&Number.isFinite(r.actual)){
   const direction=r.direction||"minimum";
   const breached=direction==="maximum"?r.actual>r.target:r.actual<r.target;
   if(breached)add("SLA_BREACH","HIGH","Measured result breaches the stated target.",id);
  }
  if(r.breach===true&&!r.breachSeverity)add("BREACH_SEVERITY_MISSING","HIGH","Known breach has no severity classification.",id);
  if(r.breach===true&&!r.notifiedAt)add("BREACH_NOTIFICATION_UNRECORDED","HIGH","Known breach has no notification timestamp.",id);
  if(r.breach===true&&r.notificationRequired===true&&r.notificationCompliant!==true)add("NOTIFICATION_NONCOMPLIANCE","HIGH","Required breach notification is not evidenced as compliant.",id);
  if(r.repeatedBreach===true&&!r.trendReviewReference)add("REPEAT_BREACH_TREND_REVIEW_MISSING","HIGH","Repeated breach lacks trend-review evidence.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.slaRecords.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={slaRecords:[{id:"s1",supplier:"Supplier A",service:"Hosting",metric:"Availability",target:99,unit:"percent",measurementWindow:"monthly",actual:99.9,measuredAt:"2026-12-01",evidenceReference:"report-1",owner:"Vendor manager",direction:"minimum"}]};
 const bad={slaRecords:[{id:"s1",supplier:"Supplier A",service:"Hosting",metric:"Availability",target:99,unit:"percent",measurementWindow:"monthly",actual:95,measuredAt:"2026-12-01",evidenceReference:"report-1",owner:"Vendor manager",direction:"minimum"}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="REVIEW")process.exit(1);
 process.stdout.write("phase290 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase290-governance-supplier-performance-sla-compliance-breach-assurance-audit.mjs --input sla-register.json [--output report.json] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

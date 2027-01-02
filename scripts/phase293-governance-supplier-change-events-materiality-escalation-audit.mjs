#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.changeEvents)){add("INVALID_REGISTER","BLOCKER","Input must contain a changeEvents array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,e] of input.changeEvents.entries()){
  const id=typeof e?.id==="string"?e.id:String(i);
  if(!e||typeof e!=="object"){add("INVALID_RECORD","BLOCKER","Change event must be an object.",id);continue;}
  for(const k of ["id","supplier","changeType","description","detectedAt","detectedBy","materiality","impactAssessment","owner"])if(e[k]===undefined||e[k]===null||e[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(e.id))add("DUPLICATE_ID","BLOCKER","Change event IDs must be unique.",id);ids.add(e.id);
  for(const k of ["detectedAt","assessedAt","notifiedAt","resolvedAt"])if(e[k]&&Number.isNaN(Date.parse(e[k])))add("INVALID_DATE","BLOCKER",k+" must be a parseable date.",id);
  if(e.assessedAt&&e.detectedAt&&Date.parse(e.assessedAt)<Date.parse(e.detectedAt))add("ASSESSMENT_PRECEDES_DETECTION","BLOCKER","Impact assessment predates detection.",id);
  if(e.materiality==="material"&&e.impactAssessment==="not-assessed")add("MATERIAL_CHANGE_UNASSESSED","BLOCKER","Material change lacks an impact assessment.",id);
  if(e.materiality==="material"&&e.riskReassessmentRequired===true&&e.riskReassessmentCompleted!==true)add("RISK_REASSESSMENT_MISSING","HIGH","Material change requires risk reassessment that is not recorded as complete.",id);
  if(e.notificationRequired===true&&!e.notifiedAt)add("REQUIRED_NOTIFICATION_MISSING","HIGH","Required notification has no timestamp.",id);
  if(e.notificationRequired===true&&e.notificationCompliant===false)add("NOTIFICATION_BREACH","HIGH","Required notification is recorded as non-compliant.",id);
  if(e.materiality==="material"&&!e.approvalReference)add("MATERIAL_CHANGE_APPROVAL_MISSING","HIGH","Material change lacks approval traceability.",id);
  if(e.status==="resolved"&&!e.resolutionEvidence)add("RESOLUTION_EVIDENCE_MISSING","BLOCKER","Resolved event lacks resolution evidence.",id);
  if(e.status!=="resolved"&&e.dueAt&&Number.isNaN(Date.parse(e.dueAt)))add("INVALID_DUE_DATE","BLOCKER","dueAt must be a parseable date.",id);
  if(e.status!=="resolved"&&e.dueAt&&Date.parse(e.dueAt)<Date.now())add("CHANGE_ACTION_OVERDUE","HIGH","Change event remains unresolved past its due date.",id);
  if(e.contractImpact==="unknown"||e.securityImpact==="unknown")add("IMPACT_UNRESOLVED","HIGH","Contract or security impact remains unknown.",id);
  if(e.status==="rejected"&&!e.rejectionRationale)add("REJECTION_RATIONALE_MISSING","HIGH","Rejected change has no recorded rationale.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.changeEvents.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={changeEvents:[{id:"c1",supplier:"Supplier A",changeType:"Ownership",description:"Ownership update",detectedAt:"2026-12-01",detectedBy:"Vendor manager",materiality:"minor",impactAssessment:"no material impact",owner:"Risk",status:"resolved",resolutionEvidence:"review-1"}]};
 const bad={changeEvents:[{id:"c1",supplier:"Supplier A",changeType:"Subprocessor",description:"New critical subprocessor",detectedAt:"2026-12-01",detectedBy:"Vendor manager",materiality:"material",impactAssessment:"not-assessed",owner:"Risk",riskReassessmentRequired:true}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase293 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase293-governance-supplier-change-events-materiality-escalation-audit.mjs --input changes.json [--output report.json] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

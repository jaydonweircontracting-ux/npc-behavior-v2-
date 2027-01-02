#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.reviews)){add("INVALID_REGISTER","BLOCKER","Input must contain a reviews array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,r] of input.reviews.entries()){
  const id=typeof r?.id==="string"?r.id:String(i);
  if(!r||typeof r!=="object"){add("INVALID_RECORD","BLOCKER","Review record must be an object.",id);continue;}
  for(const k of ["id","supplier","reviewOwner","reviewedAt","nextReviewAt","riskRating","reviewOutcome","evidenceReference"])if(r[k]===undefined||r[k]===null||r[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(r.id))add("DUPLICATE_ID","BLOCKER","Review IDs must be unique.",id);ids.add(r.id);
  for(const k of ["reviewedAt","nextReviewAt","lastRiskAssessmentAt"])if(r[k]&&Number.isNaN(Date.parse(r[k])))add("INVALID_DATE","BLOCKER",k+" must be a parseable date.",id);
  if(r.reviewedAt&&r.nextReviewAt&&Date.parse(r.nextReviewAt)<Date.parse(r.reviewedAt))add("INVALID_REVIEW_CADENCE","BLOCKER","Next review is scheduled before the recorded review.",id);
  if(r.nextReviewAt&&Date.parse(r.nextReviewAt)<Date.now())add("REVIEW_OVERDUE","HIGH","Supplier relationship review is overdue.",id);
  if(r.riskRating==="critical"&&!r.escalationReference)add("CRITICAL_RISK_NOT_ESCALATED","BLOCKER","Critical supplier risk has no escalation reference.",id);
  if(r.riskRating==="high"&&r.lastRiskAssessmentAt&&r.reviewedAt&&Date.parse(r.lastRiskAssessmentAt)<Date.parse(r.reviewedAt))add("ASSESSMENT_STALE","HIGH","Risk assessment predates the latest relationship review.",id);
  if(r.materialChangeSinceReview===true&&r.reassessmentCompleted!==true)add("REASSESSMENT_REQUIRED","HIGH","Material change has not been followed by a completed reassessment.",id);
  if(r.reviewOutcome==="action-required"&&!Array.isArray(r.actions))add("ACTION_REGISTER_MISSING","HIGH","Review requires action but has no actions array.",id);
  if(Array.isArray(r.actions))for(const a of r.actions){
   if(!a||!a.owner||!a.dueAt)add("ACTION_ACCOUNTABILITY_MISSING","HIGH","Review action lacks an owner or due date.",id);
   if(a?.dueAt&&Number.isNaN(Date.parse(a.dueAt)))add("ACTION_DUE_DATE_INVALID","BLOCKER","Action dueAt must be a parseable date.",id);
   if(a?.status!=="closed"&&a?.dueAt&&Date.parse(a.dueAt)<Date.now())add("REVIEW_ACTION_OVERDUE","HIGH","Supplier review action is overdue.",id);
   if(a?.status==="closed"&&!a?.closureEvidence)add("ACTION_CLOSURE_UNEVIDENCED","HIGH","Closed review action lacks closure evidence.",id);
  }
  if(r.decisionRecorded===false)add("DECISION_NOT_RECORDED","HIGH","Review outcome lacks a recorded decision.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.reviews.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={reviews:[{id:"v1",supplier:"Supplier A",reviewOwner:"Vendor manager",reviewedAt:"2026-12-01",nextReviewAt:"2099-01-01",riskRating:"low",reviewOutcome:"accepted",evidenceReference:"review-1",decisionRecorded:true}]};
 const bad={reviews:[{id:"v1",supplier:"Supplier A",reviewOwner:"Vendor manager",reviewedAt:"2026-12-01",nextReviewAt:"2026-01-01",riskRating:"critical",reviewOutcome:"accepted",evidenceReference:"review-1"}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase292 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase292-governance-supplier-relationship-reviews-risk-reassessment-oversight-audit.mjs --input reviews.json [--output report.json] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

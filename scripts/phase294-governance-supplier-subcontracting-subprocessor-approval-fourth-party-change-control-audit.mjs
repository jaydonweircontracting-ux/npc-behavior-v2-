#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.subcontractors)){add("INVALID_REGISTER","BLOCKER","Input must contain a subcontractors array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,r] of input.subcontractors.entries()){
  const id=typeof r?.id==="string"?r.id:String(i);
  if(!r||typeof r!=="object"){add("INVALID_RECORD","BLOCKER","Subcontractor record must be an object.",id);continue;}
  for(const k of ["id","supplier","downstreamParty","service","relationshipType","dataAccess","riskTier","owner","status"])if(r[k]===undefined||r[k]===null||r[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(r.id))add("DUPLICATE_ID","BLOCKER","Downstream party IDs must be unique.",id);ids.add(r.id);
  for(const k of ["identifiedAt","approvalRequestedAt","approvedAt","notifiedAt","effectiveAt","reviewedAt"])if(r[k]&&Number.isNaN(Date.parse(r[k])))add("INVALID_DATE","BLOCKER",k+" must be a parseable date.",id);
  if(r.authorizationRequired===true&&r.approved!==true)add("AUTHORIZATION_MISSING","BLOCKER","Required prior authorization is not recorded.",id);
  if(r.authorizationRequired===true&&r.approved===true&&(!r.approvedAt||!r.approvalReference))add("APPROVAL_TRACEABILITY_MISSING","HIGH","Approval lacks date or reference.",id);
  if(r.priorApprovalRequired===true&&r.approvedAt&&r.effectiveAt&&Date.parse(r.approvedAt)>Date.parse(r.effectiveAt))add("RETROACTIVE_APPROVAL","BLOCKER","Approval occurred after the downstream change became effective.",id);
  if(r.notificationRequired===true&&!r.notifiedAt)add("NOTIFICATION_MISSING","HIGH","Required downstream-change notification is not evidenced.",id);
  if(r.dataAccess!=="none"&&(!r.dataCategories||!Array.isArray(r.dataCategories)||r.dataCategories.length===0))add("DATA_SCOPE_UNDEFINED","HIGH","Data access is recorded without defined data categories.",id);
  if(r.riskAssessmentRequired===true&&r.riskAssessmentCompleted!==true)add("DOWNSTREAM_RISK_ASSESSMENT_MISSING","HIGH","Required fourth-party risk assessment is incomplete.",id);
  if(r.flowDownRequired===true&&r.flowDownConfirmed!==true)add("CONTRACTUAL_FLOWDOWN_MISSING","BLOCKER","Required contractual flow-down obligations are not confirmed.",id);
  if(r.status==="active"&&r.reviewDueAt&&Number.isNaN(Date.parse(r.reviewDueAt)))add("INVALID_REVIEW_DUE_DATE","BLOCKER","reviewDueAt must be a parseable date.",id);
  if(r.status==="active"&&r.reviewDueAt&&Date.parse(r.reviewDueAt)<Date.now())add("DOWNSTREAM_REVIEW_OVERDUE","HIGH","Active downstream party review is overdue.",id);
  if(r.status==="removed"&&!r.removalEvidence)add("REMOVAL_UNEVIDENCED","HIGH","Removed downstream party lacks removal evidence.",id);
  if(r.replacementOf&&!r.replacementApprovalReference)add("REPLACEMENT_APPROVAL_MISSING","HIGH","Replacement relationship lacks approval traceability.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.subcontractors.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={subcontractors:[{id:"d1",supplier:"Supplier A",downstreamParty:"Processor B",service:"Support",relationshipType:"subprocessor",dataAccess:"none",riskTier:"low",owner:"Vendor manager",status:"active",authorizationRequired:true,priorApprovalRequired:true,approved:true,approvedAt:"2026-01-01",approvalReference:"ap-1",effectiveAt:"2026-02-01",flowDownRequired:true,flowDownConfirmed:true}]};
 const bad={subcontractors:[{id:"d1",supplier:"Supplier A",downstreamParty:"Processor B",service:"Support",relationshipType:"subprocessor",dataAccess:"limited",riskTier:"high",owner:"Risk",status:"active",authorizationRequired:true,approved:false,flowDownRequired:true,flowDownConfirmed:false}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase294 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase294-governance-supplier-subcontracting-subprocessor-approval-fourth-party-change-control-audit.mjs --input downstream-register.json [--output report.json] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

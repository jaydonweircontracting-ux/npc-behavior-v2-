#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.accessRecords)){add("INVALID_REGISTER","BLOCKER","Input must contain an accessRecords array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,r] of input.accessRecords.entries()){
  const id=typeof r?.id==="string"?r.id:String(i);
  if(!r||typeof r!=="object"){add("INVALID_RECORD","BLOCKER","Access record must be an object.",id);continue;}
  for(const k of ["id","supplier","downstreamParty","service","dataCategories","purpose","accessLevel","authorizationReference","owner","reviewedAt"])if(r[k]===undefined||r[k]===null||r[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(r.id))add("DUPLICATE_ID","BLOCKER","Access record IDs must be unique.",id);ids.add(r.id);
  for(const k of ["reviewedAt","authorizedAt","expiresAt","lastUsedAt","revokedAt"])if(r[k]&&Number.isNaN(Date.parse(r[k])))add("INVALID_DATE","BLOCKER",k+" must be a parseable date.",id);
  if(r.authorizedAt&&r.expiresAt&&Date.parse(r.expiresAt)<Date.parse(r.authorizedAt))add("INVALID_AUTHORIZATION_PERIOD","BLOCKER","Access expiry precedes authorization.",id);
  if(r.expiresAt&&Date.parse(r.expiresAt)<Date.now()&&r.status!=="revoked")add("ACCESS_AUTHORIZATION_EXPIRED","HIGH","Access authorization has expired but is not revoked.",id);
  if(r.dataCategories&&Array.isArray(r.dataCategories)&&r.dataCategories.length===0)add("EMPTY_DATA_SCOPE","HIGH","Access record has no defined data categories.",id);
  if(r.purpose&&r.approvedPurpose&&r.purpose!==r.approvedPurpose)add("PURPOSE_MISMATCH","BLOCKER","Recorded processing purpose differs from approved purpose.",id);
  if(r.accessLevel==="privileged"&&r.privilegedAccessReview!==true)add("PRIVILEGED_ACCESS_REVIEW_MISSING","HIGH","Privileged downstream access lacks review evidence.",id);
  if(r.crossBorder===true&&r.transferAssessmentCompleted!==true)add("CROSS_BORDER_ASSESSMENT_MISSING","HIGH","Cross-border transfer lacks completed assessment.",id);
  if(r.retentionPeriodDays!==undefined&&(!Number.isInteger(r.retentionPeriodDays)||r.retentionPeriodDays<0))add("INVALID_RETENTION_PERIOD","BLOCKER","retentionPeriodDays must be a non-negative integer.",id);
  if(r.status==="revoked"&&!r.revokedAt)add("REVOCATION_DATE_MISSING","HIGH","Revoked access has no revocation date.",id);
  if(r.status==="revoked"&&!r.revocationEvidence)add("REVOCATION_EVIDENCE_MISSING","HIGH","Revoked access lacks evidence.",id);
  if(r.status==="active"&&r.lastUsedAt&&r.reviewedAt&&Date.parse(r.lastUsedAt)<Date.parse(r.reviewedAt)&&r.staleAccessReviewRequired===true&&r.staleAccessResolved!==true)add("STALE_ACCESS_UNRESOLVED","HIGH","Stale downstream access remains unresolved.",id);
  if(r.flowDownRequired===true&&r.flowDownReference===undefined)add("PROCESSING_FLOWDOWN_MISSING","BLOCKER","Required processing flow-down terms lack a reference.",id);
  if(r.deletionRequired===true&&r.status==="terminated"&&r.deletionConfirmed!==true)add("DATA_DELETION_UNCONFIRMED","HIGH","Required downstream data deletion is not confirmed.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.accessRecords.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={accessRecords:[{id:"a1",supplier:"Supplier A",downstreamParty:"Processor B",service:"Support",dataCategories:["contact"],purpose:"Support",approvedPurpose:"Support",accessLevel:"read",authorizationReference:"auth-1",owner:"Privacy",reviewedAt:"2026-12-01",status:"active",flowDownRequired:true,flowDownReference:"dpa-1"}]};
 const bad={accessRecords:[{id:"a1",supplier:"Supplier A",downstreamParty:"Processor B",service:"Support",dataCategories:["contact"],purpose:"Marketing",approvedPurpose:"Support",accessLevel:"read",authorizationReference:"auth-1",owner:"Privacy",reviewedAt:"2026-12-01",status:"active",flowDownRequired:true}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase295 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase295-governance-supplier-downstream-data-access-processing-flowdown-audit.mjs --input access-register.json [--output report.json] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({access,observed={},now=Date.now()}){
 const a=obj(access),records=arr(a.records),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('access_review_is_versioned_fresh_and_read_only',a.schemaVersion===1&&txt(a.reviewId)&&Number.isFinite(Date.parse(a.reviewedAt))&&Date.parse(a.reviewedAt)<=now&&now-Date.parse(a.reviewedAt)<=90*86400000&&a.readOnlyAttested===true&&a.reviewMutated===false&&observed.mutated===false,{reviewId:a.reviewId??null,reviewedAt:a.reviewedAt??null});
 add('access_records_are_complete_and_unique',records.length>0&&records.every(x=>txt(obj(x).grantId)&&txt(obj(x).principalId)&&txt(obj(x).resourceId)&&txt(obj(x).role)&&Number.isFinite(Date.parse(obj(x).grantedAt)))&&new Set(records.map(x=>obj(x).grantId)).size===records.length,{count:records.length});
 for(const raw of records){
  const x=obj(raw),id=String(x.grantId??'unknown'),o=obj(obj(observed.grants)[id]),expired=Number.isFinite(Date.parse(x.expiresAt))&&Date.parse(x.expiresAt)<=now,revoked=x.status==='REVOKED';
  add('grant_'+id+'_has_approved_business_justification',txt(x.justification)&&txt(x.approver)&&x.approver!==x.principalId&&txt(x.approvalRef)&&sha(x.approvalSha256)&&o.approvalVerified===true&&o.approvalSha256===x.approvalSha256,{approver:x.approver??null});
  add('grant_'+id+'_has_bounded_scope_and_lifetime',Array.isArray(x.permissions)&&x.permissions.length>0&&new Set(x.permissions).size===x.permissions.length&&Number.isFinite(Date.parse(x.expiresAt))&&Date.parse(x.expiresAt)>Date.parse(x.grantedAt)&&Date.parse(x.expiresAt)-Date.parse(x.grantedAt)<=Number(x.maxDurationDays??90)*86400000,{expiresAt:x.expiresAt??null});
  add('grant_'+id+'_least_privilege_is_attested',x.leastPrivilegeReviewed===true&&txt(x.reviewedRole)&&x.reviewedRole===x.role&&o.permissionSetMatches===true&&o.excessPermissionCount===0,{role:x.role,excessPermissionCount:o.excessPermissionCount??null});
  add('grant_'+id+'_expiry_and_revocation_are_enforced',!expired&&!revoked||o.accessDisabled===true&&Number.isFinite(Date.parse(o.disabledAt))&&Date.parse(o.disabledAt)<=now&&txt(o.disableEvidenceRef)&&sha(o.disableEvidenceSha256),{expired,revoked,accessDisabled:o.accessDisabled??null});
  add('grant_'+id+'_periodic_review_is_current',Number.isFinite(Date.parse(x.lastReviewedAt))&&Date.parse(x.lastReviewedAt)<=now&&now-Date.parse(x.lastReviewedAt)<=Number(x.reviewIntervalDays??90)*86400000&&o.reviewCompleted===true&&txt(o.reviewer)&&o.reviewer!==x.principalId,{lastReviewedAt:x.lastReviewedAt??null,reviewer:o.reviewer??null});
 }
 add('access_inventory_has_no_omissions',a.omittedGrantCount===0&&arr(a.omittedGrantIds).length===0&&a.unreviewedPrincipalCount===0&&arr(a.unreviewedPrincipalIds).length===0,{omittedGrants:a.omittedGrantIds??[],unreviewedPrincipals:a.unreviewedPrincipalIds??[]});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_ACCESS_REVIEW_VERIFIED_READ_ONLY':'GOVERNANCE_ACCESS_REVIEW_BLOCKED',generatedAt:new Date(now).toISOString(),reviewId:a.reviewId??null,grantsChecked:records.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,reviewMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),record={grantId:'G1',principalId:'user-a',resourceId:'repo-main',role:'reviewer',permissions:['read','audit'],grantedAt:new Date(now-86400000).toISOString(),expiresAt:new Date(now+30*86400000).toISOString(),maxDurationDays:90,justification:'audit work',approver:'manager-a',approvalRef:'approval/G1.json',approvalSha256:'a'.repeat(64),leastPrivilegeReviewed:true,reviewedRole:'reviewer',lastReviewedAt:new Date(now-86400000).toISOString(),reviewIntervalDays:90,status:'ACTIVE'};
 const access={schemaVersion:1,reviewId:'ACCESS-211',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,reviewMutated:false,records:[record],omittedGrantCount:0,omittedGrantIds:[],unreviewedPrincipalCount:0,unreviewedPrincipalIds:[]};
 const observed={mutated:false,grants:{G1:{approvalVerified:true,approvalSha256:'a'.repeat(64),permissionSetMatches:true,excessPermissionCount:0,reviewCompleted:true,reviewer:'independent-auditor'}}};
 const base={access,observed,now},good=evaluate(base);
 const selfApproval=evaluate({...base,access:{...access,records:[{...record,approver:'user-a'}]}});
 const excess=evaluate({...base,observed:{...observed,grants:{G1:{...observed.grants.G1,excessPermissionCount:1}}}});
 const expired=evaluate({...base,access:{...access,records:[{...record,expiresAt:new Date(now-1000).toISOString()}]},observed:{...observed,grants:{G1:{...observed.grants.G1,accessDisabled:false}}}});
 const stale=evaluate({...base,access:{...access,records:[{...record,lastReviewedAt:new Date(now-200*86400000).toISOString()}]}});
 const omitted=evaluate({...base,access:{...access,omittedGrantCount:1,omittedGrantIds:['G2']}});
 const mutation=evaluate({...base,access:{...access,reviewMutated:true}});
 const negatives=[selfApproval,excess,expired,stale,omitted,mutation];
 const pass=good.status==='GOVERNANCE_ACCESS_REVIEW_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_ACCESS_REVIEW_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.access||!args.observed||!args.out){console.error('Usage: node scripts/phase211-governance-access-review-audit.mjs --access <access.json> --observed <observed.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['access','observed','out'].map(k=>path.resolve(ROOT,String(args[k])));
 if(paths.some(p=>!inside(ROOT,p)))throw new Error('path_outside_repository');
 const [access,observed]=await Promise.all(paths.slice(0,2).map(read));
 const report=evaluate({access,observed});
 await fs.mkdir(path.dirname(paths[2]),{recursive:true});await fs.writeFile(paths[2],JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_ACCESS_REVIEW_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_ACCESS_REVIEW_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

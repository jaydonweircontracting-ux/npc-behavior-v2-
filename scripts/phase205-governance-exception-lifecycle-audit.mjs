#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0;
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({register,observed={},now=Date.now()}){
 const r=obj(register),items=arr(r.exceptions),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('register_is_fresh_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&Number.isFinite(Date.parse(r.reviewedAt))&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000&&r.readOnlyAttested===true&&r.registerMutated===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('exception_ids_are_unique',items.every(x=>txt(obj(x).exceptionId))&&new Set(items.map(x=>obj(x).exceptionId)).size===items.length,{count:items.length});
 for(const raw of items){
  const e=obj(raw),id=String(e.exceptionId??'unknown'),o=obj(observed[id]),start=Date.parse(e.effectiveAt),end=Date.parse(e.expiresAt),closed=e.status==='REVOKED'||e.status==='EXPIRED';
  add('exception_'+id+'_has_bounded_scope_and_owner',txt(e.reason)&&txt(e.owner)&&txt(e.scope)&&arr(e.controls).length>0&&arr(e.controls).every(txt),{owner:e.owner??null,scope:e.scope??null});
  add('exception_'+id+'_has_independent_approval',txt(e.approver)&&e.approver!==e.owner&&e.approved===true&&txt(e.approvalRef)&&Number.isFinite(Date.parse(e.approvedAt))&&Date.parse(e.approvedAt)<=now,{owner:e.owner??null,approver:e.approver??null});
  add('exception_'+id+'_lifecycle_dates_are_valid',Number.isFinite(start)&&Number.isFinite(end)&&end>start&&start<=now&&Number.isFinite(Number(e.maxDurationDays))&&Number(e.maxDurationDays)>0&&end-start<=Number(e.maxDurationDays)*86400000,{effectiveAt:e.effectiveAt??null,expiresAt:e.expiresAt??null,maxDurationDays:e.maxDurationDays??null});
  add('exception_'+id+'_status_matches_time_and_evidence',e.status==='ACTIVE'?end>now&&o.revoked!==true&&o.expired!==true:(e.status==='EXPIRED'?end<=now&&o.expired===true&&txt(o.expiryEvidenceRef):e.status==='REVOKED'?o.revoked===true&&txt(o.revocationEvidenceRef):false),{status:e.status??null,expired:o.expired??null,revoked:o.revoked??null});
  add('exception_'+id+'_review_and_compensating_controls_are_current',Number.isFinite(Date.parse(e.lastReviewedAt))&&Date.parse(e.lastReviewedAt)<=now&&now-Date.parse(e.lastReviewedAt)<=Number(e.reviewIntervalDays)*86400000&&Number(e.reviewIntervalDays)>0&&arr(e.compensatingControls).length>0&&arr(e.compensatingControls).every(txt)&&o.compensatingControlsVerified===true,{lastReviewedAt:e.lastReviewedAt??null,compensatingControlsVerified:o.compensatingControlsVerified??null});
  add('exception_'+id+'_no_unauthorized_extension_or_mutation',o.extendedWithoutApproval!==true&&o.registerMutated===false&&o.productionWritePerformed===false&&o.runtimeMutationPerformed===false,{extendedWithoutApproval:o.extendedWithoutApproval??null});
 }
 add('no_exceptions_are_omitted',r.omittedExceptionCount===0&&arr(r.omittedExceptionIds).length===0,{omittedExceptionCount:r.omittedExceptionCount??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_EXCEPTION_LIFECYCLE_VERIFIED_READ_ONLY':'GOVERNANCE_EXCEPTION_LIFECYCLE_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,exceptionsChecked:items.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,registerMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),item={exceptionId:'EX-205',reason:'temporary evidence collection limitation',owner:'team-a',scope:'control-C5',controls:['C5'],approver:'governance-approver',approved:true,approvalRef:'approval-205',approvedAt:new Date(now-86400000).toISOString(),effectiveAt:new Date(now-86400000).toISOString(),expiresAt:new Date(now+86400000).toISOString(),maxDurationDays:7,status:'ACTIVE',lastReviewedAt:new Date(now-1000).toISOString(),reviewIntervalDays:3,compensatingControls:['manual secondary review']};
 const register={schemaVersion:1,registerId:'EXREG-205',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,registerMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false,exceptions:[item],omittedExceptionCount:0,omittedExceptionIds:[]};
 const actual={'EX-205':{revoked:false,expired:false,compensatingControlsVerified:true,extendedWithoutApproval:false,registerMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false}};
 const base={register,observed:actual,now},good=evaluate(base);
 const self=evaluate({...base,register:{...register,exceptions:[{...item,approver:'team-a'}]}});
 const unbounded=evaluate({...base,register:{...register,exceptions:[{...item,expiresAt:new Date(now+100*86400000).toISOString()}]}});
 const expired=evaluate({...base,register:{...register,exceptions:[{...item,status:'EXPIRED'}]}});
 const review=evaluate({...base,register:{...register,exceptions:[{...item,lastReviewedAt:new Date(now-10*86400000).toISOString()}]}});
 const controls=evaluate({...base,observed:{'EX-205':{...actual['EX-205'],compensatingControlsVerified:false}}});
 const mutation=evaluate({...base,register:{...register,registerMutated:true}});
 const pass=good.status==='GOVERNANCE_EXCEPTION_LIFECYCLE_VERIFIED_READ_ONLY'&&[self,unbounded,expired,review,controls,mutation].every(x=>x.status==='GOVERNANCE_EXCEPTION_LIFECYCLE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[self,unbounded,expired,review,controls,mutation].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.register||!args.observed||!args.out){console.error('Usage: node scripts/phase205-governance-exception-lifecycle-audit.mjs --register <exceptions.json> --observed <evidence.json> --out <report.json>');process.exitCode=2;return;}
 const rp=path.resolve(ROOT,String(args.register)),op=path.resolve(ROOT,String(args.observed)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,rp)||!inside(ROOT,op)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({register:await read(rp),observed:await read(op)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EXCEPTION_LIFECYCLE_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_EXCEPTION_LIFECYCLE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

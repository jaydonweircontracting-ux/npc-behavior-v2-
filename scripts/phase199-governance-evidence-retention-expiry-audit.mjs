#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0;
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({register,observed={},now=Date.now()}){
 const r=obj(register),records=arr(r.records),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('retention_register_is_versioned_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&r.readOnlyAttested===true&&r.recordsMutated===false&&r.sourceModified===false&&r.deletionPerformed===false,{registerId:r.registerId??null});
 add('retention_record_ids_are_unique',records.length>0&&records.every(x=>txt(obj(x).recordId))&&new Set(records.map(x=>obj(x).recordId)).size===records.length,{recordCount:records.length});
 for(const raw of records){
  const x=obj(raw),id=String(x.recordId??'unknown'),seen=obj(observed[x.recordId]),created=Date.parse(x.createdAt),expires=Date.parse(x.expiresAt),reviewed=Date.parse(x.lastReviewedAt),retentionDays=Number(x.retentionDays);
  add('record_'+id+'_retention_window_is_valid',Number.isFinite(created)&&Number.isFinite(expires)&&expires>created&&Number.isFinite(retentionDays)&&retentionDays>0&&expires-created<=retentionDays*86400000,{createdAt:x.createdAt??null,expiresAt:x.expiresAt??null,retentionDays:x.retentionDays??null});
  add('record_'+id+'_retention_state_matches_clock',Number.isFinite(expires)&&((expires>now&&x.state==='RETAINED')||(expires<=now&&x.state==='EXPIRED')),{state:x.state??null,expiresAt:x.expiresAt??null});
  add('record_'+id+'_review_is_not_future_or_stale',Number.isFinite(reviewed)&&reviewed<=now&&now-reviewed<=Number(x.reviewIntervalDays)*86400000&&Number(x.reviewIntervalDays)>0,{lastReviewedAt:x.lastReviewedAt??null,reviewIntervalDays:x.reviewIntervalDays??null});
  add('record_'+id+'_custody_and_integrity_are_verified',seen.present===true&&seen.integrityVerified===true&&seen.custodyRef===x.custodyRef&&seen.accessRestricted===true,{present:seen.present??null,integrityVerified:seen.integrityVerified??null});
  add('record_'+id+'_expired_evidence_has_no_unapproved_disposal',x.state!=='EXPIRED'||(x.disposalAuthorized===false&&x.disposalPerformed===false&&x.legalHoldChecked===true),{state:x.state??null,disposalAuthorized:x.disposalAuthorized??null,disposalPerformed:x.disposalPerformed??null});
 }
 add('no_records_are_omitted_or_unverified',r.omittedRecordCount===0&&r.unverifiedRecordCount===0,{omittedRecordCount:r.omittedRecordCount??null,unverifiedRecordCount:r.unverifiedRecordCount??null});
 add('audit_did_not_delete_or_mutate_evidence',r.deletionPerformed===false&&r.recordsMutated===false&&r.sourceModified===false&&r.externalExportPerformed===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false,{deletionPerformed:r.deletionPerformed??null,recordsMutated:r.recordsMutated??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY':'GOVERNANCE_EVIDENCE_RETENTION_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,recordsChecked:records.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,deletionPerformed:false,recordsMutated:false,sourceModified:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),record={recordId:'R-1',createdAt:new Date(now-86400000).toISOString(),expiresAt:new Date(now+10*86400000).toISOString(),retentionDays:30,lastReviewedAt:new Date(now-1000).toISOString(),reviewIntervalDays:14,custodyRef:'vault:item:1',state:'RETAINED',disposalAuthorized:false,disposalPerformed:false,legalHoldChecked:true};
 const register={schemaVersion:1,registerId:'RET-199',readOnlyAttested:true,records:[record],omittedRecordCount:0,unverifiedRecordCount:0,deletionPerformed:false,recordsMutated:false,sourceModified:false,externalExportPerformed:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const observed={'R-1':{present:true,integrityVerified:true,custodyRef:record.custodyRef,accessRestricted:true}},base={register,observed,now},good=evaluate(base);
 const duplicate=evaluate({...base,register:{...register,records:[record,record]}});
 const expiredMismatch=evaluate({...base,register:{...register,records:[{...record,expiresAt:new Date(now-1000).toISOString(),state:'RETAINED'}]}});
 const staleReview=evaluate({...base,register:{...register,records:[{...record,lastReviewedAt:new Date(now-30*86400000).toISOString()}]}});
 const custody=evaluate({...base,observed:{'R-1':{...observed['R-1'],custodyRef:'other'}}});
 const deletion=evaluate({...base,register:{...register,deletionPerformed:true}});
 const pass=good.status==='GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY'&&[duplicate,expiredMismatch,staleReview,custody,deletion].every(x=>x.status==='GOVERNANCE_EVIDENCE_RETENTION_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[duplicate,expiredMismatch,staleReview,custody,deletion].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.register||!args.observed||!args.out){console.error('Usage: node scripts/phase199-governance-evidence-retention-expiry-audit.mjs --register <retention.json> --observed <custody.json> --out <report.json>');process.exitCode=2;return;}
 const rp=path.resolve(ROOT,String(args.register)),op=path.resolve(ROOT,String(args.observed)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,rp)||!inside(ROOT,op)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({register:await read(rp),observed:await read(op)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_EVIDENCE_RETENTION_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

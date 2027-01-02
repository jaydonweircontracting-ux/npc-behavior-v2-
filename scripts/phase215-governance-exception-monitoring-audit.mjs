#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
export function evaluate({exceptions,monitoring={},now=Date.now()}){
 const e=obj(exceptions),m=obj(monitoring),items=arr(e.items),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('exception_inventory_is_unique_and_complete',e.schemaVersion===1&&items.length>0&&items.every(x=>txt(obj(x).exceptionId))&&new Set(items.map(x=>obj(x).exceptionId)).size===items.length&&e.missingCount===0&&arr(e.missingIds).length===0,{missing:e.missingIds??[]});
 for(const raw of items){
  const x=obj(raw),id=String(x.exceptionId),obs=obj(obj(m.byExceptionId)[id]),approved=Number.isFinite(Date.parse(x.approvedAt)),expires=Number.isFinite(Date.parse(x.expiresAt));
  add('exception_'+id+'_has_bounded_scope_and_independent_approval',txt(x.owner)&&txt(x.scope)&&txt(x.controlId)&&txt(x.approver)&&x.approver!==x.owner&&x.approved===true&&txt(x.approvalRef)&&sha(x.approvalSha256)&&approved&&expires&&Date.parse(x.expiresAt)>Date.parse(x.approvedAt),{owner:x.owner??null,approver:x.approver??null});
  add('exception_'+id+'_is_not_expired_or_overdue',x.status==='ACTIVE'&&expires&&Date.parse(x.expiresAt)>now&&Number.isFinite(x.maxDurationDays)&&x.maxDurationDays>0&&(Date.parse(x.expiresAt)-Date.parse(x.approvedAt))<=x.maxDurationDays*86400000,{status:x.status??null,expiresAt:x.expiresAt??null});
  add('exception_'+id+'_has_compensating_control_and_fresh_review',txt(x.compensatingControlId)&&obs.compensatingControlEffective===true&&obs.lastReviewedAt&&Number.isFinite(Date.parse(obs.lastReviewedAt))&&now-Date.parse(obs.lastReviewedAt)<=Number(x.reviewIntervalDays)*86400000&&txt(obs.reviewer)&&obs.reviewer!==x.owner,{reviewer:obs.reviewer??null,lastReviewedAt:obs.lastReviewedAt??null});
  add('exception_'+id+'_expiry_enforcement_and_revocation_are_proven',obs.expiryEnforced===true&&obs.expiryCheckRef&&sha(obs.expiryCheckSha256)&&obs.revokedAfterExpiry===true&&obs.postExpiryAccessBlocked===true,{expiryEnforced:obs.expiryEnforced??false,postExpiryAccessBlocked:obs.postExpiryAccessBlocked??false});
 }
 add('exception_monitoring_is_complete_and_read_only',m.mutated===false&&e.mutated===false&&m.unmonitoredCount===0&&m.expiredActiveCount===0&&m.unenforcedExpiryCount===0,{unmonitoredCount:m.unmonitoredCount??null,expiredActiveCount:m.expiredActiveCount??null,unenforcedExpiryCount:m.unenforcedExpiryCount??null});
 return {schemaVersion:1,status:findings.length?'GOVERNANCE_EXCEPTION_MONITORING_BLOCKED':'GOVERNANCE_EXCEPTION_MONITORING_VERIFIED_READ_ONLY',generatedAt:new Date(now).toISOString(),exceptionCount:items.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,exceptionsMutated:false,monitoringMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),item={exceptionId:'EX-1',owner:'owner-a',scope:'limited-control',controlId:'CTRL-1',approver:'approver-b',approved:true,approvalRef:'approval/1.json',approvalSha256:'a'.repeat(64),approvedAt:new Date(now-86400000).toISOString(),expiresAt:new Date(now+86400000).toISOString(),maxDurationDays:7,status:'ACTIVE',compensatingControlId:'CTRL-2',reviewIntervalDays:7};
 const observed={compensatingControlEffective:true,lastReviewedAt:new Date(now-3600000).toISOString(),reviewer:'reviewer-c',expiryEnforced:true,expiryCheckRef:'expiry/1.json',expiryCheckSha256:'b'.repeat(64),revokedAfterExpiry:true,postExpiryAccessBlocked:true};
 const base={exceptions:{schemaVersion:1,items:[item],missingCount:0,missingIds:[],mutated:false},monitoring:{byExceptionId:{'EX-1':observed},unmonitoredCount:0,expiredActiveCount:0,unenforcedExpiryCount:0,mutated:false},now};
 const good=evaluate(base),expired=evaluate({...base,exceptions:{...base.exceptions,items:[{...item,expiresAt:new Date(now-1000).toISOString()}]}}),selfApproval=evaluate({...base,exceptions:{...base.exceptions,items:[{...item,approver:'owner-a'}]}}),stale=evaluate({...base,monitoring:{...base.monitoring,byExceptionId:{'EX-1':{...observed,lastReviewedAt:new Date(now-30*86400000).toISOString()}}}}),unenforced=evaluate({...base,monitoring:{...base.monitoring,byExceptionId:{'EX-1':{...observed,expiryEnforced:false}}}}),missing=evaluate({...base,exceptions:{...base.exceptions,missingCount:1,missingIds:['EX-2']}}),mutation=evaluate({...base,monitoring:{...base.monitoring,mutated:true}});
 const negatives=[expired,selfApproval,stale,unenforced,missing,mutation],pass=good.status==='GOVERNANCE_EXCEPTION_MONITORING_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_EXCEPTION_MONITORING_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.exceptions||!args.monitoring||!args.out){console.error('Usage: node scripts/phase215-governance-exception-monitoring-audit.mjs --exceptions <exceptions.json> --monitoring <monitoring.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['exceptions','monitoring','out'].map(k=>path.resolve(ROOT,String(args[k])));if(paths.some(p=>!inside(ROOT,p)))throw Error('path_outside_repository');
 const [exceptions,monitoring]=await Promise.all(paths.slice(0,2).map(p=>fs.readFile(p,'utf8').then(JSON.parse))),report=evaluate({exceptions,monitoring});
 await fs.mkdir(path.dirname(paths[2]),{recursive:true});await fs.writeFile(paths[2],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EXCEPTION_MONITORING_VERIFIED_READ_ONLY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_EXCEPTION_MONITORING_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

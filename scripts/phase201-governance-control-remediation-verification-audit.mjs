#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({register,observed={},now=Date.now()}){
 const r=obj(register),items=arr(r.remediations),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('remediation_register_is_fresh_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&r.readOnlyAttested===true&&Number.isFinite(Date.parse(r.reviewedAt))&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000&&r.remediationsMutated===false&&r.controlsChanged===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('remediation_ids_are_unique',items.length>0&&items.every(x=>txt(obj(x).remediationId))&&new Set(items.map(x=>obj(x).remediationId)).size===items.length,{count:items.length});
 for(const raw of items){
  const x=obj(raw),id=String(x.remediationId??'unknown'),o=obj(observed[x.remediationId]),closed=x.status==='VERIFIED_CLOSED';
  add('remediation_'+id+'_has_owner_and_source_finding',txt(x.owner)&&txt(x.sourceFindingId)&&txt(x.controlId),{owner:x.owner??null,sourceFindingId:x.sourceFindingId??null,controlId:x.controlId??null});
  add('remediation_'+id+'_has_bounded_plan_and_deadline',arr(x.actions).length>0&&Number.isFinite(Date.parse(x.dueAt))&&Number.isFinite(Date.parse(x.startedAt))&&Date.parse(x.dueAt)>=Date.parse(x.startedAt),{startedAt:x.startedAt??null,dueAt:x.dueAt??null});
  add('remediation_'+id+'_status_matches_verification_evidence',closed?(o.verified===true&&sha(o.evidenceSha256)&&o.evidenceSha256===x.verificationEvidenceSha256&&txt(o.verifier)&&o.verifier!==x.owner&&Number.isFinite(Date.parse(o.verifiedAt))&&Date.parse(o.verifiedAt)<=now):(x.status==='OPEN'||x.status==='IN_PROGRESS')&&o.verified!==true,{status:x.status??null,verified:o.verified??null,verifier:o.verifier??null});
  add('remediation_'+id+'_effectiveness_is_retested',closed&&o.retestPassed===true&&txt(o.retestMetric)&&Number.isFinite(Number(o.retestValue))&&Number.isFinite(Number(x.acceptanceThreshold))&&o.retestValue>=x.acceptanceThreshold,{retestPassed:o.retestPassed??null,retestMetric:o.retestMetric??null,retestValue:o.retestValue??null});
  add('remediation_'+id+'_no_self_approval_or_mutation',o.approvedBy!==x.owner&&o.registerMutated===false&&o.controlMutated===false&&o.productionWritePerformed===false&&o.runtimeMutationPerformed===false,{approvedBy:o.approvedBy??null,registerMutated:o.registerMutated??null,controlMutated:o.controlMutated??null});
 }
 add('no_remediations_are_omitted',r.omittedRemediationCount===0&&arr(r.omittedRemediationIds).length===0,{omittedRemediationCount:r.omittedRemediationCount??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_REMEDIATION_VERIFICATION_VERIFIED_READ_ONLY':'GOVERNANCE_REMEDIATION_VERIFICATION_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,remediationsChecked:items.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,remediationsMutated:false,controlsChanged:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),item={remediationId:'RM-1',owner:'team-a',sourceFindingId:'F-1',controlId:'C-1',actions:['correct threshold source'],startedAt:new Date(now-86400000).toISOString(),dueAt:new Date(now+86400000).toISOString(),status:'VERIFIED_CLOSED',verificationEvidenceSha256:'a'.repeat(64),acceptanceThreshold:95};
 const register={schemaVersion:1,registerId:'REMED-201',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,remediations:[item],omittedRemediationCount:0,omittedRemediationIds:[],remediationsMutated:false,controlsChanged:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const actual={'RM-1':{verified:true,evidenceSha256:'a'.repeat(64),verifier:'independent-reviewer',verifiedAt:new Date(now-500).toISOString(),retestPassed:true,retestMetric:'availability',retestValue:99,approvedBy:'governance-lead',registerMutated:false,controlMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false}};
 const base={register,observed:actual,now},good=evaluate(base);
 const owner=evaluate({...base,observed:{'RM-1':{...actual['RM-1'],verifier:'team-a'}}});
 const digest=evaluate({...base,observed:{'RM-1':{...actual['RM-1'],evidenceSha256:'0'.repeat(64)}}});
 const retest=evaluate({...base,observed:{'RM-1':{...actual['RM-1'],retestPassed:false}}});
 const missing=evaluate({...base,register:{...register,remediations:[]}});
 const mutation=evaluate({...base,register:{...register,controlsChanged:true}});
 const pass=good.status==='GOVERNANCE_REMEDIATION_VERIFICATION_VERIFIED_READ_ONLY'&&[owner,digest,retest,missing,mutation].every(x=>x.status==='GOVERNANCE_REMEDIATION_VERIFICATION_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[owner,digest,retest,missing,mutation].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.register||!args.observed||!args.out){console.error('Usage: node scripts/phase201-governance-control-remediation-verification-audit.mjs --register <remediations.json> --observed <verification.json> --out <report.json>');process.exitCode=2;return;}
 const rp=path.resolve(ROOT,String(args.register)),op=path.resolve(ROOT,String(args.observed)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,rp)||!inside(ROOT,op)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({register:await read(rp),observed:await read(op)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_REMEDIATION_VERIFICATION_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_REMEDIATION_VERIFICATION_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

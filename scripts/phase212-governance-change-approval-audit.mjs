#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
export function evaluate({changeSet,approvals={},verification={},now=Date.now()}){
 const c=obj(changeSet),a=obj(approvals),v=obj(verification),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 const changes=arr(c.changes),records=arr(a.records),ids=changes.map(x=>obj(x).changeId),approvalIds=records.map(x=>obj(x).changeId);
 add('change_set_identity_and_scope_are_valid',c.schemaVersion===1&&txt(c.changeSetId)&&changes.length>0&&ids.every(txt)&&new Set(ids).size===ids.length&&c.mutated===false,{changeSetId:c.changeSetId??null,count:changes.length});
 add('approval_records_are_unique_and_complete',a.schemaVersion===1&&records.length===changes.length&&new Set(approvalIds).size===approvalIds.length&&ids.every(id=>approvalIds.includes(id))&&a.missingApprovalCount===0&&arr(a.missingApprovalIds).length===0,{changeIds:ids,approvalIds});
 for(const raw of changes){
  const x=obj(raw),id=String(x.changeId??'unknown'),p=obj(records.find(y=>obj(y).changeId===id)),obs=obj(obj(v.observed)[id]);
  add('change_'+id+'_has_owner_and_risk_classification',txt(x.owner)&&txt(x.risk)&&['LOW','MEDIUM','HIGH','CRITICAL'].includes(x.risk)&&txt(x.scope)&&txt(x.requestRef)&&sha(x.requestSha256),{owner:x.owner??null,risk:x.risk??null});
  add('change_'+id+'_has_independent_authorization',txt(p.approver)&&p.approver!==x.owner&&p.approved===true&&Number.isFinite(Date.parse(p.approvedAt))&&Date.parse(p.approvedAt)<=now&&txt(p.approvalRef)&&sha(p.approvalSha256)&&p.approverAuthorityVerified===true,{approver:p.approver??null,owner:x.owner??null});
  add('change_'+id+'_approval_is_within_authorization_window',Number.isFinite(Date.parse(x.windowStart))&&Number.isFinite(Date.parse(x.windowEnd))&&Date.parse(x.windowStart)<=Date.parse(x.windowEnd)&&Number.isFinite(Date.parse(p.approvedAt))&&Date.parse(p.approvedAt)>=Date.parse(x.windowStart)&&Date.parse(p.approvedAt)<=Date.parse(x.windowEnd)&&Date.parse(x.windowEnd)>=now,{windowStart:x.windowStart??null,windowEnd:x.windowEnd??null,approvedAt:p.approvedAt??null});
  const required=arr(x.requiredTestIds),passed=arr(obs.passedTestIds);
  add('change_'+id+'_required_testing_passed_before_execution',required.length>0&&required.every(t=>passed.includes(t))&&obs.testsPassed===true&&sha(obs.testEvidenceSha256)&&txt(obs.testEvidenceRef)&&Number.isFinite(Date.parse(obs.testsCompletedAt))&&Date.parse(obs.testsCompletedAt)<=Date.parse(p.approvedAt),{required,passed});
  add('change_'+id+'_rollback_is_ready_and_independently_verified',txt(x.rollbackPlanRef)&&sha(x.rollbackPlanSha256)&&obs.rollbackReady===true&&txt(obs.rollbackVerifier)&&obs.rollbackVerifier!==x.owner&&sha(obs.rollbackEvidenceSha256),{rollbackReady:obs.rollbackReady??null,rollbackVerifier:obs.rollbackVerifier??null});
  add('change_'+id+'_unauthorized_execution_is_blocked',obs.executed===true?obs.executionAuthorized===true&&obs.executionActor!==x.owner&&obs.executionActor===p.approver&&Number.isFinite(Date.parse(obs.executedAt))&&Date.parse(obs.executedAt)>=Date.parse(x.windowStart)&&Date.parse(obs.executedAt)<=Date.parse(x.windowEnd):obs.executionBlocked===true,{executed:obs.executed??false,executionBlocked:obs.executionBlocked??false});
  add('change_'+id+'_verification_is_independent_and_read_only',txt(obs.independentVerifier)&&obs.independentVerifier!==x.owner&&obs.independentVerifier!==p.approver&&obs.verificationPassed===true&&sha(obs.verificationSha256)&&v.mutated===false,{verifier:obs.independentVerifier??null});
 }
 add('approval_package_has_no_unresolved_gaps_or_mutations',a.mutated===false&&v.mutated===false&&c.mutated===false&&v.missingEvidenceCount===0&&arr(v.missingEvidenceIds).length===0,{missingEvidence:v.missingEvidenceIds??[]});
 return {schemaVersion:1,status:findings.length?'GOVERNANCE_CHANGE_APPROVAL_BLOCKED':'GOVERNANCE_CHANGE_APPROVAL_VERIFIED_READ_ONLY',generatedAt:new Date(now).toISOString(),changeSetId:c.changeSetId??null,changeCount:changes.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,changeSetMutated:false,approvalMutated:false,verificationMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),change={changeId:'CHG-1',owner:'engineer-a',risk:'HIGH',scope:'governance-auditor',requestRef:'requests/1.json',requestSha256:'a'.repeat(64),windowStart:new Date(now-60000).toISOString(),windowEnd:new Date(now+60000).toISOString(),requiredTestIds:['T1'],rollbackPlanRef:'rollback/1.json',rollbackPlanSha256:'b'.repeat(64)};
 const approval={changeId:'CHG-1',approver:'reviewer-b',approved:true,approvedAt:new Date(now-30000).toISOString(),approvalRef:'approvals/1.json',approvalSha256:'c'.repeat(64),approverAuthorityVerified:true};
 const observed={testsPassed:true,passedTestIds:['T1'],testEvidenceRef:'tests/1.json',testEvidenceSha256:'d'.repeat(64),testsCompletedAt:new Date(now-40000).toISOString(),rollbackReady:true,rollbackVerifier:'reviewer-c',rollbackEvidenceSha256:'e'.repeat(64),executionBlocked:true,independentVerifier:'reviewer-d',verificationPassed:true,verificationSha256:'f'.repeat(64)};
 const base={changeSet:{schemaVersion:1,changeSetId:'CS-1',changes:[change],mutated:false},approvals:{schemaVersion:1,records:[approval],missingApprovalCount:0,missingApprovalIds:[],mutated:false},verification:{observed:{'CHG-1':observed},missingEvidenceCount:0,missingEvidenceIds:[],mutated:false},now};
 const good=evaluate(base),noApproval=evaluate({...base,approvals:{...base.approvals,records:[]}}),selfApproval=evaluate({...base,approvals:{...base.approvals,records:[{...approval,approver:'engineer-a'}]}}),badDigest=evaluate({...base,changeSet:{...base.changeSet,changes:[{...change,requestSha256:'not-a-sha'}]}}),tests=evaluate({...base,verification:{...base.verification,observed:{'CHG-1':{...observed,passedTestIds:[]}}}}),rollback=evaluate({...base,verification:{...base.verification,observed:{'CHG-1':{...observed,rollbackReady:false}}}}),window=evaluate({...base,changeSet:{...base.changeSet,changes:[{...change,windowEnd:new Date(now-1000).toISOString()}]}}),mutation=evaluate({...base,verification:{...base.verification,mutated:true}});
 const negatives=[noApproval,selfApproval,badDigest,tests,rollback,window,mutation],pass=good.status==='GOVERNANCE_CHANGE_APPROVAL_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_CHANGE_APPROVAL_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.changes||!args.approvals||!args.verification||!args.out){console.error('Usage: node scripts/phase212-governance-change-approval-audit.mjs --changes <changes.json> --approvals <approvals.json> --verification <verification.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['changes','approvals','verification','out'].map(k=>path.resolve(ROOT,String(args[k])));if(paths.some(p=>!inside(ROOT,p)))throw Error('path_outside_repository');
 const [changeSet,approvals,verification]=await Promise.all(paths.slice(0,3).map(p=>fs.readFile(p,'utf8').then(JSON.parse))),report=evaluate({changeSet,approvals,verification});
 await fs.mkdir(path.dirname(paths[3]),{recursive:true});await fs.writeFile(paths[3],JSON.stringify(report,null,2)+'\\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_CHANGE_APPROVAL_VERIFIED_READ_ONLY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_CHANGE_APPROVAL_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

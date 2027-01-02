#!/usr/bin/env node
/** Phase77: independently audit a claimed bounded execution receipt and regression/rollback evidence. Read-only; performs no execution. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url)),REPO_ROOT=path.resolve(SCRIPT_DIR,'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const repoPath=v=>path.isAbsolute(v)?v:path.resolve(REPO_ROOT,v);
async function audit({permit,execution,hashes}){
 const p=obj(permit),e=obj(execution),files=arr(obj(p.patch).changedFiles),changed=arr(e.changedFiles),tests=arr(e.regressionResults),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase76_permit_ready',p.status==='BOUNDED_EXECUTION_PERMIT_READY'&&obj(p.authority).exactPatchExecutionApprovalVerified===true,{status:p.status??null});
 add('execution_receipt_binds_exact_permit',e.phase76PermitSha256===hashes.permit,{recorded:e.phase76PermitSha256??null,actual:hashes.permit});
 add('exact_patch_and_allowlist_applied',e.patchSha256===p.patch?.sha256&&changed.length===files.length&&files.every(f=>changed.includes(f))&&changed.every(f=>files.includes(f)),{expectedPatch:p.patch?.sha256??null,actualPatch:e.patchSha256??null,permittedFiles:files,changedFiles:changed});
 add('execution_identity_and_window',e.executionPerformed===true&&text(e.executor)&&text(e.environment)&&text(e.startedAt)&&text(e.completedAt)&&text(e.beforeCommitSha)&&text(e.afterCommitSha)&&hash(e.afterRuntimeSha256),{executionPerformed:e.executionPerformed??false,executor:e.executor??null,environment:e.environment??null,startedAt:e.startedAt??null,completedAt:e.completedAt??null,beforeCommitSha:e.beforeCommitSha??null,afterCommitSha:e.afterCommitSha??null,afterRuntimeSha256:e.afterRuntimeSha256??null});
 const started=Date.parse(e.startedAt),completed=Date.parse(e.completedAt),expiry=Date.parse(p.window?.expiresAt);
 add('execution_started_inside_permit_window',Number.isFinite(started)&&Number.isFinite(completed)&&Number.isFinite(expiry)&&started<=completed&&started<=expiry&&started>=Date.parse(p.window?.authorizedAt)&&completed-started<=3600000,{authorizedAt:p.window?.authorizedAt??null,expiresAt:p.window?.expiresAt??null,startedAt:e.startedAt??null,completedAt:e.completedAt??null});
 add('all_required_regressions_passed',tests.length>=2&&tests.every(t=>obj(t).status==='PASS'&&text(obj(t).id)&&text(obj(t).evidenceSha256)&&hash(obj(t).evidenceSha256)),tests.map(t=>({id:obj(t).id,status:obj(t).status,evidenceSha256:obj(t).evidenceSha256})));
 add('execution_log_and_file_hash_evidence',hash(e.executionLogSha256)&&obj(e.afterFileSha256)&&files.length>0&&files.every(f=>hash(e.afterFileSha256[f])),{executionLogSha256:e.executionLogSha256??null,afterFileSha256:e.afterFileSha256??null});
 add('rollback_contract_and_stop_conditions',e.rollbackVerified===true&&text(e.rollbackEvidenceSha256)&&hash(e.rollbackEvidenceSha256)&&e.stopConditionsTriggered===false&&Array.isArray(e.unexpectedFiles)&&e.unexpectedFiles.length===0,{rollbackVerified:e.rollbackVerified??false,rollbackEvidenceSha256:e.rollbackEvidenceSha256??null,stopConditionsTriggered:e.stopConditionsTriggered??null,unexpectedFiles:e.unexpectedFiles??null});
 add('post_execution_identity_complete',text(e.afterBuildId)&&text(e.servedBuildId)&&e.afterBuildId===e.servedBuildId&&Array.isArray(e.pageErrors)&&e.pageErrors.length===0&&Array.isArray(e.unhandledRejections)&&e.unhandledRejections.length===0,{afterBuildId:e.afterBuildId??null,servedBuildId:e.servedBuildId??null,pageErrors:e.pageErrors??null,unhandledRejections:e.unhandledRejections??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'BOUNDED_EXECUTION_RECEIPT_AUDITED':'BOUNDED_EXECUTION_RECEIPT_REJECTED',sourceHashes:{phase76PermitSha256:hashes.permit,executionReceiptSha256:hashes.execution},execution:{executor:e.executor??null,startedAt:e.startedAt??null,completedAt:e.completedAt??null,beforeCommitSha:e.beforeCommitSha??null,afterCommitSha:e.afterCommitSha??null,afterRuntimeSha256:e.afterRuntimeSha256??null,changedFiles:changed,regressionResults:tests},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{receiptAuditOnly:true,executionPerformedByAuditor:false,patchApplicationAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false},interpretation:pass?'The supplied execution receipt is internally bound to the exact Phase76 permit and includes passing regression, runtime identity and rollback evidence. This audit did not perform or independently reproduce the execution.':'The execution receipt is incomplete, mismatched, outside the permit window, or lacks required regression/rollback evidence. Do not accept the repair as verified.'};
}
async function selfTest(){
 const permit={status:'BOUNDED_EXECUTION_PERMIT_READY',authority:{exactPatchExecutionApprovalVerified:true},patch:{sha256:'1'.repeat(64),changedFiles:['index.html']},window:{authorizedAt:'2027-01-01T00:00:00Z',expiresAt:'2027-01-01T00:05:00Z'}};
 const execution={phase76PermitSha256:'2'.repeat(64),executionPerformed:true,executor:'Named executor',environment:'Clean checkout',startedAt:'2027-01-01T00:01:00Z',completedAt:'2027-01-01T00:02:00Z',beforeCommitSha:'before',afterCommitSha:'after',afterRuntimeSha256:'3'.repeat(64),patchSha256:permit.patch.sha256,changedFiles:['index.html'],regressionResults:[{id:'short',status:'PASS',evidenceSha256:'4'.repeat(64)},{id:'long',status:'PASS',evidenceSha256:'5'.repeat(64)}],executionLogSha256:'6'.repeat(64),afterFileSha256:{'index.html':'7'.repeat(64)},rollbackVerified:true,rollbackEvidenceSha256:'8'.repeat(64),stopConditionsTriggered:false,unexpectedFiles:[],afterBuildId:'build-new',servedBuildId:'build-new',pageErrors:[],unhandledRejections:[]};
 const hashes={permit:'2'.repeat(64),execution:'9'.repeat(64)};
 const good=await audit({permit,execution,hashes}),wrong=await audit({permit,execution:{...execution,patchSha256:'f'.repeat(64)},hashes}),failedTest=await audit({permit,execution:{...execution,regressionResults:[{...execution.regressionResults[0],status:'FAIL'},execution.regressionResults[1]]},hashes}),rollback=await audit({permit,execution:{...execution,rollbackVerified:false},hashes});
 const pass=good.status==='BOUNDED_EXECUTION_RECEIPT_AUDITED'&&[wrong,failedTest,rollback].every(x=>x.status==='BOUNDED_EXECUTION_RECEIPT_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,patchMismatch:wrong.status,regressionFailure:failedTest.status,rollbackFailure:rollback.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['permit','execution','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase77-execution-receipt-audit.mjs --permit artifacts/phase76/bounded-execution-permit.json --execution artifacts/phase77/execution-receipt.json --out artifacts/phase77/audit.json');process.exitCode=2;return;}
 const files={permit:repoPath(String(args.permit)),execution:repoPath(String(args.execution))};
 const [permit,execution]=await Promise.all([read(files.permit),read(files.execution)]);
 const hashes={permit:sha(await fs.readFile(files.permit)),execution:sha(await fs.readFile(files.execution))};
 const report=await audit({permit,execution,hashes}),out=repoPath(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='BOUNDED_EXECUTION_RECEIPT_AUDITED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'BOUNDED_EXECUTION_RECEIPT_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

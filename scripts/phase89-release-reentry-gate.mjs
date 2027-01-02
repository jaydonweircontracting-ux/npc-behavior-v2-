#!/usr/bin/env node
/** Phase89: fail-closed release re-entry evidence gate. Does not authorize or perform deployment. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase87,phase88,authorization,hashes,now=Date.now()}){
 const p=obj(phase87),s=obj(phase88),a=obj(authorization),target=obj(p.recovery),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass:Boolean(pass),detail};if(!pass)findings.push({check:name,detail});};
 const recoveryId=target.recoveryId??p.recoveryId,commit=target.rollbackTargetCommitSha,runtime=target.rollbackTargetRuntimeSha256,build=target.rollbackTargetBuildId;
 const p87ok=p.status==='RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED'&&hash(hashes.phase87)&&text(recoveryId)&&text(target.operator)&&text(commit)&&hash(runtime)&&text(build)&&p.authority?.runtimeMutationAllowed===false&&arr(p.findings).length===0&&Object.values(obj(p.checks)).length>0&&Object.values(obj(p.checks)).every(x=>x?.pass===true);
 add('phase87_recovery_verified',p87ok,{status:p.status??null,recoveryId:recoveryId??null,commit:commit??null,build:build??null});
 const p88ok=s.status==='POST_RECOVERY_STABILITY_CONFIRMED'&&s.phase87ReportSha256===hashes.phase87&&hash(hashes.phase88)&&s.observationCount===3&&arr(s.findings).length===0&&s.summary?.failedObservations===0&&s.authority?.liveProbesExecuted===false&&s.authority?.runtimeMutationAllowed===false;
 add('phase88_stability_verified_and_bound',p88ok,{status:s.status??null,phase87HashMatches:s.phase87ReportSha256===hashes.phase87,observationCount:s.observationCount??null,findings:arr(s.findings).length});
 add('separate_release_reentry_authorization',a.decision==='AUTHORIZE_RELEASE_REENTRY_REVIEW'&&a.authorized===true&&a.scope==='RELEASE_REENTRY'&&text(a.reviewer)&&a.reviewer!==target.operator&&a.phase87Sha256===hashes.phase87&&a.phase88Sha256===hashes.phase88&&a.recoveryId===recoveryId&&a.rollbackTargetCommitSha===commit&&a.rollbackTargetRuntimeSha256===runtime&&a.rollbackTargetBuildId===build&&hash(a.attestationSha256),{decision:a.decision??null,scope:a.scope??null,reviewer:a.reviewer??null,reviewerDistinctFromRecoveryOperator:a.reviewer!==target.operator});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('release_reentry_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 add('input_hash_provenance_complete',hash(hashes.phase87)&&hash(hashes.phase88)&&hash(hashes.authorization),{phase87:hash(hashes.phase87),phase88:hash(hashes.phase88),authorization:hash(hashes.authorization)});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RELEASE_REENTRY_REVIEW_READY':'RELEASE_REENTRY_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase87Sha256:hashes.phase87,phase88Sha256:hashes.phase88,authorizationSha256:hashes.authorization},recovery:{recoveryId,rollbackTargetCommitSha:commit,rollbackTargetRuntimeSha256:runtime,rollbackTargetBuildId:build,executionId:target.executionId??null},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{evidenceGateOnly:true,releaseExecutionAuthorized:false,deploymentPerformed:false,rollbackPerformed:false,notificationsSent:false,runtimeMutationAllowed:false,requiresSeparateReleaseExecutionAuthorization:true}};
}
async function selfTest(){
 const now=Date.now(),phase87={status:'RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED',recovery:{recoveryId:'rec-1',operator:'operator',executionId:'exec-1',rollbackTargetCommitSha:'commit-old',rollbackTargetRuntimeSha256:'a'.repeat(64),rollbackTargetBuildId:'build-old'},authority:{runtimeMutationAllowed:false},checks:{execution_receipt_bound:{pass:true}},findings:[]},hashes={phase87:'b'.repeat(64),phase88:'c'.repeat(64),authorization:'d'.repeat(64)};
 const phase88={status:'POST_RECOVERY_STABILITY_CONFIRMED',phase87ReportSha256:hashes.phase87,observationCount:3,summary:{failedObservations:0},authority:{liveProbesExecuted:false,runtimeMutationAllowed:false},findings:[]};
 const authorization={decision:'AUTHORIZE_RELEASE_REENTRY_REVIEW',authorized:true,scope:'RELEASE_REENTRY',reviewer:'independent-reviewer',phase87Sha256:hashes.phase87,phase88Sha256:hashes.phase88,recoveryId:'rec-1',rollbackTargetCommitSha:'commit-old',rollbackTargetRuntimeSha256:'a'.repeat(64),rollbackTargetBuildId:'build-old',attestationSha256:'e'.repeat(64),authorizedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 const input={phase87,phase88,authorization,hashes,now},good=evaluate(input),drift=evaluate({...input,phase88:{...phase88,phase87ReportSha256:'f'.repeat(64)}}),sameReviewer=evaluate({...input,authorization:{...authorization,reviewer:'operator'}}),expired=evaluate({...input,authorization:{...authorization,expiresAt:new Date(now-1000).toISOString()}}),missingAuth=evaluate({...input,authorization:{...authorization,authorized:false}});
 const pass=good.status==='RELEASE_REENTRY_REVIEW_READY'&&[drift,sameReviewer,expired,missingAuth].every(x=>x.status==='RELEASE_REENTRY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,phase88HashMismatch:drift.status,sameReviewer:sameReviewer.status,expiredAuthorization:expired.status,missingAuthorization:missingAuth.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase87||!args.phase88||!args.authorization||!args.out){console.error('Usage: node scripts/phase89-release-reentry-gate.mjs --phase87 artifacts/phase87/recovery-verification.json --phase88 artifacts/phase88/stability-report.json --authorization artifacts/phase89/reentry-authorization.json --out artifacts/phase89/reentry-gate.json');process.exitCode=2;return;}
 const paths={phase87:file(String(args.phase87)),phase88:file(String(args.phase88)),authorization:file(String(args.authorization))};
 const [phase87,phase88,authorization]=await Promise.all([read(paths.phase87),read(paths.phase88),read(paths.authorization)]);
 const hashes={phase87:sha(await fs.readFile(paths.phase87)),phase88:sha(await fs.readFile(paths.phase88)),authorization:sha(await fs.readFile(paths.authorization))};
 const report=evaluate({phase87,phase88,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RELEASE_REENTRY_REVIEW_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RELEASE_REENTRY_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

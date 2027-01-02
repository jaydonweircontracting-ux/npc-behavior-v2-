#!/usr/bin/env node
/** Phase87: audit a separately authorized recovery execution and post-recovery proof. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8')),date=v=>Number.isFinite(Date.parse(v));
function evaluate({readiness,authorization,receipt,observation,hashes,now=Date.now()}){
 const ready=obj(readiness),auth=obj(authorization),r=obj(receipt),o=obj(observation),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass:Boolean(pass),detail};if(!pass)findings.push({check:name,detail});};
 const target=obj(obj(ready.recovery)),recoveryId=target.recoveryId;
 add('phase86_readiness_accepted',ready.status==='RECOVERY_PACKAGE_READY_FOR_SEPARATE_EXECUTION_REVIEW'&&ready.authority?.executionAuthorized===false&&hash(hashes.readiness)&&hash(hashes.authorization),{status:ready.status??null,readinessSha256:hashes.readiness});
 add('readiness_recovery_identity_complete',text(recoveryId)&&text(target.rollbackTargetCommitSha)&&hash(target.rollbackTargetRuntimeSha256)&&text(target.rollbackTargetBuildId)&&hash(target.packageSha256),{recoveryId:recoveryId??null,targetCommit:target.rollbackTargetCommitSha??null,targetBuild:target.rollbackTargetBuildId??null});
 add('separate_execution_authorization',auth.decision==='AUTHORIZE_RECOVERY_EXECUTION'&&auth.authorized===true&&text(auth.authorizer)&&auth.readinessSha256===hashes.readiness&&auth.recoveryPackageSha256===target.packageSha256&&auth.recoveryId===recoveryId,{decision:auth.decision??null,authorized:auth.authorized??false,authorizer:auth.authorizer??null});
 const issued=Date.parse(auth.authorizedAt),expires=Date.parse(auth.expiresAt);
 add('execution_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:auth.authorizedAt??null,expiresAt:auth.expiresAt??null});
 add('execution_receipt_bound',r.recoveryId===recoveryId&&r.recoveryPackageSha256===target.packageSha256&&r.readinessSha256===hashes.readiness&&text(r.operator)&&text(r.executionId)&&text(r.environment)&&r.executionSucceeded===true&&date(r.startedAt)&&date(r.completedAt)&&Date.parse(r.completedAt)>=Date.parse(r.startedAt),{recoveryId:r.recoveryId??null,executionId:r.executionId??null,executionSucceeded:r.executionSucceeded??false,startedAt:r.startedAt??null,completedAt:r.completedAt??null});
 add('execution_authorized_at_time',date(r.startedAt)&&Date.parse(r.startedAt)>=issued&&Date.parse(r.startedAt)<=now&&date(r.completedAt)&&Date.parse(r.completedAt)<=now,{authorizedAt:auth.authorizedAt??null,startedAt:r.startedAt??null});
 add('execution_receipt_provenance',hash(r.executionLogSha256)&&hash(r.operatorAttestationSha256)&&hash(r.recoveryArtifactSha256)&&r.recoveryArtifactSha256===target.packageSha256,{executionLogSha256:r.executionLogSha256??null,operatorAttestationSha256:r.operatorAttestationSha256??null,recoveryArtifactSha256:r.recoveryArtifactSha256??null});
 add('post_recovery_observation_fresh',o.recoveryId===recoveryId&&o.executionId===r.executionId&&date(o.observedAt)&&Date.parse(o.observedAt)>=Date.parse(r.completedAt)&&Date.parse(o.observedAt)<=now&&Number.isFinite(Number(o.maxAgeMinutes))&&Number(o.maxAgeMinutes)>0&&now-Date.parse(o.observedAt)<=Number(o.maxAgeMinutes)*60000,{observedAt:o.observedAt??null,maxAgeMinutes:o.maxAgeMinutes??null});
 const served=obj(o.servedIdentity);
 add('served_identity_matches_rollback_target',served.commitSha===target.rollbackTargetCommitSha&&served.runtimeSha256===target.rollbackTargetRuntimeSha256&&served.buildId===target.rollbackTargetBuildId&&served.verified===true,{servedCommit:served.commitSha??null,expectedCommit:target.rollbackTargetCommitSha??null,servedBuild:served.buildId??null,expectedBuild:target.rollbackTargetBuildId??null,verified:served.verified??false});
 add('post_recovery_health_and_smoke',o.endpointAvailable===true&&o.pageErrors===0&&o.unhandledRejections===0&&o.crashes===0&&arr(o.smokeTests).length>=3&&arr(o.smokeTests).every(t=>t&&t.passed===true&&hash(t.evidenceSha256)),{endpointAvailable:o.endpointAvailable??false,pageErrors:o.pageErrors??null,unhandledRejections:o.unhandledRejections??null,crashes:o.crashes??null,smokeTests:arr(o.smokeTests).length});
 add('observation_provenance',hash(o.probeBundleSha256)&&hash(o.servedArtifactSha256)&&hash(o.monitoringEvidenceSha256)&&hash(hashes.receipt)&&hash(hashes.observation),{probeBundleSha256:o.probeBundleSha256??null,servedArtifactSha256:o.servedArtifactSha256??null,monitoringEvidenceSha256:o.monitoringEvidenceSha256??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED':'RECOVERY_EXECUTION_VERIFICATION_REJECTED',sourceHashes:{readinessSha256:hashes.readiness,authorizationSha256:hashes.authorization,receiptSha256:hashes.receipt,observationSha256:hashes.observation},recovery:{recoveryId:recoveryId??null,executionId:r.executionId??null,environment:r.environment??null,rollbackTargetCommitSha:target.rollbackTargetCommitSha??null,rollbackTargetRuntimeSha256:target.rollbackTargetRuntimeSha256??null,rollbackTargetBuildId:target.rollbackTargetBuildId??null,servedIdentity:served},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{auditOnly:true,recoveryExecutedByAuditor:false,rollbackExecutedByAuditor:false,deploymentPerformedByAuditor:false,executionAuthorizedByAuditor:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),readiness={status:'RECOVERY_PACKAGE_READY_FOR_SEPARATE_EXECUTION_REVIEW',authority:{executionAuthorized:false},recovery:{recoveryId:'rec-1',rollbackTargetCommitSha:'commit-old',rollbackTargetRuntimeSha256:'a'.repeat(64),rollbackTargetBuildId:'build-old',packageSha256:'b'.repeat(64)}};
 const hashes={readiness:'c'.repeat(64),authorization:'5'.repeat(64),receipt:'d'.repeat(64),observation:'e'.repeat(64)};
 const authorization={decision:'AUTHORIZE_RECOVERY_EXECUTION',authorized:true,authorizer:'owner',authorizedAt:new Date(now-120000).toISOString(),expiresAt:new Date(now+120000).toISOString(),readinessSha256:hashes.readiness,recoveryPackageSha256:'b'.repeat(64),recoveryId:'rec-1'};
 const receipt={recoveryId:'rec-1',recoveryPackageSha256:'b'.repeat(64),readinessSha256:hashes.readiness,operator:'operator',executionId:'exec-1',environment:'production',executionSucceeded:true,startedAt:new Date(now-60000).toISOString(),completedAt:new Date(now-30000).toISOString(),executionLogSha256:'f'.repeat(64),operatorAttestationSha256:'1'.repeat(64),recoveryArtifactSha256:'b'.repeat(64)};
 const observation={recoveryId:'rec-1',executionId:'exec-1',observedAt:new Date(now-10000).toISOString(),maxAgeMinutes:10,servedIdentity:{commitSha:'commit-old',runtimeSha256:'a'.repeat(64),buildId:'build-old',verified:true},endpointAvailable:true,pageErrors:0,unhandledRejections:0,crashes:0,smokeTests:[1,2,3].map(n=>({passed:true,evidenceSha256:String(n).repeat(64)})),probeBundleSha256:'2'.repeat(64),servedArtifactSha256:'3'.repeat(64),monitoringEvidenceSha256:'4'.repeat(64)};
 const input={readiness,authorization,receipt,observation,hashes,now};
 const good=evaluate(input),wrongBuild=evaluate({...input,observation:{...observation,servedIdentity:{...observation.servedIdentity,buildId:'unexpected'}}}),noAuth=evaluate({...input,authorization:{...authorization,authorized:false}}),stale=evaluate({...input,observation:{...observation,observedAt:new Date(now-3600000).toISOString()}}),badSmoke=evaluate({...input,observation:{...observation,smokeTests:[]}});
 const pass=good.status==='RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED'&&[wrongBuild,noAuth,stale,badSmoke].every(x=>x.status==='RECOVERY_EXECUTION_VERIFICATION_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,failedChecks:good.findings.map(x=>x.check),wrongServedBuild:wrongBuild.status,missingAuthorization:noAuth.status,staleObservation:stale.status,missingSmoke:badSmoke.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['readiness','authorization','receipt','observation','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase87-recovery-execution-verifier.mjs --readiness artifacts/phase86/recovery-readiness.json --authorization artifacts/phase87/execution-authorization.json --receipt artifacts/phase87/execution-receipt.json --observation artifacts/phase87/post-recovery-observation.json --out artifacts/phase87/recovery-verification.json');process.exitCode=2;return;}
 const files={readiness:file(String(args.readiness)),authorization:file(String(args.authorization)),receipt:file(String(args.receipt)),observation:file(String(args.observation))};
 const [readiness,authorization,receipt,observation]=await Promise.all([read(files.readiness),read(files.authorization),read(files.receipt),read(files.observation)]);
 const hashes={readiness:sha(await fs.readFile(files.readiness)),authorization:sha(await fs.readFile(files.authorization)),receipt:sha(await fs.readFile(files.receipt)),observation:sha(await fs.readFile(files.observation))};
 const report=evaluate({readiness,authorization,receipt,observation,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RECOVERY_EXECUTION_VERIFICATION_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

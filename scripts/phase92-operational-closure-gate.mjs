#!/usr/bin/env node
/** Phase92: final operational closure evidence gate. No sign-off, release or runtime actions. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase90,phase91,authorization,hashes,now=Date.now()}){
 const p=obj(phase90),s=obj(phase91),release=obj(p.release),a=obj(authorization),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass:Boolean(pass),detail};if(!pass)findings.push({check:name,detail});};
 const identity=text(release.targetCommitSha)&&hash(release.targetRuntimeSha256)&&text(release.targetBuildId)&&text(release.releaseId)&&text(release.recoveryId);
 const p90ok=p.status==='RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED'&&identity&&hash(hashes.phase90)&&arr(p.findings).length===0&&Object.values(obj(p.checks)).length>0&&Object.values(obj(p.checks)).every(x=>x?.pass===true)&&p.summary?.failed===0&&p.authority?.runtimeMutationAllowed===false;
 add('phase90_release_execution_verified',p90ok,{status:p.status??null,identityComplete:identity,failed:p.summary?.failed??null});
 const p91ok=s.status==='POST_RELEASE_STABILITY_CONFIRMED'&&s.phase90ReportSha256===hashes.phase90&&hash(hashes.phase91)&&s.observationCount===3&&arr(s.findings).length===0&&s.summary?.failedObservations===0&&s.summary?.failed===0&&s.authority?.liveMonitoringPerformed===false&&s.authority?.runtimeMutationAllowed===false&&s.release?.releaseId===release.releaseId&&s.release?.recoveryId===release.recoveryId&&s.release?.targetCommitSha===release.targetCommitSha&&s.release?.targetRuntimeSha256===release.targetRuntimeSha256&&s.release?.targetBuildId===release.targetBuildId;
 add('phase91_stability_confirmed_and_bound',p91ok,{status:s.status??null,phase90HashMatches:s.phase90ReportSha256===hashes.phase90,observationCount:s.observationCount??null,findings:arr(s.findings).length});
 add('independent_operational_closure_authorization',a.decision==='AUTHORIZE_OPERATIONAL_CLOSURE'&&a.authorized===true&&a.scope==='OPERATIONAL_CLOSURE'&&text(a.approver)&&a.approver!==release.operator&&a.phase90Sha256===hashes.phase90&&a.phase91Sha256===hashes.phase91&&a.releaseId===release.releaseId&&a.recoveryId===release.recoveryId&&a.targetCommitSha===release.targetCommitSha&&a.targetRuntimeSha256===release.targetRuntimeSha256&&a.targetBuildId===release.targetBuildId&&hash(a.attestationSha256),{decision:a.decision??null,scope:a.scope??null,approver:a.approver??null,approverDistinctFromReleaseOperator:a.approver!==release.operator});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('closure_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 add('all_input_hashes_present',hash(hashes.phase90)&&hash(hashes.phase91)&&hash(hashes.authorization),{phase90:hash(hashes.phase90),phase91:hash(hashes.phase91),authorization:hash(hashes.authorization)});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'OPERATIONAL_CLOSURE_REVIEW_READY':'OPERATIONAL_CLOSURE_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase90Sha256:hashes.phase90,phase91Sha256:hashes.phase91,authorizationSha256:hashes.authorization},release:{releaseId:release.releaseId??null,recoveryId:release.recoveryId??null,operator:release.operator??null,targetCommitSha:release.targetCommitSha??null,targetRuntimeSha256:release.targetRuntimeSha256??null,targetBuildId:release.targetBuildId??null},operationalClosureApprover:a.approver??null,checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{evidenceGateOnly:true,organizationalSignoffPerformed:false,releaseExecutionAuthorized:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),hashes={phase90:'a'.repeat(64),phase91:'b'.repeat(64),authorization:'c'.repeat(64)};
 const phase90={status:'RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED',authority:{runtimeMutationAllowed:false},findings:[],checks:{all:{pass:true}},summary:{failed:0},release:{releaseId:'rel-1',recoveryId:'rec-1',operator:'release-operator',targetCommitSha:'commit-1',targetRuntimeSha256:'d'.repeat(64),targetBuildId:'build-1'}};
 const phase91={status:'POST_RELEASE_STABILITY_CONFIRMED',phase90ReportSha256:hashes.phase90,observationCount:3,findings:[],summary:{failedObservations:0,failed:0},authority:{liveMonitoringPerformed:false,runtimeMutationAllowed:false},release:{releaseId:'rel-1',recoveryId:'rec-1',targetCommitSha:'commit-1',targetRuntimeSha256:'d'.repeat(64),targetBuildId:'build-1'}};
 const authorization={decision:'AUTHORIZE_OPERATIONAL_CLOSURE',authorized:true,scope:'OPERATIONAL_CLOSURE',approver:'independent-approver',phase90Sha256:hashes.phase90,phase91Sha256:hashes.phase91,releaseId:'rel-1',recoveryId:'rec-1',targetCommitSha:'commit-1',targetRuntimeSha256:'d'.repeat(64),targetBuildId:'build-1',attestationSha256:'e'.repeat(64),authorizedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 const input={phase90,phase91,authorization,hashes,now},good=evaluate(input),mismatch=evaluate({...input,phase91:{...phase91,phase90ReportSha256:'f'.repeat(64)}}),sameApprover=evaluate({...input,authorization:{...authorization,approver:'release-operator'}}),expired=evaluate({...input,authorization:{...authorization,expiresAt:new Date(now-1000).toISOString()}}),missingAuth=evaluate({...input,authorization:{...authorization,authorized:false}});
 const pass=good.status==='OPERATIONAL_CLOSURE_REVIEW_READY'&&[mismatch,sameApprover,expired,missingAuth].every(x=>x.status==='OPERATIONAL_CLOSURE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,phase91Mismatch:mismatch.status,sameApprover:sameApprover.status,expiredAuthorization:expired.status,missingAuthorization:missingAuth.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase90||!args.phase91||!args.authorization||!args.out){console.error('Usage: node scripts/phase92-operational-closure-gate.mjs --phase90 artifacts/phase90/release-verification.json --phase91 artifacts/phase91/release-stability-report.json --authorization artifacts/phase92/closure-authorization.json --out artifacts/phase92/closure-report.json');process.exitCode=2;return;}
 const paths={phase90:file(String(args.phase90)),phase91:file(String(args.phase91)),authorization:file(String(args.authorization))};
 const [phase90,phase91,authorization]=await Promise.all([read(paths.phase90),read(paths.phase91),read(paths.authorization)]);
 const hashes={phase90:sha(await fs.readFile(paths.phase90)),phase91:sha(await fs.readFile(paths.phase91)),authorization:sha(await fs.readFile(paths.authorization))};
 const report=evaluate({phase90,phase91,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='OPERATIONAL_CLOSURE_REVIEW_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'OPERATIONAL_CLOSURE_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

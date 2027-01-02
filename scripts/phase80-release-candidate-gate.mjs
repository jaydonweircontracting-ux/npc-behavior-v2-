#!/usr/bin/env node
/** Phase80: decide whether a long-horizon-verified repair has sufficient release evidence and explicit owner authorization. Read-only; never deploys. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url)),REPO_ROOT=path.resolve(SCRIPT_DIR,'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const repoPath=v=>path.isAbsolute(v)?v:path.resolve(REPO_ROOT,v);
function evaluate({phase79,release,authorization,hashes,now=Date.now()}){
 const p=obj(phase79),r=obj(release),a=obj(authorization),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase79_long_horizon_stability_accepted',p.status==='REPAIR_LONG_HORIZON_STABILITY_CONFIRMED'&&obj(p.authority).longHorizonEvidenceAuditOnly===true,{status:p.status??null});
 add('release_manifest_binds_exact_phase79',r.phase79AuditSha256===hashes.phase79,{recorded:r.phase79AuditSha256??null,actual:hashes.phase79});
 add('release_identity_matches_verified_repair',text(r.releaseCommitSha)&&r.releaseCommitSha===p.campaign?.repairCommitSha&&hash(r.runtimeSha256)&&r.runtimeSha256===p.campaign?.runtimeSha256&&text(r.buildId),{releaseCommitSha:r.releaseCommitSha??null,verifiedCommitSha:p.campaign?.repairCommitSha??null,runtimeSha256:r.runtimeSha256??null,verifiedRuntimeSha256:p.campaign?.runtimeSha256??null,buildId:r.buildId??null});
 add('release_artifacts_and_provenance_complete',hash(r.bundleSha256)&&hash(r.sourceMapSha256)&&hash(r.buildManifestSha256)&&text(r.artifactLocation)&&text(r.pagesWorkflowRunId),{bundleSha256:r.bundleSha256??null,sourceMapSha256:r.sourceMapSha256??null,buildManifestSha256:r.buildManifestSha256??null,artifactLocation:r.artifactLocation??null,pagesWorkflowRunId:r.pagesWorkflowRunId??null});
 add('served_build_matches_candidate',r.servedBuildVerified===true&&r.servedCommitSha===r.releaseCommitSha&&r.servedBuildId===r.buildId&&r.servedRuntimeSha256===r.runtimeSha256,{servedBuildVerified:r.servedBuildVerified??false,servedCommitSha:r.servedCommitSha??null,servedBuildId:r.servedBuildId??null,servedRuntimeSha256:r.servedRuntimeSha256??null});
 const smoke=arr(r.smokeTests);
 add('release_smoke_tests_passed',smoke.length>=3&&smoke.every(t=>obj(t).status==='PASS'&&text(obj(t).id)&&hash(obj(t).evidenceSha256)),smoke.map(t=>({id:obj(t).id,status:obj(t).status,evidenceSha256:obj(t).evidenceSha256})));
 add('release_health_and_rollback_ready',Array.isArray(r.pageErrors)&&r.pageErrors.length===0&&Array.isArray(r.unhandledRejections)&&r.unhandledRejections.length===0&&text(r.rollbackCommitSha)&&hash(r.rollbackBundleSha256)&&text(r.rollbackProcedure)&&text(r.monitoringOwner),{pageErrors:r.pageErrors??null,unhandledRejections:r.unhandledRejections??null,rollbackCommitSha:r.rollbackCommitSha??null,rollbackBundleSha256:r.rollbackBundleSha256??null,rollbackProcedure:r.rollbackProcedure??null,monitoringOwner:r.monitoringOwner??null});
 add('explicit_release_authorization',a.decision==='AUTHORIZE_RELEASE_CANDIDATE'&&a.authorized===true&&text(a.authorizer)&&text(a.authorizerRole)&&text(a.authorizedAt)&&text(a.expiresAt)&&text(a.rationale)&&a.phase79AuditSha256===hashes.phase79&&a.releaseManifestSha256===hashes.release&&a.releaseCommitSha===r.releaseCommitSha,{decision:a.decision??null,authorized:a.authorized??false,authorizer:a.authorizer??null,authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('release_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null,now:new Date(now).toISOString()});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RELEASE_CANDIDATE_READY_FOR_SEPARATE_DEPLOYMENT_REVIEW':'RELEASE_CANDIDATE_BLOCKED',sourceHashes:{phase79AuditSha256:hashes.phase79,releaseManifestSha256:hashes.release,authorizationSha256:hashes.authorization},candidate:{commitSha:r.releaseCommitSha??null,runtimeSha256:r.runtimeSha256??null,buildId:r.buildId??null,bundleSha256:r.bundleSha256??null,servedBuildVerified:r.servedBuildVerified??false,pagesWorkflowRunId:r.pagesWorkflowRunId??null},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{releaseReadinessDecisionOnly:true,deploymentPerformed:false,workflowTriggered:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false,requiresSeparateDeploymentApproval:true},interpretation:pass?'Evidence supports presenting this exact release candidate for a separate deployment review. No deployment was performed or authorized by this gate.':'Release candidate is blocked: long-horizon evidence, served identity, artifact provenance, smoke tests, rollback readiness or current owner authorization is missing or inconsistent.'};
}
async function selfTest(){
 const phase79={status:'REPAIR_LONG_HORIZON_STABILITY_CONFIRMED',authority:{longHorizonEvidenceAuditOnly:true},campaign:{repairCommitSha:'commit-1',runtimeSha256:'1'.repeat(64)}};
 const release={phase79AuditSha256:'2'.repeat(64),releaseCommitSha:'commit-1',runtimeSha256:'1'.repeat(64),buildId:'build-1',bundleSha256:'3'.repeat(64),sourceMapSha256:'4'.repeat(64),buildManifestSha256:'5'.repeat(64),artifactLocation:'artifact://release',pagesWorkflowRunId:'run-1',servedBuildVerified:true,servedCommitSha:'commit-1',servedBuildId:'build-1',servedRuntimeSha256:'1'.repeat(64),smokeTests:[{id:'load',status:'PASS',evidenceSha256:'6'.repeat(64)},{id:'save-load',status:'PASS',evidenceSha256:'7'.repeat(64)},{id:'npc-loop',status:'PASS',evidenceSha256:'8'.repeat(64)}],pageErrors:[],unhandledRejections:[],rollbackCommitSha:'rollback-1',rollbackBundleSha256:'9'.repeat(64),rollbackProcedure:'Restore previous build',monitoringOwner:'Owner'};
 const authorization={decision:'AUTHORIZE_RELEASE_CANDIDATE',authorized:true,authorizer:'Owner',authorizerRole:'Project owner',authorizedAt:'2027-01-01T00:00:00Z',expiresAt:'2027-01-01T01:00:00Z',rationale:'Review exact candidate',phase79AuditSha256:'2'.repeat(64),releaseManifestSha256:'a'.repeat(64),releaseCommitSha:'commit-1'};
 const hashes={phase79:'2'.repeat(64),release:'a'.repeat(64),authorization:'b'.repeat(64)},input={phase79,release,authorization,hashes,now:Date.parse('2027-01-01T00:10:00Z')};
 const good=evaluate(input),badServe=evaluate({...input,release:{...release,servedBuildId:'old-build'}}),badAuth=evaluate({...input,authorization:{...authorization,authorized:false}}),expired=evaluate({...input,now:Date.parse('2027-01-01T02:00:00Z')});
 const pass=good.status==='RELEASE_CANDIDATE_READY_FOR_SEPARATE_DEPLOYMENT_REVIEW'&&[badServe,badAuth,expired].every(x=>x.status==='RELEASE_CANDIDATE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,servedBuildMismatch:badServe.status,missingAuthorization:badAuth.status,expiredAuthorization:expired.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase79-audit','release','authorization','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase80-release-candidate-gate.mjs --phase79-audit artifacts/phase79/stability-audit.json --release artifacts/phase80/release-candidate.json --authorization artifacts/phase80/release-authorization.json --out artifacts/phase80/release-readiness.json');process.exitCode=2;return;}
 const files={phase79:repoPath(String(args['phase79-audit'])),release:repoPath(String(args.release)),authorization:repoPath(String(args.authorization))};
 const [phase79,release,authorization]=await Promise.all([read(files.phase79),read(files.release),read(files.authorization)]);
 const hashes={phase79:sha(await fs.readFile(files.phase79)),release:sha(await fs.readFile(files.release)),authorization:sha(await fs.readFile(files.authorization))};
 const report=evaluate({phase79,release,authorization,hashes}),out=repoPath(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RELEASE_CANDIDATE_READY_FOR_SEPARATE_DEPLOYMENT_REVIEW'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RELEASE_CANDIDATE_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

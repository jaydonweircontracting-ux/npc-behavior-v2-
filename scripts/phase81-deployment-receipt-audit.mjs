#!/usr/bin/env node
/** Phase81: audit a claimed deployment against the exact Phase80 candidate decision. Read-only; does not deploy or roll back. */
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
function evaluate({phase80,authorization,deployment,hashes}){
 const p=obj(phase80),a=obj(authorization),d=obj(deployment),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase80_candidate_ready',p.status==='RELEASE_CANDIDATE_READY_FOR_SEPARATE_DEPLOYMENT_REVIEW'&&obj(p.authority).requiresSeparateDeploymentApproval===true,{status:p.status??null});
 add('deployment_binds_exact_phase80_and_candidate',d.phase80DecisionSha256===hashes.phase80&&d.candidateCommitSha===p.candidate?.commitSha&&d.candidateRuntimeSha256===p.candidate?.runtimeSha256&&d.candidateBuildId===p.candidate?.buildId,{phase80Sha256:d.phase80DecisionSha256??null,actualPhase80Sha256:hashes.phase80,candidateCommitSha:d.candidateCommitSha??null,expectedCommitSha:p.candidate?.commitSha??null});
 add('separate_deployment_authorization',a.decision==='AUTHORIZE_DEPLOYMENT'&&a.authorized===true&&text(a.authorizer)&&text(a.authorizedAt)&&a.phase80DecisionSha256===hashes.phase80&&a.candidateCommitSha===p.candidate?.commitSha,{decision:a.decision??null,authorized:a.authorized??false,authorizer:a.authorizer??null,authorizedAt:a.authorizedAt??null});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('deployment_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=Date.now()&&expires>Date.now()&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 add('deployment_execution_provenance',d.deploymentPerformed===true&&text(d.workflowRunId)&&text(d.workflowRunUrl)&&text(d.startedAt)&&text(d.completedAt)&&text(d.environment)&&text(d.executor),{deploymentPerformed:d.deploymentPerformed??false,workflowRunId:d.workflowRunId??null,workflowRunUrl:d.workflowRunUrl??null,startedAt:d.startedAt??null,completedAt:d.completedAt??null,environment:d.environment??null,executor:d.executor??null});
 add('served_identity_matches_candidate',d.servedCommitSha===p.candidate?.commitSha&&d.servedRuntimeSha256===p.candidate?.runtimeSha256&&d.servedBuildId===p.candidate?.buildId&&d.servedBuildVerified===true,{servedCommitSha:d.servedCommitSha??null,servedRuntimeSha256:d.servedRuntimeSha256??null,servedBuildId:d.servedBuildId??null,servedBuildVerified:d.servedBuildVerified??false});
 add('post_deployment_health',Array.isArray(d.pageErrors)&&d.pageErrors.length===0&&Array.isArray(d.unhandledRejections)&&d.unhandledRejections.length===0&&d.smokeTestsPassed===true&&d.rollbackAvailable===true,{pageErrors:d.pageErrors??null,unhandledRejections:d.unhandledRejections??null,smokeTestsPassed:d.smokeTestsPassed??false,rollbackAvailable:d.rollbackAvailable??false});
 add('deployment_evidence_hashes',hash(d.workflowLogSha256)&&hash(d.servedArtifactSha256)&&hash(d.smokeEvidenceSha256)&&hash(d.monitoringEvidenceSha256),{workflowLogSha256:d.workflowLogSha256??null,servedArtifactSha256:d.servedArtifactSha256??null,smokeEvidenceSha256:d.smokeEvidenceSha256??null,monitoringEvidenceSha256:d.monitoringEvidenceSha256??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'DEPLOYMENT_RECEIPT_AUDITED':'DEPLOYMENT_RECEIPT_REJECTED',sourceHashes:{phase80DecisionSha256:hashes.phase80,authorizationSha256:hashes.authorization,deploymentReceiptSha256:hashes.deployment},deployment:{workflowRunId:d.workflowRunId??null,workflowRunUrl:d.workflowRunUrl??null,startedAt:d.startedAt??null,completedAt:d.completedAt??null,servedCommitSha:d.servedCommitSha??null,servedRuntimeSha256:d.servedRuntimeSha256??null,servedBuildId:d.servedBuildId??null},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{deploymentEvidenceAuditOnly:true,deploymentPerformedByAuditor:false,rollbackPerformed:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false},interpretation:pass?'The supplied deployment receipt matches the separately authorized candidate and reports verified served identity, health, rollback availability and evidence hashes. This audit did not deploy or independently query the serving platform.':'Deployment receipt is unauthorized, mismatched, unhealthy, incomplete or missing provenance. Treat the release as unverified and follow the separately documented rollback process if required.'};
}
async function selfTest(){
 const phase80={status:'RELEASE_CANDIDATE_READY_FOR_SEPARATE_DEPLOYMENT_REVIEW',authority:{requiresSeparateDeploymentApproval:true},candidate:{commitSha:'commit-1',runtimeSha256:'1'.repeat(64),buildId:'build-1'}};
 const authorization={decision:'AUTHORIZE_DEPLOYMENT',authorized:true,authorizer:'Owner',authorizedAt:new Date(Date.now()-60000).toISOString(),expiresAt:new Date(Date.now()+60000).toISOString(),phase80DecisionSha256:'2'.repeat(64),candidateCommitSha:'commit-1'};
 const deployment={phase80DecisionSha256:'2'.repeat(64),candidateCommitSha:'commit-1',candidateRuntimeSha256:'1'.repeat(64),candidateBuildId:'build-1',deploymentPerformed:true,workflowRunId:'run-1',workflowRunUrl:'https://example.invalid/run/1',startedAt:new Date(Date.now()-30000).toISOString(),completedAt:new Date().toISOString(),environment:'production',executor:'release-operator',servedCommitSha:'commit-1',servedRuntimeSha256:'1'.repeat(64),servedBuildId:'build-1',servedBuildVerified:true,pageErrors:[],unhandledRejections:[],smokeTestsPassed:true,rollbackAvailable:true,workflowLogSha256:'3'.repeat(64),servedArtifactSha256:'4'.repeat(64),smokeEvidenceSha256:'5'.repeat(64),monitoringEvidenceSha256:'6'.repeat(64)};
 const hashes={phase80:'2'.repeat(64),authorization:'7'.repeat(64),deployment:'8'.repeat(64)},input={phase80,authorization,deployment,hashes};
 const good=evaluate(input),wrong=evaluate({...input,deployment:{...deployment,servedBuildId:'old'}}),noApproval=evaluate({...input,authorization:{...authorization,authorized:false}}),unhealthy=evaluate({...input,deployment:{...deployment,pageErrors:['uncaught']}});
 const pass=good.status==='DEPLOYMENT_RECEIPT_AUDITED'&&[wrong,noApproval,unhealthy].every(x=>x.status==='DEPLOYMENT_RECEIPT_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,servedBuildMismatch:wrong.status,missingAuthorization:noApproval.status,unhealthy:unhealthy.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase80-decision','authorization','deployment','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase81-deployment-receipt-audit.mjs --phase80-decision artifacts/phase80/release-readiness.json --authorization artifacts/phase81/deployment-authorization.json --deployment artifacts/phase81/deployment-receipt.json --out artifacts/phase81/deployment-audit.json');process.exitCode=2;return;}
 const files={phase80:repoPath(String(args['phase80-decision'])),authorization:repoPath(String(args.authorization)),deployment:repoPath(String(args.deployment))};
 const [phase80,authorization,deployment]=await Promise.all([read(files.phase80),read(files.authorization),read(files.deployment)]);
 const hashes={phase80:sha(await fs.readFile(files.phase80)),authorization:sha(await fs.readFile(files.authorization)),deployment:sha(await fs.readFile(files.deployment))};
 const report=evaluate({phase80,authorization,deployment,hashes}),out=repoPath(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='DEPLOYMENT_RECEIPT_AUDITED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'DEPLOYMENT_RECEIPT_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

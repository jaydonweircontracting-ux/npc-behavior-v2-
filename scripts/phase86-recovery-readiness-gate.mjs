#!/usr/bin/env node
/** Phase86: validate a proposed recovery package and rollback readiness evidence. Never executes recovery. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({incidentLedger,alertPlan,recovery,authorization,hashes,now=Date.now()}){
 const l=obj(incidentLedger),p=obj(alertPlan),r=obj(recovery),a=obj(authorization),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass:Boolean(pass),detail};if(!pass)findings.push({check:name,detail});};
 add('incident_context_valid',['DRIFT_INCIDENT_RECORDED','INCIDENT_EVIDENCE_INCOMPLETE'].includes(l.status)&&obj(l.authority).readOnly===true&&hash(hashes.ledger),{status:l.status??null,ledgerSha256:hashes.ledger});
 add('alert_policy_context_valid',['ALERT_PLAN_READY','ALERT_SUPPRESSED_DEDUPLICATED','ALERT_POLICY_INPUT_REJECTED'].includes(p.status)&&hash(hashes.alertPlan),{status:p.status??null,alertPlanSha256:hashes.alertPlan});
 add('recovery_package_complete',text(r.recoveryId)&&text(r.environment)&&text(r.recoveryOwner)&&text(r.preparedAt)&&text(r.rollbackTargetCommitSha)&&hash(r.rollbackTargetRuntimeSha256)&&text(r.rollbackTargetBuildId)&&text(r.packageLocation),{recoveryId:r.recoveryId??null,environment:r.environment??null,recoveryOwner:r.recoveryOwner??null,rollbackTargetCommitSha:r.rollbackTargetCommitSha??null});
 add('recovery_artifact_integrity',hash(r.packageSha256)&&hash(r.runbookSha256)&&hash(r.smokePlanSha256)&&hash(r.backupEvidenceSha256),{packageSha256:r.packageSha256??null,runbookSha256:r.runbookSha256??null,smokePlanSha256:r.smokePlanSha256??null,backupEvidenceSha256:r.backupEvidenceSha256??null});
 add('recovery_validation_evidence',r.backupVerified===true&&r.rollbackTargetVerified===true&&r.dryRunPassed===true&&r.postRecoverySmokeDefined===true&&text(r.validationOperator)&&validDate(r.validatedAt),{backupVerified:r.backupVerified??false,rollbackTargetVerified:r.rollbackTargetVerified??false,dryRunPassed:r.dryRunPassed??false,postRecoverySmokeDefined:r.postRecoverySmokeDefined??false,validationOperator:r.validationOperator??null,validatedAt:r.validatedAt??null});
 add('recovery_authorization_separate',a.decision==='AUTHORIZE_RECOVERY_READINESS_REVIEW'&&a.authorized===true&&text(a.authorizer)&&a.ledgerSha256===hashes.ledger&&a.recoveryPackageSha256===r.packageSha256,{decision:a.decision??null,authorized:a.authorized??false,authorizer:a.authorizer??null});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('recovery_review_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 add('validation_after_package_preparation',validDate(r.preparedAt)&&validDate(r.validatedAt)&&Date.parse(r.validatedAt)>=Date.parse(r.preparedAt)&&Date.parse(r.validatedAt)<=now,{preparedAt:r.preparedAt??null,validatedAt:r.validatedAt??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RECOVERY_PACKAGE_READY_FOR_SEPARATE_EXECUTION_REVIEW':'RECOVERY_PACKAGE_NOT_READY',sourceHashes:{incidentLedgerSha256:hashes.ledger,alertPlanSha256:hashes.alertPlan,recoveryPackageSha256:hashes.recovery,authorizationSha256:hashes.authorization},recovery:{recoveryId:r.recoveryId??null,environment:r.environment??null,rollbackTargetCommitSha:r.rollbackTargetCommitSha??null,rollbackTargetRuntimeSha256:r.rollbackTargetRuntimeSha256??null,rollbackTargetBuildId:r.rollbackTargetBuildId??null,packageSha256:r.packageSha256??null},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{readinessAuditOnly:true,recoveryExecuted:false,rollbackExecuted:false,deploymentPerformed:false,runtimeMutationAllowed:false,executionAuthorized:false}};
}
function validDate(v){return Number.isFinite(Date.parse(v));}
async function selfTest(){
 const now=Date.now(),ledger={status:'DRIFT_INCIDENT_RECORDED',authority:{readOnly:true}},plan={status:'ALERT_PLAN_READY'};
 const recovery={recoveryId:'rec-1',environment:'production',recoveryOwner:'ops',preparedAt:new Date(now-120000).toISOString(),rollbackTargetCommitSha:'old-commit',rollbackTargetRuntimeSha256:'a'.repeat(64),rollbackTargetBuildId:'old-build',packageLocation:'vault://recovery/1',packageSha256:'b'.repeat(64),runbookSha256:'c'.repeat(64),smokePlanSha256:'d'.repeat(64),backupEvidenceSha256:'e'.repeat(64),backupVerified:true,rollbackTargetVerified:true,dryRunPassed:true,postRecoverySmokeDefined:true,validationOperator:'validator',validatedAt:new Date(now-60000).toISOString()};
 const authorization={decision:'AUTHORIZE_RECOVERY_READINESS_REVIEW',authorized:true,authorizer:'owner',authorizedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString(),ledgerSha256:'f'.repeat(64),recoveryPackageSha256:'b'.repeat(64)};
 const input={incidentLedger:ledger,alertPlan:plan,recovery,authorization,hashes:{ledger:'f'.repeat(64),alertPlan:'1'.repeat(64),recovery:'b'.repeat(64),authorization:'2'.repeat(64)},now};
 const good=evaluate(input),noDryRun=evaluate({...input,recovery:{...recovery,dryRunPassed:false}}),badAuth=evaluate({...input,authorization:{...authorization,authorized:false}}),stale=evaluate({...input,authorization:{...authorization,expiresAt:new Date(now-1000).toISOString()}});
 const pass=good.status==='RECOVERY_PACKAGE_READY_FOR_SEPARATE_EXECUTION_REVIEW'&&[noDryRun,badAuth,stale].every(x=>x.status==='RECOVERY_PACKAGE_NOT_READY');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,dryRunFailure:noDryRun.status,missingAuthorization:badAuth.status,expiredAuthorization:stale.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['ledger','alert-plan','recovery','authorization','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase86-recovery-readiness-gate.mjs --ledger artifacts/phase83/incident-ledger.json --alert-plan artifacts/phase84/alert-plan.json --recovery artifacts/phase86/recovery-package.json --authorization artifacts/phase86/readiness-authorization.json --out artifacts/phase86/recovery-readiness.json');process.exitCode=2;return;}
 const files={ledger:file(String(args.ledger)),alertPlan:file(String(args['alert-plan'])),recovery:file(String(args.recovery)),authorization:file(String(args.authorization))};
 const [incidentLedger,alertPlan,recovery,authorization]=await Promise.all([read(files.ledger),read(files.alertPlan),read(files.recovery),read(files.authorization)]);
 const hashes={ledger:sha(await fs.readFile(files.ledger)),alertPlan:sha(await fs.readFile(files.alertPlan)),recovery:sha(await fs.readFile(files.recovery)),authorization:sha(await fs.readFile(files.authorization))};
 const report=evaluate({incidentLedger,alertPlan,recovery,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RECOVERY_PACKAGE_READY_FOR_SEPARATE_EXECUTION_REVIEW'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RECOVERY_PACKAGE_NOT_READY',error:String(e?.stack||e)},null,2));process.exitCode=2;});

#!/usr/bin/env node
/** Phase93: verify final operational closure authorization against the complete Phase90-92 chain. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase90,phase91,phase92,authorization,hashes,now=Date.now()}){
 const p90=obj(phase90),p91=obj(phase91),p92=obj(phase92),release=obj(p90.release),a=obj(authorization),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass:Boolean(pass),detail};if(!pass)findings.push({check:name,detail});};
 const p92ok=p92.status==='OPERATIONAL_CLOSURE_REVIEW_READY'&&hash(hashes.phase92)&&p92.sourceHashes?.phase90Sha256===hashes.phase90&&p92.sourceHashes?.phase91Sha256===hashes.phase91&&text(p92.operationalClosureApprover)&&arr(p92.findings).length===0&&Object.values(obj(p92.checks)).length>0&&Object.values(obj(p92.checks)).every(x=>x?.pass===true)&&p92.summary?.failed===0&&p92.authority?.organizationalSignoffPerformed===false&&p92.authority?.runtimeMutationAllowed===false;
 add('phase92_operational_closure_gate_verified',p92ok,{status:p92.status??null,phase90HashMatches:p92.sourceHashes?.phase90Sha256===hashes.phase90,phase91HashMatches:p92.sourceHashes?.phase91Sha256===hashes.phase91,failed:p92.summary?.failed??null});
 const p91ok=p91.status==='POST_RELEASE_STABILITY_CONFIRMED'&&p91.phase90ReportSha256===hashes.phase90&&p91.observationCount===3&&arr(p91.findings).length===0;
 add('phase91_stability_chain_intact',p91ok,{status:p91.status??null,phase90HashMatches:p91.phase90ReportSha256===hashes.phase90,observations:p91.observationCount??null});
 const p90ok=p90.status==='RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED'&&arr(p90.findings).length===0&&Object.values(obj(p90.checks)).length>0&&Object.values(obj(p90.checks)).every(x=>x?.pass===true)&&p90.summary?.failed===0&&p90.authority?.runtimeMutationAllowed===false&&text(release.releaseId)&&text(release.recoveryId)&&text(release.targetCommitSha)&&hash(release.targetRuntimeSha256)&&text(release.targetBuildId);
 add('phase90_release_identity_verified',p90ok,{status:p90.status??null,releaseId:release.releaseId??null,targetBuildId:release.targetBuildId??null});
 const identities=p92.release?.releaseId===release.releaseId&&p92.release?.recoveryId===release.recoveryId&&p92.release?.targetCommitSha===release.targetCommitSha&&p92.release?.targetRuntimeSha256===release.targetRuntimeSha256&&p92.release?.targetBuildId===release.targetBuildId;
 add('release_identity_consistent_across_chain',identities,{phase90ReleaseId:release.releaseId??null,phase92ReleaseId:p92.release?.releaseId??null,targetCommitMatches:p92.release?.targetCommitSha===release.targetCommitSha});
 const distinct=text(a.approver)&&a.approver!==release.operator&&a.approver!==p92.operationalClosureApprover;
 add('separate_final_signoff_authority',a.decision==='AUTHORIZE_FINAL_OPERATIONAL_SIGNOFF'&&a.authorized===true&&a.scope==='FINAL_OPERATIONAL_SIGNOFF'&&distinct&&a.phase90Sha256===hashes.phase90&&a.phase91Sha256===hashes.phase91&&a.phase92Sha256===hashes.phase92&&a.releaseId===release.releaseId&&a.recoveryId===release.recoveryId&&a.targetCommitSha===release.targetCommitSha&&a.targetRuntimeSha256===release.targetRuntimeSha256&&a.targetBuildId===release.targetBuildId&&hash(a.attestationSha256),{decision:a.decision??null,scope:a.scope??null,approver:a.approver??null,distinctFromReleaseOperator:a.approver!==release.operator,distinctFromOperationalApprover:a.approver!==p92.operationalClosureApprover});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('final_signoff_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 add('source_and_authorization_hashes_complete',hash(hashes.phase90)&&hash(hashes.phase91)&&hash(hashes.phase92)&&hash(hashes.authorization),{phase90:hash(hashes.phase90),phase91:hash(hashes.phase91),phase92:hash(hashes.phase92),authorization:hash(hashes.authorization)});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'FINAL_OPERATIONAL_CLOSURE_READY':'FINAL_OPERATIONAL_CLOSURE_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase90Sha256:hashes.phase90,phase91Sha256:hashes.phase91,phase92Sha256:hashes.phase92,authorizationSha256:hashes.authorization},release:{releaseId:release.releaseId??null,recoveryId:release.recoveryId??null,operator:release.operator??null,targetCommitSha:release.targetCommitSha??null,targetRuntimeSha256:release.targetRuntimeSha256??null,targetBuildId:release.targetBuildId??null},approvers:{operationalClosure:p92.operationalClosureApprover??null,finalSignoff:a.approver??null},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{authorizationVerified:true,organizationalSignoffExecutedByAuditor:false,archiveCreatedByAuditor:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),hashes={phase90:'a'.repeat(64),phase91:'b'.repeat(64),phase92:'c'.repeat(64),authorization:'d'.repeat(64)};
 const release={releaseId:'rel-1',recoveryId:'rec-1',operator:'release-operator',targetCommitSha:'commit-1',targetRuntimeSha256:'e'.repeat(64),targetBuildId:'build-1'};
 const phase90={status:'RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED',findings:[],checks:{all:{pass:true}},summary:{failed:0},authority:{runtimeMutationAllowed:false},release};
 const phase91={status:'POST_RELEASE_STABILITY_CONFIRMED',phase90ReportSha256:hashes.phase90,observationCount:3,findings:[]};
 const phase92={status:'OPERATIONAL_CLOSURE_REVIEW_READY',sourceHashes:{phase90Sha256:hashes.phase90,phase91Sha256:hashes.phase91},operationalClosureApprover:'ops-approver',findings:[],checks:{all:{pass:true}},summary:{failed:0},authority:{organizationalSignoffPerformed:false,runtimeMutationAllowed:false},release};
 const authorization={decision:'AUTHORIZE_FINAL_OPERATIONAL_SIGNOFF',authorized:true,scope:'FINAL_OPERATIONAL_SIGNOFF',approver:'final-approver',phase90Sha256:hashes.phase90,phase91Sha256:hashes.phase91,phase92Sha256:hashes.phase92,releaseId:'rel-1',recoveryId:'rec-1',targetCommitSha:'commit-1',targetRuntimeSha256:'e'.repeat(64),targetBuildId:'build-1',attestationSha256:'f'.repeat(64),authorizedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 const input={phase90,phase91,phase92,authorization,hashes,now},good=evaluate(input),badLink=evaluate({...input,phase92:{...phase92,sourceHashes:{...phase92.sourceHashes,phase91Sha256:'0'.repeat(64)}}}),sameOps=evaluate({...input,authorization:{...authorization,approver:'ops-approver'}}),sameRelease=evaluate({...input,authorization:{...authorization,approver:'release-operator'}}),expired=evaluate({...input,authorization:{...authorization,expiresAt:new Date(now-1000).toISOString()}});
 const pass=good.status==='FINAL_OPERATIONAL_CLOSURE_READY'&&[badLink,sameOps,sameRelease,expired].every(x=>x.status==='FINAL_OPERATIONAL_CLOSURE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,phase91LinkMismatch:badLink.status,sameOperationalApprover:sameOps.status,sameReleaseOperator:sameRelease.status,expiredAuthorization:expired.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase90||!args.phase91||!args.phase92||!args.authorization||!args.out){console.error('Usage: node scripts/phase93-final-operational-closure-receipt.mjs --phase90 artifacts/phase90/release-verification.json --phase91 artifacts/phase91/release-stability-report.json --phase92 artifacts/phase92/closure-report.json --authorization artifacts/phase93/final-signoff-authorization.json --out artifacts/phase93/final-closure-receipt.json');process.exitCode=2;return;}
 const paths={phase90:file(String(args.phase90)),phase91:file(String(args.phase91)),phase92:file(String(args.phase92)),authorization:file(String(args.authorization))};
 const [phase90,phase91,phase92,authorization]=await Promise.all([read(paths.phase90),read(paths.phase91),read(paths.phase92),read(paths.authorization)]);
 const hashes={phase90:sha(await fs.readFile(paths.phase90)),phase91:sha(await fs.readFile(paths.phase91)),phase92:sha(await fs.readFile(paths.phase92)),authorization:sha(await fs.readFile(paths.authorization))};
 const report=evaluate({phase90,phase91,phase92,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='FINAL_OPERATIONAL_CLOSURE_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'FINAL_OPERATIONAL_CLOSURE_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

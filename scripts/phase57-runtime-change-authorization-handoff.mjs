#!/usr/bin/env node
/** Phase57: explicit runtime-change execution authorization and evidence handoff. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const safePath=v=>text(v)&&!v.startsWith('/')&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..')&&!/[{}*?\[\]]/.test(v);
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
function validate({phase56,phase54,baseline,authorization,hashes}){
 const p56=obj(phase56),p54=obj(phase54),b=obj(baseline),a=obj(authorization),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase56_receipt_accepted',p56.status==='SCANNER_AND_PHASE55_VERIFICATION_ACCEPTED'&&obj(p56.authority).acceptanceReceiptOnly===true&&obj(p56.authority).runtimeMutationAllowed===false,{status:p56.status??null,authority:p56.authority??null});
 add('phase54_change_set_authorized',p54.status==='IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW'&&obj(p54.authority).boundedChangeSetReviewOnly===true&&obj(p54.authority).runtimeMutationAllowed===false,{status:p54.status??null,authority:p54.authority??null});
 add('receipt_and_gate_hash_binding',a.phase56ReceiptSha256===hashes.phase56&&a.phase54GateSha256===hashes.phase54,{authorization:{phase56ReceiptSha256:a.phase56ReceiptSha256??null,phase54GateSha256:a.phase54GateSha256??null},actual:hashes});
 add('baseline_identity_complete',text(b.commitSha)&&hash(b.runtimeSha256)&&text(b.buildId)&&text(b.capturedAt)&&text(b.capturedBy),{baseline:b});
 add('authorization_is_explicit',a.decision==='AUTHORIZE_ONE_BOUNDED_RUNTIME_CHANGE'&&a.authorized===true&&text(a.authorizer)&&text(a.authorizerRole)&&text(a.authorizedAt)&&text(a.rationale),{decision:a.decision??null,authorized:a.authorized===true,authorizer:a.authorizer??null,role:a.authorizerRole??null,authorizedAt:a.authorizedAt??null});
 add('authorization_binds_exact_baseline',a.baselineCommitSha===b.commitSha&&a.baselineRuntimeSha256===b.runtimeSha256&&a.baselineBuildId===b.buildId,{authorization:{commitSha:a.baselineCommitSha??null,runtimeSha256:a.baselineRuntimeSha256??null,buildId:a.baselineBuildId??null},baseline:{commitSha:b.commitSha??null,runtimeSha256:b.runtimeSha256??null,buildId:b.buildId??null}});
 const gateHashes=obj(p54.sourceHashes),gateChangeSet=obj(p54.authorizedChangeSet),allowed=arr(a.permittedFiles),gateFiles=arr(gateChangeSet.files);
 add('authorized_change_set_scope',text(a.ownerFunction)&&text(a.scope)&&allowed.length>0&&allowed.every(safePath)&&new Set(allowed).size===allowed.length&&JSON.stringify(allowed)===JSON.stringify(gateFiles)&&a.ownerFunction===gateChangeSet.ownerFunction&&a.scope===gateChangeSet.scope&&text(gateChangeSet.description)&&text(gateChangeSet.expectedBehavior)&&arr(gateChangeSet.tests).length>0,{ownerFunction:a.ownerFunction??null,scope:a.scope??null,permittedFiles:allowed,phase54AuthorizedChangeSet:gateChangeSet});
 const baselineFiles=obj(b.fileSha256),missingBaselineFiles=allowed.filter(f=>!hash(baselineFiles[f]));
 add('baseline_hashes_cover_authorized_files',allowed.length>0&&missingBaselineFiles.length===0,{missingOrInvalid:missingBaselineFiles});
 add('change_set_hash_binding',hash(a.changeSetSha256)&&a.changeSetSha256===gateHashes.changeSetSha256&&hash(a.proposalSha256)&&a.proposalSha256===gateHashes.proposalSha256,{authorization:{changeSetSha256:a.changeSetSha256??null,proposalSha256:a.proposalSha256??null},phase54:{changeSetSha256:gateHashes.changeSetSha256??null,proposalSha256:gateHashes.proposalSha256??null}});
 add('execution_handoff_contract',text(a.executionOwner)&&text(a.executionEnvironment)&&text(a.regressionMatrix)&&text(a.evidenceDestination)&&text(a.rollbackOwner)&&text(a.rollbackProcedure)&&text(a.stopConditions),{executionOwner:a.executionOwner??null,environment:a.executionEnvironment??null,regressionMatrix:a.regressionMatrix??null,evidenceDestination:a.evidenceDestination??null,rollbackOwner:a.rollbackOwner??null,rollbackProcedure:a.rollbackProcedure??null,stopConditions:a.stopConditions??null});
 const forbidden=['patch','patchText','diff','commandsToExecute','applyNow','commitNow','deployNow'];
 const present=forbidden.filter(k=>Object.prototype.hasOwnProperty.call(a,k)&&a[k]!==false&&a[k]!==null);
 add('no_patch_or_execution_payload',present.length===0&&a.applyChanges!==true&&a.commitChanges!==true&&a.deployChanges!==true&&a.runtimeMutationAllowed!==true,{forbiddenFields:present});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_READY':'RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_REJECTED',checks,findings,sourceHashes:hashes,baselineBinding:{commitSha:b.commitSha??null,runtimeSha256:b.runtimeSha256??null,buildId:b.buildId??null,capturedAt:b.capturedAt??null,fileSha256:obj(b.fileSha256)},authorizedChangeSet:{ownerFunction:gateChangeSet.ownerFunction??null,scope:gateChangeSet.scope??null,files:gateFiles,description:gateChangeSet.description??null,expectedBehavior:gateChangeSet.expectedBehavior??null},summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{handoffOnly:true,commandsExecuted:false,patchApplicationAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,deployAllowed:false,authorizationExpiresAfterBaselineChange:true},interpretation:pass?'The exact Phase54 bounded change-set has an explicit owner authorization and complete baseline/evidence handoff. A separate executor must still verify the baseline immediately before acting. This gate did not execute or modify anything.':'The handoff is incomplete, stale, unbound or over-scoped. Do not execute the runtime change.'};
}
function selfTest(){
 const hashes={phase56:'a'.repeat(64),phase54:'b'.repeat(64)};
 const phase56={status:'SCANNER_AND_PHASE55_VERIFICATION_ACCEPTED',authority:{acceptanceReceiptOnly:true,runtimeMutationAllowed:false}};
 const phase54={status:'IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW',authority:{boundedChangeSetReviewOnly:true,runtimeMutationAllowed:false},sourceHashes:{changeSetSha256:'c'.repeat(64),proposalSha256:'d'.repeat(64)},authorizedChangeSet:{ownerFunction:'populationOwner()',scope:'Only populationOwner()',files:['index.html'],description:'Isolated owner correction',expectedBehavior:'Maintain deterministic population owner selection.',tests:[{id:'year-horizon'}]}};
 const baseline={commitSha:'baseline-commit',runtimeSha256:'e'.repeat(64),buildId:'build-1166',fileSha256:{'index.html':'f'.repeat(64)},capturedAt:'2027-01-01T00:00:00Z',capturedBy:'independent-baseline-runner'};
 const authorization={phase56ReceiptSha256:hashes.phase56,phase54GateSha256:hashes.phase54,decision:'AUTHORIZE_ONE_BOUNDED_RUNTIME_CHANGE',authorized:true,authorizer:'Project owner',authorizerRole:'Owner',authorizedAt:'2027-01-01T00:05:00Z',rationale:'Approve this exact bounded change after the evidence gate.',baselineCommitSha:baseline.commitSha,baselineRuntimeSha256:baseline.runtimeSha256,baselineBuildId:baseline.buildId,ownerFunction:'populationOwner()',scope:'Only populationOwner()',permittedFiles:['index.html'],changeSet:{files:['index.html'],ownerFunction:'populationOwner()',scope:'Only populationOwner()'},changeSetSha256:'c'.repeat(64),proposalSha256:'d'.repeat(64),executionOwner:'Muse runtime executor',executionEnvironment:'clean local checkout',regressionMatrix:'Phase54 before/after test matrix',evidenceDestination:'artifacts/phase57-execution/',rollbackOwner:'Muse technical director',rollbackProcedure:'Revert the single authorized commit and rerun baseline suite.',stopConditions:'Any hash mismatch, invariant regression or out-of-scope file'};
 const good=validate({phase56,phase54,baseline,authorization,hashes});
 const stale=validate({phase56,phase54,baseline,authorization:{...authorization,baselineRuntimeSha256:'f'.repeat(64)},hashes});
 const widened=validate({phase56,phase54,baseline,authorization:{...authorization,permittedFiles:['index.html','scripts/other.mjs']},hashes});
 const unaccepted=validate({phase56:{...phase56,status:'SCANNER_AND_PHASE55_VERIFICATION_REJECTED'},phase54,baseline,authorization,hashes});
 const payload=validate({phase56,phase54,baseline,authorization:{...authorization,applyNow:true},hashes});
 const pass=good.status==='RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_READY'&&[stale,widened,unaccepted,payload].every(x=>x.status==='RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,staleBaseline:stale.status,scopeExpansion:widened.status,unacceptedReceipt:unaccepted.status,executionPayload:payload.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const keys=['phase56-receipt','phase54-gate','baseline','authorization'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase57-runtime-change-authorization-handoff.mjs --phase56-receipt <receipt.json> --phase54-gate <gate.json> --baseline <baseline.json> --authorization <authorization.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const hashes={phase56:await sha(files['phase56-receipt']),phase54:await sha(files['phase54-gate'])};
 const [phase56,phase54,baseline,authorization]=await Promise.all(keys.map(k=>read(files[k])));
 const report=validate({phase56,phase54,baseline,authorization,hashes});
 const out=String(args.out||'artifacts/phase57-runtime-change-authorization-handoff.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_READY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_REJECTED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

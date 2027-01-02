#!/usr/bin/env node
/** Phase55: verify execution evidence for an authorized bounded change-set. Read-only; never applies changes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==='string'&&v.trim().length>0;
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const fileSha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const hashText=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const safePath=v=>str(v)&&!v.startsWith('/')&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..')&&!/[{}*?\[\]]/.test(v);
function validate({gate,changeSet,baseline,after,evidence,rollback,hashes}){
 const checks={},findings=[];
 const add=(k,pass,detail)=>{checks[k]={pass,detail};if(!pass)findings.push({check:k,detail});};
 const auth=obj(gate.authority);
 add('phase54_authorized',gate.status==='IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW'&&auth.boundedChangeSetReviewOnly===true&&auth.runtimeMutationAllowed===false,{status:gate.status??null,authority:auth});
 add('phase54_input_hashes',obj(gate.sourceHashes).phase53ReportSha256===hashes.phase53&&obj(gate.sourceHashes).phase52ReportSha256===hashes.phase52&&obj(gate.sourceHashes).proposalSha256===hashes.proposal&&obj(gate.sourceHashes).changeSetSha256===hashes.changeSet&&obj(gate.sourceHashes).authorizationSha256===hashes.authorization,{recorded:gate.sourceHashes??null,actual:hashes});
 const b=obj(baseline),a=obj(after),e=obj(evidence),r=obj(rollback);
 add('baseline_identity',str(b.commitSha)&&hashText(b.runtimeSha256)&&str(b.buildId),{commitSha:b.commitSha??null,runtimeSha256:b.runtimeSha256??null,buildId:b.buildId??null});
 add('after_identity',str(a.commitSha)&&hashText(a.runtimeSha256)&&str(a.buildId),{commitSha:a.commitSha??null,runtimeSha256:a.runtimeSha256??null,buildId:a.buildId??null});
 add('runtime_changed_as_declared',b.runtimeSha256!==a.runtimeSha256&&b.commitSha!==a.commitSha,{baseline:{commitSha:b.commitSha??null,runtimeSha256:b.runtimeSha256??null},after:{commitSha:a.commitSha??null,runtimeSha256:a.runtimeSha256??null}});
 const authorizedChangeSet=obj(changeSet),allowed=arr(authorizedChangeSet.files),changed=arr(a.changedFiles);
 add('post_change_inventory_within_scope',changed.length>0&&changed.every(safePath)&&changed.every(x=>allowed.includes(x))&&new Set(changed).size===changed.length,{authorizedFiles:allowed,reportedChangedFiles:changed});
 const fileHashes=obj(a.fileSha256);
 add('post_change_file_hashes',changed.length>0&&changed.every(x=>hashText(fileHashes[x])),{missingOrInvalid:changed.filter(x=>!hashText(fileHashes[x]))});
 add('baseline_runtime_hash_matches_gate',hashText(b.runtimeSha256)&&b.runtimeSha256===obj(e).baselineRuntimeSha256,{baseline:b.runtimeSha256??null,evidenceBaseline:obj(e).baselineRuntimeSha256??null});
 const tests=arr(authorizedChangeSet.tests),runs=arr(e.testRuns);
 const ids=tests.map(t=>obj(t).id),runIds=runs.map(t=>obj(t).id);
 add('before_after_tests_all_pass',tests.length>0&&tests.every(t=>{const x=runs.find(y=>obj(y).id===obj(t).id);return x&&x.beforeExitCode===0&&x.afterExitCode===0&&str(x.beforeEvidenceSha256)&&str(x.afterEvidenceSha256)&&x.baselineSha256===obj(t).baselineSha256;}),{required:ids,received:runIds,failed:tests.filter(t=>{const x=runs.find(y=>obj(y).id===obj(t).id);return !x||x.beforeExitCode!==0||x.afterExitCode!==0||!str(x.beforeEvidenceSha256)||!str(x.afterEvidenceSha256)||x.baselineSha256!==obj(t).baselineSha256;}).map(t=>obj(t).id)});
 add('deterministic_replay',obj(e.deterministicReplay).passed===true&&hashText(obj(e.deterministicReplay).runAStateSha256)&&obj(e.deterministicReplay).runAStateSha256===obj(e.deterministicReplay).runBStateSha256,{deterministicReplay:e.deterministicReplay??null});
 const invariants=obj(e.runtimeInvariants),required=['rngConsumptionUnchanged','schedulerCadenceUnchanged','serviceOrderingPreserved','saveLoadRoundTripExact'];
 add('runtime_safety_invariants',required.every(k=>invariants[k]===true),{required,values:Object.fromEntries(required.map(k=>[k,invariants[k]??null]))});
 add('independent_verification',str(obj(e.independentReview).reviewer)&&str(obj(e.independentReview).method)&&obj(e.independentReview).independent===true&&obj(e.independentReview).accepted===true,{independentReview:e.independentReview??null});
 add('rollback_readiness',str(r.rollbackCommitSha)&&str(r.rollbackProcedure)&&obj(r.verification).ready===true&&str(obj(r.verification).command),{rollbackCommitSha:r.rollbackCommitSha??null,procedurePresent:str(r.rollbackProcedure),verification:r.verification??null});
 add('no_undeclared_runtime_files',changed.length===allowed.length&&allowed.every(x=>changed.includes(x)),{authorizedFiles:allowed,reportedChangedFiles:changed});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'EXECUTION_EVIDENCE_VERIFIED':'EXECUTION_EVIDENCE_REJECTED',checks,findings,sourceHashes:hashes,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{evidenceVerificationOnly:true,patchApplicationAllowed:false,commitAllowed:false,deployAllowed:false,furtherRuntimeMutationAllowed:false},interpretation:pass?'The supplied before/after evidence is complete, hash-bound and within the authorized file scope. This verifier did not execute or modify the game.':'Execution evidence is missing, inconsistent, outside scope or fails a required invariant. Do not accept the runtime change.'};
}
function selfTest(){
 const hashes={phase53:'p53',phase52:'p52',proposal:'prop',changeSet:'cs',authorization:'auth'};
 const changeSet={files:['index.html'],tests:[{id:'horizon',baselineSha256:'base'}]};
 const gate={status:'IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW',authority:{boundedChangeSetReviewOnly:true,runtimeMutationAllowed:false},sourceHashes:{phase53ReportSha256:'p53',phase52ReportSha256:'p52',proposalSha256:'prop',changeSetSha256:'cs',authorizationSha256:'auth'}};
 const baseline={commitSha:'old',runtimeSha256:'a'.repeat(64),buildId:'100'};
 const after={commitSha:'new',runtimeSha256:'b'.repeat(64),buildId:'101',changedFiles:['index.html'],fileSha256:{'index.html':'d'.repeat(64)}};
 const evidence={baselineRuntimeSha256:baseline.runtimeSha256,testRuns:[{id:'horizon',beforeExitCode:0,afterExitCode:0,beforeEvidenceSha256:'before',afterEvidenceSha256:'after',baselineSha256:'base'}],deterministicReplay:{passed:true,runAStateSha256:'c'.repeat(64),runBStateSha256:'c'.repeat(64)},runtimeInvariants:{rngConsumptionUnchanged:true,schedulerCadenceUnchanged:true,serviceOrderingPreserved:true,saveLoadRoundTripExact:true},independentReview:{reviewer:'Independent verifier',method:'Clean checkout replay',independent:true,accepted:true}};
 const rollback={rollbackCommitSha:'old',rollbackProcedure:'Revert candidate commit',verification:{ready:true,command:'run matched horizon suite'}};
 const good=validate({gate,changeSet,baseline,after,evidence,rollback,hashes});
 const widened=validate({gate,changeSet,baseline,after:{...after,changedFiles:['index.html','scripts/rogue.mjs']},evidence,rollback,hashes});
 const divergence=validate({gate,changeSet,baseline,after,evidence:{...evidence,deterministicReplay:{passed:true,runAStateSha256:'c'.repeat(64),runBStateSha256:'d'.repeat(64)}},rollback,hashes});
 const missing=validate({gate:{...gate,status:'IMPLEMENTATION_CHANGESET_REJECTED'},changeSet,baseline,after,evidence,rollback,hashes});
 const pass=good.status==='EXECUTION_EVIDENCE_VERIFIED'&&[widened,divergence,missing].every(x=>x.status==='EXECUTION_EVIDENCE_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,scopeExpansion:widened.status,replayDivergence:divergence.status,unauthorized:missing.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const keys=['phase54-report','phase53-report','phase52-report','proposal','change-set','authorization','baseline','after','evidence','rollback'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase55-execution-evidence-verifier.mjs --phase54-report <gate.json> --phase53-report <review.json> --phase52-report <contract.json> --proposal <proposal.json> --change-set <change-set.json> --authorization <authorization.json> --baseline <baseline.json> --after <after.json> --evidence <evidence.json> --rollback <rollback.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const hashes={phase53:await fileSha(files['phase53-report']),phase52:await fileSha(files['phase52-report']),proposal:await fileSha(files.proposal),changeSet:await fileSha(files['change-set']),authorization:await fileSha(files.authorization)};
 const [gate,phase53,phase52,proposal,changeSet,authorization,baseline,after,evidence,rollback]=await Promise.all(keys.map(k=>read(files[k])));
 const report=validate({gate,changeSet,baseline,after,evidence,rollback,hashes});
 const out=String(args.out||'artifacts/phase55-execution-evidence-verifier.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='EXECUTION_EVIDENCE_VERIFIED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'EXECUTION_EVIDENCE_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

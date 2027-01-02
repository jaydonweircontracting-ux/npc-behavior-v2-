#!/usr/bin/env node
/** Phase58: pre-execution baseline revalidation and change-set drift guard. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const safePath=v=>text(v)&&!v.startsWith('/')&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..')&&!/[{}*?\[\]]/.test(v);
function validate({handoff,current,hashes}){
 const h=obj(handoff),b=obj(h.baselineBinding),scope=obj(h.authorizedChangeSet),c=obj(current),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase57_handoff_accepted',h.status==='RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_READY'&&obj(h.authority).handoffOnly===true&&obj(h.authority).runtimeMutationAllowed===false,{status:h.status??null,authority:h.authority??null});
 add('handoff_source_hashes_valid',hash(obj(h.sourceHashes).phase56)&&hash(obj(h.sourceHashes).phase54)&&hash(hashes.handoff),{sourceHashes:h.sourceHashes??null,handoffFileSha256:hashes.handoff});
 add('baseline_binding_complete',text(b.commitSha)&&hash(b.runtimeSha256)&&text(b.buildId)&&text(b.capturedAt),{baseline:b});
 add('current_snapshot_complete',text(c.commitSha)&&hash(c.runtimeSha256)&&text(c.buildId)&&text(c.checkedAt)&&text(c.checkedBy),{current:{commitSha:c.commitSha??null,runtimeSha256:c.runtimeSha256??null,buildId:c.buildId??null,checkedAt:c.checkedAt??null,checkedBy:c.checkedBy??null}});
 add('commit_has_not_moved',c.commitSha===b.commitSha,{baseline:b.commitSha??null,current:c.commitSha??null});
 add('runtime_hash_unchanged',c.runtimeSha256===b.runtimeSha256,{baseline:b.runtimeSha256??null,current:c.runtimeSha256??null});
 add('build_identity_unchanged',c.buildId===b.buildId,{baseline:b.buildId??null,current:c.buildId??null});
 const allowed=arr(scope.files),changed=arr(c.changedFiles),unique=new Set(allowed);
 add('authorized_file_inventory_stable',allowed.length>0&&allowed.every(safePath)&&unique.size===allowed.length&&Array.isArray(c.changedFiles)&&changed.length===0,{authorizedFiles:allowed,currentChangedFiles:changed});
 const baselineFiles=obj(b.fileSha256),currentFiles=obj(c.fileSha256);
 const missing=allowed.filter(f=>!hash(baselineFiles[f])||!hash(currentFiles[f]));
 const mismatched=allowed.filter(f=>hash(baselineFiles[f])&&hash(currentFiles[f])&&baselineFiles[f]!==currentFiles[f]);
 add('authorized_file_hashes_unchanged',allowed.length>0&&missing.length===0&&mismatched.length===0,{missingOrInvalid:missing,mismatched});
 add('scope_contract_intact',text(scope.ownerFunction)&&text(scope.scope)&&text(scope.description)&&text(scope.expectedBehavior)&&allowed.length>0,{authorizedChangeSet:scope});
 add('no_pending_execution_payload',!Object.keys(c).some(k=>['patch','patchText','diff','applyNow','commitNow','deployNow','commandsToExecute'].includes(k)),{forbiddenKeys:Object.keys(c).filter(k=>['patch','patchText','diff','applyNow','commitNow','deployNow','commandsToExecute'].includes(k))});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'PRE_EXECUTION_BASELINE_REVALIDATED_NO_DRIFT':'PRE_EXECUTION_BASELINE_REJECTED_DRIFT_OR_STALE',checks,findings,sourceHashes:{phase57HandoffSha256:hashes.handoff},baselineBinding:{commitSha:b.commitSha??null,runtimeSha256:b.runtimeSha256??null,buildId:b.buildId??null},currentSnapshot:{commitSha:c.commitSha??null,runtimeSha256:c.runtimeSha256??null,buildId:c.buildId??null,checkedAt:c.checkedAt??null},authorizedChangeSet:scope,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{revalidationReceiptOnly:true,executionAllowed:false,patchApplicationAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,deployAllowed:false,receiptExpiresOnAnySubsequentChange:true},interpretation:pass?'The exact Phase57 handoff baseline and authorized file hashes match the current snapshot. This is a point-in-time revalidation only; the executor must recheck immediately before any separately authorized action.':'The baseline, build, commit, file inventory or source evidence has drifted or is incomplete. Stop; refresh evidence and obtain a new handoff.'};
}
function selfTest(){
 const handoff={status:'RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_READY',authority:{handoffOnly:true,runtimeMutationAllowed:false},sourceHashes:{phase56:'a'.repeat(64),phase54:'b'.repeat(64)},baselineBinding:{commitSha:'commit-1',runtimeSha256:'c'.repeat(64),buildId:'build-1166',capturedAt:'2027-01-01T00:00:00Z',fileSha256:{'index.html':'d'.repeat(64)}},authorizedChangeSet:{ownerFunction:'populationOwner()',scope:'Only populationOwner()',files:['index.html'],description:'Bounded owner change',expectedBehavior:'Preserve deterministic selection.'}};
 const current={commitSha:'commit-1',runtimeSha256:'c'.repeat(64),buildId:'build-1166',checkedAt:'2027-01-01T00:10:00Z',checkedBy:'independent runner',changedFiles:[],fileSha256:{'index.html':'d'.repeat(64)}};
 const hashes={handoff:'e'.repeat(64)};
 const good=validate({handoff,current,hashes});
 const commit=validate({handoff,current:{...current,commitSha:'commit-2'},hashes});
 const runtime=validate({handoff,current:{...current,runtimeSha256:'f'.repeat(64)},hashes});
 const build=validate({handoff,current:{...current,buildId:'build-1167'},hashes});
 const file=validate({handoff,current:{...current,fileSha256:{'index.html':'f'.repeat(64)}},hashes});
 const inventory=validate({handoff,current:{...current,changedFiles:['scripts/rogue.mjs']},hashes});
 const upstream=validate({handoff:{...handoff,status:'RUNTIME_CHANGE_AUTHORIZATION_HANDOFF_REJECTED'},current,hashes});
 const pass=good.status==='PRE_EXECUTION_BASELINE_REVALIDATED_NO_DRIFT'&&[commit,runtime,build,file,inventory,upstream].every(x=>x.status==='PRE_EXECUTION_BASELINE_REJECTED_DRIFT_OR_STALE');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',clean:good.status,commitDrift:commit.status,runtimeDrift:runtime.status,buildDrift:build.status,fileDrift:file.status,inventoryDrift:inventory.status,unacceptedHandoff:upstream.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const keys=['handoff','current-snapshot'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase58-pre-execution-drift-guard.mjs --handoff <phase57.json> --current-snapshot <current.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const [handoff,current]=await Promise.all(keys.map(k=>read(files[k])));
 const hashes={handoff:await sha(files.handoff)};
 const report=validate({handoff,current,hashes});
 const out=String(args.out||'artifacts/phase58-pre-execution-drift-guard.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='PRE_EXECUTION_BASELINE_REVALIDATED_NO_DRIFT'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'PRE_EXECUTION_BASELINE_REJECTED_DRIFT_OR_STALE',error:String(error?.stack||error)},null,2));process.exitCode=2;});

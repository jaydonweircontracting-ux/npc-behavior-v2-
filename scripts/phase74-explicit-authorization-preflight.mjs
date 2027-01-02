#!/usr/bin/env node
/** Phase74: verify explicit human authorization and a fresh no-drift preflight for the exact Phase73 manifest. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
async function audit({phase73,authorization,current,repoRoot,hashes}){
 const p73=obj(phase73),a=obj(authorization),c=obj(current),base=obj(p73.baseline),change=obj(p73.changeSet),checks={},findings=[],actualFiles={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase73_manifest_accepted',p73.status==='BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION'&&change!==null&&Object.keys(change).length>0&&Object.values(obj(p73.checks)).every(x=>obj(x).pass===true),{status:p73.status??null,changeSetPresent:Object.keys(change).length>0});
 add('authorization_binds_exact_phase73_manifest',a.phase73ManifestSha256===hashes.phase73,{authorized:a.phase73ManifestSha256??null,actual:hashes.phase73});
 add('explicit_human_authorization',a.decision==='AUTHORIZE_BOUNDED_REPAIR_EXECUTION'&&a.authorized===true&&text(a.authorizer)&&text(a.authorizerRole)&&text(a.authorizedAt)&&text(a.rationale),{decision:a.decision??null,authorized:a.authorized===true,authorizer:a.authorizer??null,role:a.authorizerRole??null,authorizedAt:a.authorizedAt??null});
 add('authorization_scope_exact',a.scope===change.scope&&a.ownerFunction===change.ownerFunction&&JSON.stringify(arr(a.permittedFiles))===JSON.stringify(arr(change.permittedFiles))&&arr(change.permittedFiles).length>0,{authorization:{scope:a.scope??null,ownerFunction:a.ownerFunction??null,permittedFiles:arr(a.permittedFiles)},manifest:{scope:change.scope??null,ownerFunction:change.ownerFunction??null,permittedFiles:arr(change.permittedFiles)}});
 add('authorization_baseline_exact',a.baselineCommitSha===base.commitSha&&a.baselineRuntimeSha256===base.runtimeSha256&&a.baselineBuildId===base.buildId,{authorization:{commitSha:a.baselineCommitSha??null,runtimeSha256:a.baselineRuntimeSha256??null,buildId:a.baselineBuildId??null},manifest:{commitSha:base.commitSha??null,runtimeSha256:base.runtimeSha256??null,buildId:base.buildId??null}});
 add('execution_ownership_and_controls',text(a.executionOwner)&&text(a.executionEnvironment)&&text(a.evidenceDestination)&&text(a.rollbackOwner)&&text(a.rollbackProcedure)&&text(a.stopConditions),{executionOwner:a.executionOwner??null,environment:a.executionEnvironment??null,evidenceDestination:a.evidenceDestination??null,rollbackOwner:a.rollbackOwner??null,rollbackProcedure:a.rollbackProcedure??null,stopConditions:a.stopConditions??null});
 add('current_snapshot_complete',text(c.commitSha)&&text(c.runtimeSha256)&&text(c.buildId)&&text(c.checkedAt)&&text(c.checkedBy)&&Array.isArray(c.changedFiles),{commitSha:c.commitSha??null,runtimeSha256:c.runtimeSha256??null,buildId:c.buildId??null,checkedAt:c.checkedAt??null,checkedBy:c.checkedBy??null});
 add('current_identity_matches_baseline',c.commitSha===base.commitSha&&c.runtimeSha256===base.runtimeSha256&&c.buildId===base.buildId&&c.changedFiles.length===0,{baseline:{commitSha:base.commitSha??null,runtimeSha256:base.runtimeSha256??null,buildId:base.buildId??null},current:{commitSha:c.commitSha??null,runtimeSha256:c.runtimeSha256??null,buildId:c.buildId??null,changedFiles:c.changedFiles??null}});
 const files=arr(change.permittedFiles),baseFiles=obj(base.fileSha256),currentFiles=obj(c.fileSha256);
 const missing=files.filter(f=>typeof baseFiles[f]!=='string'||typeof currentFiles[f]!=='string');
 const mismatched=files.filter(f=>baseFiles[f]!==currentFiles[f]);
 add('authorized_file_hashes_match_snapshot',files.length>0&&missing.length===0&&mismatched.length===0&&Object.keys(baseFiles).length===files.length,{missing,mismatched,authorizedFiles:files});
 let root;
 try{root=await fs.realpath(repoRoot);}catch(e){findings.push({check:'repository_root',detail:String(e?.message||e)});}
 if(root){
  for(const rel of files){
   try{const real=await fs.realpath(path.resolve(root,rel));if(!inside(real,root))throw new Error('file resolves outside repository root');const bytes=await fs.readFile(real);actualFiles[rel]={sha256:sha(bytes),bytes:bytes.length};}
   catch(e){findings.push({check:'file_'+rel,detail:String(e?.message||e)});}
  }
  add('working_tree_matches_authorized_baseline',files.length>0&&files.every(f=>actualFiles[f]?.sha256===baseFiles[f]),{actualFiles});
 }else add('working_tree_matches_authorized_baseline',false,{error:'repository root unavailable'});
 const unsafe=['patch','patchText','diff','commandsToExecute','applyNow','commitNow','deployNow'].filter(k=>Object.prototype.hasOwnProperty.call(a,k)&&a[k]!==false&&a[k]!==null);
 add('authorization_has_no_embedded_execution_payload',unsafe.length===0&&a.applyChanges!==true&&a.commitChanges!==true&&a.deployChanges!==true,{forbiddenFields:unsafe});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED':'BOUNDED_EXECUTION_PREFLIGHT_REJECTED',sourceHashes:{phase73ManifestSha256:hashes.phase73,authorizationSha256:hashes.authorization,currentSnapshotSha256:hashes.current},authorization:{authorizer:a.authorizer??null,authorizerRole:a.authorizerRole??null,authorizedAt:a.authorizedAt??null,rationale:a.rationale??null,executionOwner:a.executionOwner??null,executionEnvironment:a.executionEnvironment??null,scope:change.scope??null,ownerFunction:change.ownerFunction??null,permittedFiles:files},baseline:{commitSha:base.commitSha??null,runtimeSha256:base.runtimeSha256??null,buildId:base.buildId??null,fileSha256:baseFiles},current:{commitSha:c.commitSha??null,runtimeSha256:c.runtimeSha256??null,buildId:c.buildId??null,checkedAt:c.checkedAt??null,checkedBy:c.checkedBy??null,actualFileHashes:actualFiles},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{explicitAuthorizationVerified:pass,preflightReceiptOnly:true,executionPerformed:false,patchApplicationAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false,permitExpiresOnAnySubsequentChange:true},interpretation:pass?'Human approval is bound to the exact Phase73 manifest and the current checkout still matches the approved baseline. This is a final preflight receipt only; a separate executor must consume it immediately before a separately scoped action.':'Authorization is absent, stale, over-scoped, or the checkout has drifted. Stop and rebuild the proposal and approval against a fresh baseline.'};
}
async function selfTest(){
 const phase73={status:'BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION',baseline:{commitSha:'commit-1',runtimeSha256:'a'.repeat(64),buildId:'build-1',fileSha256:{'index.html':'b'.repeat(64)}},changeSet:{scope:'one owner function only',ownerFunction:'populationOwner()',permittedFiles:['index.html']},checks:{a:{pass:true}}};
 const authorization={phase73ManifestSha256:'c'.repeat(64),decision:'AUTHORIZE_BOUNDED_REPAIR_EXECUTION',authorized:true,authorizer:'Project owner',authorizerRole:'Owner',authorizedAt:'2027-01-01T00:00:00Z',rationale:'Approve this exact manifest only.',scope:phase73.changeSet.scope,ownerFunction:phase73.changeSet.ownerFunction,permittedFiles:['index.html'],baselineCommitSha:'commit-1',baselineRuntimeSha256:'a'.repeat(64),baselineBuildId:'build-1',executionOwner:'Named executor',executionEnvironment:'Clean checkout',evidenceDestination:'artifacts/phase74/',rollbackOwner:'Named rollback owner',rollbackProcedure:'Restore exact baseline and rerun tests.',stopConditions:'Any hash or invariant mismatch'};
 const current={commitSha:'commit-1',runtimeSha256:'a'.repeat(64),buildId:'build-1',checkedAt:'2027-01-01T00:01:00Z',checkedBy:'Independent verifier',changedFiles:[],fileSha256:{'index.html':'b'.repeat(64)}};
 const hashes={phase73:'c'.repeat(64),authorization:'d'.repeat(64),current:'e'.repeat(64)};
 const root=await fs.mkdtemp(path.join((await import('node:os')).default.tmpdir(),'phase74-'));
 try{
  await fs.writeFile(path.join(root,'index.html'),'baseline');
  const actual=sha(Buffer.from('baseline'));phase73.baseline.fileSha256['index.html']=actual;current.fileSha256['index.html']=actual;
  const good=await audit({phase73,authorization,current,repoRoot:root,hashes});
  const noApproval=await audit({phase73,authorization:{...authorization,authorized:false},current,repoRoot:root,hashes});
  const stale=await audit({phase73,authorization:{...authorization,phase73ManifestSha256:'f'.repeat(64)},current,repoRoot:root,hashes});
  const drift=await audit({phase73,authorization,current:{...current,commitSha:'commit-2'},repoRoot:root,hashes});
  const widened=await audit({phase73,authorization:{...authorization,permittedFiles:['index.html','scripts/rogue.mjs']},current,repoRoot:root,hashes});
  const pass=good.status==='BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED'&&[noApproval,stale,drift,widened].every(x=>x.status==='BOUNDED_EXECUTION_PREFLIGHT_REJECTED');
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingApproval:noApproval.status,staleManifest:stale.status,baselineDrift:drift.status,scopeExpansion:widened.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(root,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase73-manifest','authorization','current-snapshot','repo-root','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase74-explicit-authorization-preflight.mjs --phase73-manifest <phase73.json> --authorization <human-approval.json> --current-snapshot <snapshot.json> --repo-root <checkout> --out <phase74.json>');process.exitCode=2;return;}
 const files={phase73:String(args['phase73-manifest']),authorization:String(args.authorization),current:String(args['current-snapshot'])};
 const [phase73,authorization,current]=await Promise.all([read(files.phase73),read(files.authorization),read(files.current)]);
 const hashes={phase73:sha(await fs.readFile(files.phase73)),authorization:sha(await fs.readFile(files.authorization)),current:sha(await fs.readFile(files.current))};
 const report=await audit({phase73,authorization,current,repoRoot:String(args['repo-root']),hashes});
 const out=String(args.out);await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'BOUNDED_EXECUTION_PREFLIGHT_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

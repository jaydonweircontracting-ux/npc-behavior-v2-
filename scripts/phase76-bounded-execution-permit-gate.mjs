#!/usr/bin/env node
/** Phase76: issue a time-bounded, exact-patch execution permit only after explicit approval and fresh pre-write identity checks. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url)),REPO_ROOT=path.resolve(SCRIPT_DIR,'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const repoPath=v=>path.isAbsolute(v)?v:path.resolve(REPO_ROOT,v);
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
async function audit({phase73,phase74,phase75,authorization,snapshot,repoRoot,hashes,now=Date.now()}){
 const p73=obj(phase73),p74=obj(phase74),p75=obj(phase75),a=obj(authorization),s=obj(snapshot),change=obj(p73.changeSet),checks={},findings=[],actualFiles={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase75_exact_patch_review_bound',p75.status==='EXACT_PATCH_REVIEW_BOUND'&&obj(p75.authority).exactPatchIdentityVerified===true,{status:p75.status??null});
 add('phase74_preflight_still_accepted',p74.status==='BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED'&&obj(p74.authority).explicitAuthorizationVerified===true,{status:p74.status??null});
 add('phase74_and_phase75_bind_exact_upstream_inputs',p74.sourceHashes?.phase73ManifestSha256===hashes.phase73&&p75.sourceHashes?.phase73ManifestSha256===hashes.phase73&&p75.sourceHashes?.phase74ReceiptSha256===hashes.phase74,{phase74Phase73:p74.sourceHashes?.phase73ManifestSha256??null,phase75Phase73:p75.sourceHashes?.phase73ManifestSha256??null,phase75Phase74:p75.sourceHashes?.phase74ReceiptSha256??null,actual:{phase73:hashes.phase73,phase74:hashes.phase74}});
 add('permit_binds_exact_phase73_74_75',a.phase73ManifestSha256===hashes.phase73&&a.phase74ReceiptSha256===hashes.phase74&&a.phase75ReceiptSha256===hashes.phase75,{authorization:{phase73:a.phase73ManifestSha256??null,phase74:a.phase74ReceiptSha256??null,phase75:a.phase75ReceiptSha256??null},actual:hashes});
 add('explicit_execution_authorization',a.decision==='AUTHORIZE_EXACT_PATCH_EXECUTION'&&a.authorized===true&&text(a.authorizer)&&text(a.authorizerRole)&&text(a.authorizedAt)&&text(a.rationale),{decision:a.decision??null,authorized:a.authorized===true,authorizer:a.authorizer??null,authorizedAt:a.authorizedAt??null});
 add('exact_patch_identity_and_scope',a.patchSha256===p75.patch?.sha256&&JSON.stringify(arr(a.changedFiles))===JSON.stringify(arr(p75.patch?.changedFiles))&&JSON.stringify(arr(a.changedFiles))===JSON.stringify(arr(change.permittedFiles).filter(f=>arr(a.changedFiles).includes(f))),{authorizedPatch:a.patchSha256??null,reviewedPatch:p75.patch?.sha256??null,authorizedFiles:arr(a.changedFiles),reviewedFiles:arr(p75.patch?.changedFiles)});
 add('execution_owner_environment_and_stop_conditions',text(a.executionOwner)&&text(a.executionEnvironment)&&text(a.stopConditions)&&text(a.rollbackOwner)&&text(a.rollbackProcedure),{executionOwner:a.executionOwner??null,environment:a.executionEnvironment??null,stopConditions:a.stopConditions??null,rollbackOwner:a.rollbackOwner??null});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt),maxAge=Number(a.maxAgeSeconds);
 add('authorization_window_valid',Number.isFinite(issued)&&Number.isFinite(expires)&&Number.isFinite(maxAge)&&maxAge>0&&maxAge<=900&&issued<=now&&expires>now&&expires>issued&&expires-issued<=maxAge*1000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null,maxAgeSeconds:a.maxAgeSeconds??null,now:new Date(now).toISOString()});
 add('fresh_snapshot_complete',text(s.commitSha)&&text(s.runtimeSha256)&&text(s.buildId)&&text(s.checkedAt)&&text(s.checkedBy)&&Array.isArray(s.changedFiles)&&s.changedFiles.length===0,{commitSha:s.commitSha??null,runtimeSha256:s.runtimeSha256??null,buildId:s.buildId??null,checkedAt:s.checkedAt??null,checkedBy:s.checkedBy??null,changedFiles:s.changedFiles??null});
 const base=obj(p73.baseline),files=arr(a.changedFiles),baseFiles=obj(base.fileSha256),snapFiles=obj(s.fileSha256);
 add('snapshot_matches_authorized_baseline',s.commitSha===base.commitSha&&s.runtimeSha256===base.runtimeSha256&&s.buildId===base.buildId&&files.length>0&&files.every(f=>baseFiles[f]===snapFiles[f]),{baseline:{commitSha:base.commitSha??null,runtimeSha256:base.runtimeSha256??null,buildId:base.buildId??null},snapshot:{commitSha:s.commitSha??null,runtimeSha256:s.runtimeSha256??null,buildId:s.buildId??null},files});
 let root;
 try{root=await fs.realpath(repoRoot);}catch(e){findings.push({check:'repository_root',detail:String(e?.message||e)});}
 if(root&&files.length){
  for(const rel of files){
   try{const real=await fs.realpath(path.resolve(root,rel));if(!inside(real,root))throw new Error('target escapes repository root');const bytes=await fs.readFile(real);actualFiles[rel]={sha256:sha(bytes),bytes:bytes.length};}
   catch(e){findings.push({check:'target_'+rel,detail:String(e?.message||e)});}
  }
  add('immediate_disk_hashes_match_baseline',files.every(f=>text(baseFiles[f])&&actualFiles[f]?.sha256===baseFiles[f]),actualFiles);
 }else add('immediate_disk_hashes_match_baseline',false,{error:'Repository root and exact changed files required'});
 const unsafe=['patch','patchText','diff','commandsToExecute','applyNow','commitNow','mergeNow','deployNow'].filter(k=>Object.prototype.hasOwnProperty.call(a,k)&&a[k]!==false&&a[k]!==null);
 add('authorization_has_no_embedded_patch_or_commands',unsafe.length===0&&a.applyChanges!==true&&a.commitChanges!==true&&a.deployChanges!==true,{forbiddenFields:unsafe});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'BOUNDED_EXECUTION_PERMIT_READY':'BOUNDED_EXECUTION_PERMIT_REJECTED',sourceHashes:{phase73ManifestSha256:hashes.phase73,phase74ReceiptSha256:hashes.phase74,phase75ReceiptSha256:hashes.phase75,authorizationSha256:hashes.authorization,snapshotSha256:hashes.snapshot},patch:{sha256:p75.patch?.sha256??null,changedFiles:arr(p75.patch?.changedFiles)},window:{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null,maxAgeSeconds:a.maxAgeSeconds??null},snapshot:{commitSha:s.commitSha??null,runtimeSha256:s.runtimeSha256??null,buildId:s.buildId??null,checkedAt:s.checkedAt??null,actualFileHashes:actualFiles},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{exactPatchExecutionApprovalVerified:pass,permitReceiptOnly:true,patchApplied:false,commandsExecuted:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false,expiresOnAnyChange:true,executorMustRevalidateImmediatelyBeforeWrite:true},interpretation:pass?'Explicit approval is time-bounded and bound to the exact reviewed patch, manifests and fresh baseline. This is still a permit receipt only; no patch or command has been executed.':'Approval is missing, stale, over-scoped, expired, or the pre-write snapshot has drifted. Stop and obtain a new baseline and explicit authorization.'};
}
async function selfTest(){
 const root=await fs.mkdtemp(path.join((await import('node:os')).default.tmpdir(),'phase76-'));
 try{
  const bytes=Buffer.from('baseline'),fileHash=sha(bytes);await fs.writeFile(path.join(root,'index.html'),bytes);
  const phase73={baseline:{commitSha:'base-1',runtimeSha256:'1'.repeat(64),buildId:'build-1',fileSha256:{'index.html':fileHash}},changeSet:{permittedFiles:['index.html']}};
  const phase74={status:'BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED',authority:{explicitAuthorizationVerified:true},sourceHashes:{phase73ManifestSha256:'3'.repeat(64)}};
  const phase75={status:'EXACT_PATCH_REVIEW_BOUND',authority:{exactPatchIdentityVerified:true},sourceHashes:{phase73ManifestSha256:'3'.repeat(64),phase74ReceiptSha256:'4'.repeat(64)},patch:{sha256:'2'.repeat(64),changedFiles:['index.html']}};
  const now=Date.parse('2027-01-01T00:00:00Z');
  const authorization={phase73ManifestSha256:'3'.repeat(64),phase74ReceiptSha256:'4'.repeat(64),phase75ReceiptSha256:'5'.repeat(64),decision:'AUTHORIZE_EXACT_PATCH_EXECUTION',authorized:true,authorizer:'Project owner',authorizerRole:'Owner',authorizedAt:'2027-01-01T00:00:00Z',expiresAt:'2027-01-01T00:05:00Z',maxAgeSeconds:300,rationale:'Approve exact patch only.',patchSha256:phase75.patch.sha256,changedFiles:['index.html'],executionOwner:'Named executor',executionEnvironment:'Clean checkout',stopConditions:'Any hash or regression mismatch',rollbackOwner:'Named rollback owner',rollbackProcedure:'Restore exact baseline'};
  const snapshot={commitSha:'base-1',runtimeSha256:'1'.repeat(64),buildId:'build-1',checkedAt:'2027-01-01T00:00:01Z',checkedBy:'Verifier',changedFiles:[],fileSha256:{'index.html':fileHash}};
  const hashes={phase73:'3'.repeat(64),phase74:'4'.repeat(64),phase75:'5'.repeat(64),authorization:'6'.repeat(64),snapshot:'7'.repeat(64)};
  const args={phase73,phase74,phase75,authorization,snapshot,repoRoot:root,hashes,now};
  const good=await audit(args),expired=await audit({...args,now:Date.parse('2027-01-01T00:06:00Z')}),wrongPatch=await audit({...args,authorization:{...authorization,patchSha256:'f'.repeat(64)}}),drift=await audit({...args,snapshot:{...snapshot,commitSha:'drift'}});
  const noApproval=await audit({...args,authorization:{...authorization,authorized:false}});
  const pass=good.status==='BOUNDED_EXECUTION_PERMIT_READY'&&[expired,wrongPatch,drift,noApproval].every(x=>x.status==='BOUNDED_EXECUTION_PERMIT_REJECTED');
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,expired:expired.status,patchMismatch:wrongPatch.status,baselineDrift:drift.status,missingApproval:noApproval.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(root,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase73-manifest','phase74-receipt','phase75-receipt','authorization','snapshot','repo-root','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase76-bounded-execution-permit-gate.mjs --phase73-manifest <phase73.json> --phase74-receipt <phase74.json> --phase75-receipt <phase75.json> --authorization <execution-approval.json> --snapshot <fresh-snapshot.json> --repo-root . --out <phase76.json>');process.exitCode=2;return;}
 const files={phase73:repoPath(String(args['phase73-manifest'])),phase74:repoPath(String(args['phase74-receipt'])),phase75:repoPath(String(args['phase75-receipt'])),authorization:repoPath(String(args.authorization)),snapshot:repoPath(String(args.snapshot))};
 const [phase73,phase74,phase75,authorization,snapshot]=await Promise.all([read(files.phase73),read(files.phase74),read(files.phase75),read(files.authorization),read(files.snapshot)]);
 const hashes={phase73:sha(await fs.readFile(files.phase73)),phase74:sha(await fs.readFile(files.phase74)),phase75:sha(await fs.readFile(files.phase75)),authorization:sha(await fs.readFile(files.authorization)),snapshot:sha(await fs.readFile(files.snapshot))};
 const report=await audit({phase73,phase74,phase75,authorization,snapshot,repoRoot:repoPath(String(args['repo-root'])),hashes});
 const out=repoPath(String(args.out));await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='BOUNDED_EXECUTION_PERMIT_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'BOUNDED_EXECUTION_PERMIT_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

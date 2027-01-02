#!/usr/bin/env node
/** Phase75: bind an exact reviewed patch to Phase73 scope and Phase74 preflight. Read-only; never applies the patch. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT=path.resolve(SCRIPT_DIR,'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const repoPath=v=>path.isAbsolute(v)?v:path.resolve(REPO_ROOT,v);
const safe=v=>text(v)&&!path.isAbsolute(v)&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..')&&!/[{}*?\[\]]/.test(v);
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
function diffPaths(patch){
 const found=[];
 for(const line of patch.split(/\r?\n/)){
  if(!line.startsWith('diff --git '))continue;
  const m=line.match(/^diff --git a\/(.+) b\/(.+)$/);
  if(!m||m[1]!==m[2])return{paths:[],error:'Malformed, renamed, or cross-path diff header'};
  found.push(m[1]);
 }
 return{paths:found,error:null};
}
async function audit({phase73,phase74,metadata,patch,repoRoot,hashes}){
 const p73=obj(phase73),p74=obj(phase74),change=obj(p73.changeSet),meta=obj(metadata),checks={},findings=[],actualFiles={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase73_manifest_ready',p73.status==='BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION'&&Object.keys(change).length>0,{status:p73.status??null});
 add('phase74_preflight_accepted',p74.status==='BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED'&&obj(p74.authority).explicitAuthorizationVerified===true,{status:p74.status??null,authority:p74.authority??null});
 add('preflight_binds_exact_phase73',p74.sourceHashes?.phase73ManifestSha256===hashes.phase73,{preflight:p74.sourceHashes?.phase73ManifestSha256??null,actual:hashes.phase73});
 add('patch_metadata_binds_exact_inputs',meta.phase73ManifestSha256===hashes.phase73&&meta.phase74ReceiptSha256===hashes.phase74&&meta.patchSha256===hashes.patch,{phase73:meta.phase73ManifestSha256??null,phase74:meta.phase74ReceiptSha256??null,patch:meta.patchSha256??null,actual:hashes});
 const parsed=diffPaths(patch),allow=arr(change.permittedFiles),changed=arr(meta.changedFiles);
 const uniqueChanged=new Set(changed);
 add('patch_diff_headers_parse',!parsed.error&&parsed.paths.length>0,{error:parsed.error,paths:parsed.paths});
 add('changed_file_list_exact',changed.length>0&&changed.every(safe)&&uniqueChanged.size===changed.length&&JSON.stringify([...changed].sort())===JSON.stringify([...parsed.paths].sort()),{metadataChangedFiles:changed,diffPaths:parsed.paths});
 add('patch_within_exact_phase73_allowlist',changed.length>0&&changed.every(f=>allow.includes(f))&&allow.length>0,{permittedFiles:allow,changedFiles:changed});
 add('exact_patch_review_accepted',meta.reviewDecision==='APPROVE_EXACT_PATCH'&&text(meta.reviewer)&&text(meta.reviewedAt)&&text(meta.rationale),{decision:meta.reviewDecision??null,reviewer:meta.reviewer??null,reviewedAt:meta.reviewedAt??null});
 const review=obj(meta.reviewChecklist),reviewKeys=['exactPatchReviewed','allowlistReviewed','behaviorReviewed','regressionPlanReviewed','rollbackReviewed','noOutOfScopeChanges'];
 add('independent_review_checklist_complete',reviewKeys.every(k=>review[k]===true),review);
 const forbidden=['applyNow','applyChanges','commitNow','commitChanges','mergeNow','deployNow','commandsToExecute'];
 const unsafe=forbidden.filter(k=>Object.prototype.hasOwnProperty.call(meta,k)&&meta[k]!==false&&meta[k]!==null);
 add('metadata_has_no_execution_instruction',unsafe.length===0,{forbiddenFields:unsafe});
 let root;
 try{root=await fs.realpath(repoRoot);}catch(e){findings.push({check:'repository_root',detail:String(e?.message||e)});}
 const baseline=obj(obj(p73.baseline).fileSha256);
 if(root&&changed.length){
  for(const rel of changed){
   try{
    const real=await fs.realpath(path.resolve(root,rel));
    if(!inside(real,root))throw new Error('baseline target escapes repository root');
    const bytes=await fs.readFile(real),actual=sha(bytes);
    actualFiles[rel]={sha256:actual,bytes:bytes.length,expected:baseline[rel]??null};
   }catch(e){findings.push({check:'baseline_file_'+rel,detail:String(e?.message||e)});}
  }
  add('patch_targets_still_match_phase73_baseline',changed.every(f=>text(baseline[f])&&actualFiles[f]?.sha256===baseline[f]),actualFiles);
 }else add('patch_targets_still_match_phase73_baseline',false,{error:'Repository root and changed file list are required'});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'EXACT_PATCH_REVIEW_BOUND':'EXACT_PATCH_REVIEW_REJECTED',sourceHashes:{phase73ManifestSha256:hashes.phase73,phase74ReceiptSha256:hashes.phase74,patchSha256:hashes.patch,metadataSha256:hashes.metadata},patch:{sha256:hashes.patch,bytes:Buffer.byteLength(patch),changedFiles:parsed.paths,reviewer:meta.reviewer??null,reviewedAt:meta.reviewedAt??null,reviewDecision:meta.reviewDecision??null},baseline:{commitSha:p73.baseline?.commitSha??null,runtimeSha256:p73.baseline?.runtimeSha256??null,actualFileHashes:actualFiles},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{exactPatchIdentityVerified:pass,reviewReceiptOnly:true,executionPerformed:false,patchApplicationAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false,receiptExpiresOnAnyChange:true},interpretation:pass?'The exact patch bytes and changed-file set are bound to the accepted Phase73 manifest and Phase74 preflight. This receipt verifies identity and review only; a separate execution controller must revalidate all authority and baseline conditions immediately before any write.':'The patch is stale, unreviewed, malformed, outside the exact allowlist, or no longer matches the authorized baseline. Do not apply it.'};
}
async function selfTest(){
 const root=await fs.mkdtemp(path.join((await import('node:os')).default.tmpdir(),'phase75-'));
 try{
  const bytes=Buffer.from('baseline content'),fileHash=sha(bytes);await fs.writeFile(path.join(root,'index.html'),bytes);
  const phase73={status:'BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION',baseline:{commitSha:'abc',runtimeSha256:'1'.repeat(64),fileSha256:{'index.html':fileHash}},changeSet:{scope:'single file',ownerFunction:'owner()',permittedFiles:['index.html']}};
  const phase74={status:'BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED',authority:{explicitAuthorizationVerified:true},sourceHashes:{phase73ManifestSha256:'2'.repeat(64)}};
  const patch='diff --git a/index.html b/index.html\nindex 123..456 100644\n--- a/index.html\n+++ b/index.html\n@@ -1 +1 @@\n-baseline\n+candidate\n';
  const metadata={phase73ManifestSha256:'2'.repeat(64),phase74ReceiptSha256:'3'.repeat(64),patchSha256:sha(Buffer.from(patch)),changedFiles:['index.html'],reviewDecision:'APPROVE_EXACT_PATCH',reviewer:'Independent reviewer',reviewedAt:'2027-01-01T00:00:00Z',rationale:'Exact patch reviewed against owner path and regression plan.',reviewChecklist:{exactPatchReviewed:true,allowlistReviewed:true,behaviorReviewed:true,regressionPlanReviewed:true,rollbackReviewed:true,noOutOfScopeChanges:true}};
  const hashes={phase73:'2'.repeat(64),phase74:'3'.repeat(64),patch:sha(Buffer.from(patch)),metadata:'4'.repeat(64)};
  const good=await audit({phase73,phase74,metadata,patch,repoRoot:root,hashes});
  const widened=await audit({phase73,phase74,metadata:{...metadata,changedFiles:['index.html','scripts/rogue.mjs']},patch,repoRoot:root,hashes});
  const stale=await audit({phase73,phase74,metadata,patch,repoRoot:root,hashes:{...hashes,patch:'f'.repeat(64)}});
  const drift=await audit({phase73,phase74,metadata,patch,repoRoot:root,hashes:{...hashes,phase74:'e'.repeat(64)}});
  const badReview=await audit({phase73,phase74,metadata:{...metadata,reviewChecklist:{...metadata.reviewChecklist,rollbackReviewed:false}},patch,repoRoot:root,hashes});
  const wrongGate=await audit({phase73,phase74:{...phase74,status:'BOUNDED_EXECUTION_PREFLIGHT_REJECTED'},metadata,patch,repoRoot:root,hashes});
  const pass=good.status==='EXACT_PATCH_REVIEW_BOUND'&&[widened,stale,drift,badReview,wrongGate].every(x=>x.status==='EXACT_PATCH_REVIEW_REJECTED');
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,scopeExpansion:widened.status,patchHashMismatch:stale.status,preflightHashMismatch:drift.status,incompleteReview:badReview.status,rejectedPreflight:wrongGate.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(root,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase73-manifest','phase74-receipt','patch','metadata','repo-root','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase75-exact-patch-identity-review-gate.mjs --phase73-manifest <phase73.json> --phase74-receipt <phase74.json> --patch <reviewed.patch> --metadata <review.json> --repo-root . --out <phase75.json>');process.exitCode=2;return;}
 const files={phase73:repoPath(String(args['phase73-manifest'])),phase74:repoPath(String(args['phase74-receipt'])),patch:repoPath(String(args.patch)),metadata:repoPath(String(args.metadata))};
 const [phase73,phase74,patchBytes,metadata]=await Promise.all([read(files.phase73),read(files.phase74),fs.readFile(files.patch),read(files.metadata)]);
 const patch=patchBytes.toString('utf8'),hashes={phase73:sha(await fs.readFile(files.phase73)),phase74:sha(await fs.readFile(files.phase74)),patch:sha(patchBytes),metadata:sha(await fs.readFile(files.metadata))};
 const report=await audit({phase73,phase74,metadata,patch,repoRoot:repoPath(String(args['repo-root'])),hashes});
 const out=repoPath(String(args.out));await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='EXACT_PATCH_REVIEW_BOUND'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'EXACT_PATCH_REVIEW_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

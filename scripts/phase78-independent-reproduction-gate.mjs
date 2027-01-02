#!/usr/bin/env node
/** Phase78: bind independent clean-checkout reproduction evidence to the accepted Phase77 execution audit. Read-only. */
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
async function audit({phase77,reproduction,hashes}){
 const p=obj(phase77),r=obj(reproduction),executed=obj(p.execution),expected=arr(executed.regressionResults),actual=arr(r.regressionResults),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase77_execution_audit_accepted',p.status==='BOUNDED_EXECUTION_RECEIPT_AUDITED'&&obj(p.authority).receiptAuditOnly===true,{status:p.status??null});
 add('reproduction_binds_exact_phase77_audit',r.phase77AuditSha256===hashes.phase77,{recorded:r.phase77AuditSha256??null,actual:hashes.phase77});
 add('independent_clean_checkout_identity',r.independent===true&&r.cleanCheckout===true&&text(r.verifier)&&text(r.verifiedAt)&&text(r.checkoutCommitSha)&&r.checkoutCommitSha===executed.afterCommitSha&&hash(r.runtimeSha256)&&r.runtimeSha256===executed.afterRuntimeSha256&&text(r.buildId),{independent:r.independent??false,cleanCheckout:r.cleanCheckout??false,verifier:r.verifier??null,checkoutCommitSha:r.checkoutCommitSha??null,expectedCommitSha:executed.afterCommitSha??null,runtimeSha256:r.runtimeSha256??null,expectedRuntimeSha256:executed.afterRuntimeSha256??null,buildId:r.buildId??null});
 add('clean_checkout_has_no_untracked_or_modified_files',Array.isArray(r.changedFiles)&&r.changedFiles.length===0&&Array.isArray(r.untrackedFiles)&&r.untrackedFiles.length===0,{changedFiles:r.changedFiles??null,untrackedFiles:r.untrackedFiles??null});
 const expectedIds=expected.map(t=>obj(t).id).sort(),actualIds=actual.map(t=>obj(t).id).sort();
 add('same_regression_matrix_reproduced',expectedIds.length>=2&&JSON.stringify(expectedIds)===JSON.stringify(actualIds),{expected:expectedIds,actual:actualIds});
 add('independent_regressions_all_pass',actual.length>=2&&actual.every(t=>obj(t).status==='PASS'&&hash(obj(t).resultSha256)&&hash(obj(t).evidenceSha256)),actual.map(t=>({id:obj(t).id,status:obj(t).status,resultSha256:obj(t).resultSha256,evidenceSha256:obj(t).evidenceSha256})));
 add('independent_runtime_health',Array.isArray(r.pageErrors)&&r.pageErrors.length===0&&Array.isArray(r.unhandledRejections)&&r.unhandledRejections.length===0&&r.determinismVerified===true,{pageErrors:r.pageErrors??null,unhandledRejections:r.unhandledRejections??null,determinismVerified:r.determinismVerified??false});
 add('reproduction_provenance_complete',hash(r.environmentLockSha256)&&hash(r.commandLogSha256)&&hash(r.artifactIndexSha256)&&text(r.nodeVersion)&&text(r.platform),{environmentLockSha256:r.environmentLockSha256??null,commandLogSha256:r.commandLogSha256??null,artifactIndexSha256:r.artifactIndexSha256??null,nodeVersion:r.nodeVersion??null,platform:r.platform??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'INDEPENDENT_REPRODUCTION_CONFIRMED':'INDEPENDENT_REPRODUCTION_REJECTED',sourceHashes:{phase77AuditSha256:hashes.phase77,reproductionSha256:hashes.reproduction},checkout:{commitSha:r.checkoutCommitSha??null,runtimeSha256:r.runtimeSha256??null,buildId:r.buildId??null,verifier:r.verifier??null,verifiedAt:r.verifiedAt??null},regressions:actual,checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{independentEvidenceAuditOnly:true,simulationExecutedByAuditor:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false},interpretation:pass?'A separate clean checkout reproduced the exact accepted runtime identity and regression matrix with provenance and no browser/runtime errors. The audit only inspected supplied evidence.':'Independent reproduction is incomplete, mismatched, dirty, or missing provenance. Do not promote the repair as independently verified.'};
}
async function selfTest(){
 const phase77={status:'BOUNDED_EXECUTION_RECEIPT_AUDITED',authority:{receiptAuditOnly:true},execution:{afterCommitSha:'commit-after',afterRuntimeSha256:'1'.repeat(64),regressionResults:[{id:'short'},{id:'long'}]}};
 const reproduction={phase77AuditSha256:'2'.repeat(64),independent:true,cleanCheckout:true,verifier:'Independent verifier',verifiedAt:'2027-01-01T00:00:00Z',checkoutCommitSha:'commit-after',runtimeSha256:'1'.repeat(64),buildId:'served-build',changedFiles:[],untrackedFiles:[],regressionResults:[{id:'short',status:'PASS',resultSha256:'3'.repeat(64),evidenceSha256:'4'.repeat(64)},{id:'long',status:'PASS',resultSha256:'5'.repeat(64),evidenceSha256:'6'.repeat(64)}],pageErrors:[],unhandledRejections:[],determinismVerified:true,environmentLockSha256:'7'.repeat(64),commandLogSha256:'8'.repeat(64),artifactIndexSha256:'9'.repeat(64),nodeVersion:'v22',platform:'win32'};
 const hashes={phase77:'2'.repeat(64),reproduction:'a'.repeat(64)},good=await audit({phase77,reproduction,hashes}),dirty=await audit({phase77,reproduction:{...reproduction,changedFiles:['index.html']},hashes}),mismatch=await audit({phase77,reproduction:{...reproduction,checkoutCommitSha:'wrong'},hashes}),missing=await audit({phase77,reproduction:{...reproduction,determinismVerified:false},hashes});
 const pass=good.status==='INDEPENDENT_REPRODUCTION_CONFIRMED'&&[dirty,mismatch,missing].every(x=>x.status==='INDEPENDENT_REPRODUCTION_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,dirtyCheckout:dirty.status,commitMismatch:mismatch.status,determinismMissing:missing.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase77-audit','reproduction','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase78-independent-reproduction-gate.mjs --phase77-audit artifacts/phase77/execution-receipt-audit.json --reproduction artifacts/phase78/independent-reproduction.json --out artifacts/phase78/reproduction-audit.json');process.exitCode=2;return;}
 const files={phase77:repoPath(String(args['phase77-audit'])),reproduction:repoPath(String(args.reproduction))};
 const [phase77,reproduction]=await Promise.all([read(files.phase77),read(files.reproduction)]);
 const hashes={phase77:sha(await fs.readFile(files.phase77)),reproduction:sha(await fs.readFile(files.reproduction))};
 const report=await audit({phase77,reproduction,hashes}),out=repoPath(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='INDEPENDENT_REPRODUCTION_CONFIRMED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'INDEPENDENT_REPRODUCTION_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

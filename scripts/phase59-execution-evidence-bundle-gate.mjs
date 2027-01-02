#!/usr/bin/env node
/** Phase59: post-execution evidence bundle integrity and independent sign-off. Read-only. */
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
function validate({phase55,phase58,manifest,review,hashes}){
 const p55=obj(phase55),p58=obj(phase58),m=obj(manifest),r=obj(review),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase58_revalidation_receipt_accepted',p58.status==='PRE_EXECUTION_BASELINE_REVALIDATED_NO_DRIFT'&&obj(p58.authority).revalidationReceiptOnly===true,{status:p58.status??null});
 add('phase55_execution_verification_accepted',p55.status==='EXECUTION_EVIDENCE_VERIFIED'&&obj(p55.summary).failed===0,{status:p55.status??null,summary:p55.summary??null});
 add('phase55_phase58_hash_binding',m.phase55ReportSha256===hashes.phase55&&m.phase58ReportSha256===hashes.phase58,{manifest:{phase55:m.phase55ReportSha256??null,phase58:m.phase58ReportSha256??null},actual:hashes});
 const artifacts=arr(m.artifacts),bad=artifacts.filter(x=>!text(obj(x).path)||!hash(obj(x).sha256)||obj(x).verified!==true||!text(obj(x).description));
 add('evidence_manifest_complete',artifacts.length>=4&&bad.length===0,{artifactCount:artifacts.length,invalidEntries:bad});
 add('evidence_files_match_manifest',artifacts.length>=4&&artifacts.every(x=>hash(obj(x).actualSha256)&&obj(x).actualSha256===obj(x).sha256),{mismatched:artifacts.filter(x=>obj(x).actualSha256!==obj(x).sha256).map(x=>obj(x).path)});
 add('independent_signoff_complete',r.decision==='ACCEPT_EXECUTION_EVIDENCE'&&r.accepted===true&&text(r.reviewer)&&text(r.reviewerRole)&&text(r.reviewedAt)&&text(r.rationale)&&arr(r.checkedArtifacts).length===artifacts.length&&arr(r.checkedArtifacts).every(x=>artifacts.some(a=>obj(a).path===obj(x).path&&obj(a).sha256===obj(x).sha256&&obj(x).verified===true)),{decision:r.decision??null,reviewer:r.reviewer??null,checkedCount:arr(r.checkedArtifacts).length,artifactCount:artifacts.length});
 add('rollback_evidence_present',obj(m.rollback).executed===true&&text(obj(m.rollback).commitSha)&&hash(obj(m.rollback).verificationSha256)&&text(obj(m.rollback).verificationResult),{rollback:m.rollback??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'EXECUTION_EVIDENCE_BUNDLE_ACCEPTED':'EXECUTION_EVIDENCE_BUNDLE_REJECTED',checks,findings,sourceHashes:{phase55ReportSha256:hashes.phase55,phase58ReportSha256:hashes.phase58},summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{evidenceAcceptanceOnly:true,furtherRuntimeMutationAllowed:false,commitAllowed:false,deployAllowed:false},interpretation:pass?'The execution evidence bundle matches the supplied Phase55 and Phase58 receipts and has independent sign-off plus rollback verification.':'Evidence is missing, mismatched, unsigned or not independently verified. Do not close the change.'};
}
function selfTest(){
 const hashes={phase55:'a'.repeat(64),phase58:'b'.repeat(64)};
 const phase55={status:'EXECUTION_EVIDENCE_VERIFIED',summary:{failed:0}};
 const phase58={status:'PRE_EXECUTION_BASELINE_REVALIDATED_NO_DRIFT',authority:{revalidationReceiptOnly:true}};
 const artifacts=['before.json','after.json','diff.json','rollback.json'].map((p,i)=>({path:p,sha256:String(i+1).repeat(64),actualSha256:String(i+1).repeat(64),verified:true,description:'Verified evidence '+p}));
 const manifest={phase55ReportSha256:hashes.phase55,phase58ReportSha256:hashes.phase58,artifacts,rollback:{executed:true,commitSha:'rollback-commit',verificationSha256:'e'.repeat(64),verificationResult:'Baseline restored and verified'}};
 const review={decision:'ACCEPT_EXECUTION_EVIDENCE',accepted:true,reviewer:'Independent reviewer',reviewerRole:'Verifier',reviewedAt:'2027-01-01T01:00:00Z',rationale:'All hashes and evidence checked.',checkedArtifacts:artifacts.map(x=>({path:x.path,sha256:x.sha256,verified:true}))};
 const good=validate({phase55,phase58,manifest,review,hashes});
 const stale=validate({phase55,phase58,manifest:{...manifest,phase55ReportSha256:'f'.repeat(64)},review,hashes});
 const missing=validate({phase55,phase58,manifest:{...manifest,artifacts:artifacts.slice(0,2)},review,hashes});
 const unsigned=validate({phase55,phase58,manifest,review:{...review,accepted:false},hashes});
 const noRollback=validate({phase55,phase58,manifest:{...manifest,rollback:{}},review,hashes});
 const pass=good.status==='EXECUTION_EVIDENCE_BUNDLE_ACCEPTED'&&[stale,missing,unsigned,noRollback].every(x=>x.status==='EXECUTION_EVIDENCE_BUNDLE_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,staleHash:stale.status,incompleteBundle:missing.status,missingSignoff:unsigned.status,missingRollback:noRollback.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const keys=['phase55-report','phase58-report','manifest','review'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase59-execution-evidence-bundle-gate.mjs --phase55-report <phase55.json> --phase58-report <phase58.json> --manifest <manifest.json> --review <review.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const [phase55,phase58,manifestInput,review]=await Promise.all(keys.map(k=>read(files[k])));
 const manifest=obj(manifestInput);
 const artifacts=arr(manifest.artifacts);
 manifest.artifacts=await Promise.all(artifacts.map(async item=>{const entry=obj(item),artifactPath=String(entry.path??'');if(!artifactPath||path.isAbsolute(artifactPath)||artifactPath.split(/[\\/]/).some(part=>part==='..'||part==='.'||part===''))return{...entry,actualSha256:null};try{return{...entry,actualSha256:await sha(artifactPath)};}catch{return{...entry,actualSha256:null};}}));
 const hashes={phase55:await sha(files['phase55-report']),phase58:await sha(files['phase58-report'])};
 const report=validate({phase55,phase58,manifest,review,hashes});
 const out=String(args.out||'artifacts/phase59-execution-evidence-bundle-gate.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='EXECUTION_EVIDENCE_BUNDLE_ACCEPTED'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'EXECUTION_EVIDENCE_BUNDLE_REJECTED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

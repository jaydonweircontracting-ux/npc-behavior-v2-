#!/usr/bin/env node
/** Phase65: verify Phase64 output bytes and semantic run alignment before Phase44/45 auditors. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT=path.resolve(SCRIPT_DIR,'..');
const repoPath=v=>path.isAbsolute(v)?v:path.resolve(REPO_ROOT,v);
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
const present=v=>v!==undefined&&v!==null&&String(v).trim().length>0;
async function verify(phase64Path,p44Path,p45Path){
 const p64=JSON.parse(await fs.readFile(phase64Path,'utf8'));
 const [b44,b45]=await Promise.all([fs.readFile(p44Path),fs.readFile(p45Path)]);
 const p44=JSON.parse(b44.toString('utf8')),p45=JSON.parse(b45.toString('utf8')),meta=obj(p64.outputs),findings=[],checks={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase64_ready',p64.status==='NORMALIZED_READY',{status:p64.status??null});
 add('phase44_path_bound',path.resolve(p44Path)===path.resolve(String(meta.phase44Input??'')),{expected:meta.phase44Input??null,actual:path.resolve(p44Path)});
 add('phase45_path_bound',path.resolve(p45Path)===path.resolve(String(meta.phase45Input??'')),{expected:meta.phase45Input??null,actual:path.resolve(p45Path)});
 add('phase44_bytes',b44.length===meta.phase44Bytes,{expected:meta.phase44Bytes??null,actual:b44.length});
 add('phase45_bytes',b45.length===meta.phase45Bytes,{expected:meta.phase45Bytes??null,actual:b45.length});
 add('phase44_sha256',sha(b44)===meta.phase44Sha256,{expected:meta.phase44Sha256??null,actual:sha(b44)});
 add('phase45_sha256',sha(b45)===meta.phase45Sha256,{expected:meta.phase45Sha256??null,actual:sha(b45)});
 const base=obj(p44.baseline),candidate=obj(p44.candidate),br=arr(base.runs),cr=arr(candidate.runs),lr=arr(p45.runs);
 add('three_way_replicate_counts',br.length===3&&cr.length===3&&lr.length===3,{baseline:br.length,candidate:cr.length,ledger:lr.length});
 const conditions={seed:same(base.seed,candidate.seed),horizon:same(base.horizonMinutes,candidate.horizonMinutes),scenario:same(base.scenarioHash,candidate.scenarioHash),buildsDistinct:!same(base.build,candidate.build)};
 add('cross_build_conditions',Object.values(conditions).every(Boolean),conditions);
 const rows=[];
 for(let i=0;i<3;i++){
  const b=obj(br[i]),c=obj(cr[i]),l=obj(lr[i]),bi=obj(b.identity),ci=obj(c.identity),li=obj(l.identity);
  const validIdentity=(run,id,build)=>present(id.rawLabel)&&present(id.expectedBuild)&&present(id.servedBuild)&&present(id.servedBlob)&&present(id.expectedBlob)&&same(id.rawLabel,id.expectedBuild)&&same(id.expectedBuild,build)&&same(id.servedBuild,id.expectedBuild)&&same(id.servedBlob,id.expectedBlob)&&Array.isArray(run.pageErrors)&&run.pageErrors.length===0&&Array.isArray(run.unhandledRejections)&&run.unhandledRejections.length===0;
  const baselineOk=validIdentity(b,bi,base.build),candidateOk=validIdentity(c,ci,candidate.build),ledgerOk=validIdentity(l,li,candidate.build);
  const runId=String(c.replicateId??'');
  const runIdMatch=!!runId&&same(runId,l.replicateId);
  const ledgerCandidateBuild=same(ci.expectedBuild,li.expectedBuild)&&same(ci.servedBlob,li.servedBlob)&&same(ci.expectedBlob,li.expectedBlob);
  const ledgerShape=Array.isArray(l.initialPeople)&&Array.isArray(l.finalPeople)&&Array.isArray(l.populationEvents);
  const row={replicate:i+1,replicateId:runId||null,baselineIdentity:baselineOk,candidateIdentity:candidateOk,ledgerIdentity:ledgerOk,runIdMatch,ledgerCandidateBuild,ledgerShape};
  rows.push(row);
  add('replicate_'+(i+1),baselineOk&&candidateOk&&ledgerOk&&runIdMatch&&ledgerCandidateBuild&&ledgerShape,row);
 }
 const replicateIds=rows.map(x=>x.replicateId).filter(Boolean);
 add('unique_replicate_ids',replicateIds.length===3&&new Set(replicateIds).size===3,replicateIds);
 const status=findings.length?'NORMALIZED_EVIDENCE_REJECTED':'NORMALIZED_EVIDENCE_READY';
 return{schemaVersion:1,status,source:{phase64Report:path.resolve(phase64Path),phase44Input:path.resolve(p44Path),phase45Input:path.resolve(p45Path)},checks,findings,replicates:rows,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},next:status==='NORMALIZED_EVIDENCE_READY'?['Run Phase44 first-divergence auditor on the verified Phase44 input.','Run Phase45 population-ledger auditor on the verified Phase45 input.','Pass only actual accepted reports into Phase47.']:['Do not run Phase44/45 as accepted evidence until all output bindings and run identities pass.'],safety:{readOnly:true,sourceFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false,causalClaimAllowed:false}};
}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'phase65-'));try{
  const p44={baseline:{build:1162,seed:42,horizonMinutes:100,scenarioHash:'s',runs:[]},candidate:{build:1169,seed:42,horizonMinutes:100,scenarioHash:'s',runs:[]},inventory:[]},p45={runs:[]};
  for(let i=1;i<=3;i++){
   const mk=(build,blob)=>({replicateId:'r'+i,identity:{rawLabel:build,expectedBuild:build,servedBuild:build,servedBlob:blob,expectedBlob:blob},pageErrors:[],unhandledRejections:[]});
   p44.baseline.runs.push(mk(1162,'base'));p44.candidate.runs.push(mk(1169,'candidate'));p45.runs.push({...mk(1169,'candidate'),initialPeople:[],finalPeople:[],populationEvents:[]});
  }
  const a=path.join(dir,'p44.json'),b=path.join(dir,'p45.json');const ba=Buffer.from(JSON.stringify(p44,null,2)+'\n'),bb=Buffer.from(JSON.stringify(p45,null,2)+'\n');await fs.writeFile(a,ba);await fs.writeFile(b,bb);
  const receipt={status:'NORMALIZED_READY',outputs:{phase44Input:a,phase45Input:b,phase44Sha256:sha(ba),phase45Sha256:sha(bb),phase44Bytes:ba.length,phase45Bytes:bb.length}};
  const rp=path.join(dir,'p64.json');await fs.writeFile(rp,JSON.stringify(receipt));
  const good=await verify(rp,a,b);
  p45.runs[1].replicateId='misaligned';await fs.writeFile(b,JSON.stringify(p45,null,2)+'\n');
  const bad=await verify(rp,a,b);
  const pass=good.status==='NORMALIZED_EVIDENCE_READY'&&bad.status==='NORMALIZED_EVIDENCE_REJECTED';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,changedOutput:bad.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase64-report','phase44-input','phase45-input','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase65-normalized-evidence-contract-gate.mjs --phase64-report <report.json> --phase44-input <input.json> --phase45-input <input.json> --out <gate-report.json>');process.exitCode=2;return;}
 const report=await verify(repoPath(String(args['phase64-report'])),repoPath(String(args['phase44-input'])),repoPath(String(args['phase45-input'])));
 const out=repoPath(String(args.out));await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='NORMALIZED_EVIDENCE_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'NORMALIZED_EVIDENCE_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

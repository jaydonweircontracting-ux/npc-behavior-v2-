#!/usr/bin/env node
/** Phase69: replay the frozen evidence chain from an unrelated cwd and compare exact report bytes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import process from 'node:process';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const sibling=name=>path.join(SCRIPT_DIR,name);
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const roles=['phase66-receipt','phase44-input','phase44-report','phase45-input','phase45-report','phase47-report','phase46-report','phase48-receipt','phase50-report','phase51-report'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
async function loadFrozenPackage(manifestPath){
 const manifestReal=await fs.realpath(manifestPath),manifest=await read(manifestReal);
 if(manifest.status!=='EVIDENCE_PACKAGE_FROZEN')throw new Error('Phase68 manifest is not EVIDENCE_PACKAGE_FROZEN');
 const root=await fs.realpath(manifest.root),p67=await fs.realpath(path.resolve(root,manifest.phase67?.path??''));
 if(!inside(p67,root))throw new Error('Phase67 report escapes package root');
 const p67Bytes=await fs.readFile(p67),phase67=JSON.parse(p67Bytes.toString('utf8'));
 if(manifest.phase67?.status!=='PHASE67_CHAIN_VERIFIED'||phase67.status!=='PHASE67_CHAIN_VERIFIED'||sha(p67Bytes)!==manifest.phase67?.sha256)throw new Error('Phase67 report hash/status does not match Phase68 manifest');
 const entries=new Map((Array.isArray(manifest.files)?manifest.files:[]).map(x=>[String(x.role),x]));
 if(entries.size!==roles.length||roles.some(k=>!entries.has(k)))throw new Error('Phase68 manifest must contain each of the ten required evidence roles exactly once');
 const files={},verified=[];
 for(const role of roles){
  const e=entries.get(role),real=await fs.realpath(path.resolve(root,String(e.path??'')));
  if(!inside(real,root))throw new Error(role+' escapes package root');
  const bytes=await fs.readFile(real),actual=sha(bytes);
  if(bytes.length!==e.bytes||actual!==e.sha256||actual!==phase67.sourceHashes?.[role])throw new Error(role+' byte length/SHA-256 differs from manifest or Phase67 source receipt');
  files[role]=real;verified.push({role,path:e.path,bytes:bytes.length,sha256:actual});
 }
 return{manifest,manifestReal,root,p67,files,verified};
}
function run(name,argv,cwd){
 const script=sibling(name),r=spawnSync(process.execPath,[script,...argv],{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']});
 return{exitCode:r.status,signal:r.signal??null,error:r.error?String(r.error.message):null,stdout:r.stdout??'',stderr:r.stderr??''};
}
async function reportHash(file){return sha(await fs.readFile(file));}
async function replay(manifestPath,outPath){
 const pkg=await loadFrozenPackage(manifestPath),f=pkg.files,work=await fs.mkdtemp(path.join(os.tmpdir(),'phase69-replay-'));
 const out={phase44:path.join(work,'phase44-replay.json'),phase45:path.join(work,'phase45-replay.json'),phase47:path.join(work,'phase47-replay.json'),phase46:path.join(work,'phase46-replay.json'),phase48:path.join(work,'phase48-replay.json'),phase50:path.join(work,'phase50-replay.json'),phase67:path.join(work,'phase67-replay.json')};
 const runs={},checks={},findings=[];
 const add=(k,pass,detail)=>{checks[k]={pass,detail};if(!pass)findings.push({check:k,detail});};
 try{
  // Deliberately execute every child from the isolated temporary cwd.
  const a=run('phase44-first-divergence-owner.mjs',['--input',f['phase44-input'],'--out',out.phase44],work);
  const b=run('phase45-population-ledger-auditor.mjs',['--input',f['phase45-input'],'--out',out.phase45],work);
  runs.phase44={exitCode:a.exitCode,error:a.error};runs.phase45={exitCode:b.exitCode,error:b.error};
  let p44=null,p45=null;
  try{p44=await read(out.phase44);}catch(e){findings.push({check:'phase44_replay_read',detail:String(e?.message||e)});}
  try{p45=await read(out.phase45);}catch(e){findings.push({check:'phase45_replay_read',detail:String(e?.message||e)});}
  const h44=p44?await reportHash(out.phase44):null,h45=p45?await reportHash(out.phase45):null;
  add('phase44_replayed_accepted',!!p44&&['FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED','NO_DIVERGENCE_IN_CAPTURED_EVIDENCE'].includes(p44.status)&&Array.isArray(p44.comparisons)&&p44.comparisons.length===3&&Array.isArray(p44.identityFailures)&&p44.identityFailures.length===0,{status:p44?.status??null,exitCode:a.exitCode});
  add('phase44_byte_identical',h44===pkg.verified.find(x=>x.role==='phase44-report').sha256,{replayed:h44,frozen:pkg.verified.find(x=>x.role==='phase44-report').sha256});
  add('phase45_replayed_accepted',!!p45&&p45.status==='POPULATION_LEDGER_RECONCILED'&&Array.isArray(p45.reports)&&p45.reports.length===3&&Array.isArray(p45.identityFailures)&&p45.identityFailures.length===0,{status:p45?.status??null,exitCode:b.exitCode});
  add('phase45_byte_identical',h45===pkg.verified.find(x=>x.role==='phase45-report').sha256,{replayed:h45,frozen:pkg.verified.find(x=>x.role==='phase45-report').sha256});
  if(!checks.phase44_replayed_accepted.pass||!checks.phase45_replayed_accepted.pass||!checks.phase44_byte_identical.pass||!checks.phase45_byte_identical.pass)throw new Error('Phase44/45 replay did not reproduce the frozen auditor reports');
  const c=run('phase48-population-closure-integration-gate.mjs',['--phase44-input',f['phase44-input'],'--phase44-report',out.phase44,'--phase45-input',f['phase45-input'],'--phase45-report',out.phase45,'--adapter-out',out.phase47,'--phase46-out',out.phase46,'--receipt',out.phase48],work);
  runs.phase48={exitCode:c.exitCode,error:c.error};
  const p48=await read(out.phase48),p47=await read(out.phase47),p46=await read(out.phase46);
  const h47=await reportHash(out.phase47),h46=await reportHash(out.phase46);
  add('phase48_replayed_completed',['PHASE46_CONFIRMED_PATH_REVIEW_REQUIRED','PHASE46_COMPLETED_REVIEW_REQUIRED'].includes(p48.status)&&p48.phase46?.invoked===true,{status:p48.status,exitCode:c.exitCode});
  add('phase47_byte_identical',h47===pkg.verified.find(x=>x.role==='phase47-report').sha256,{replayed:h47,frozen:pkg.verified.find(x=>x.role==='phase47-report').sha256,status:p47.status});
  add('phase46_byte_identical',h46===pkg.verified.find(x=>x.role==='phase46-report').sha256,{replayed:h46,frozen:pkg.verified.find(x=>x.role==='phase46-report').sha256,status:p46.status});
  if(!checks.phase48_replayed_completed.pass||!checks.phase47_byte_identical.pass||!checks.phase46_byte_identical.pass)throw new Error('Phase47/46 replay differs from frozen evidence or Phase48 did not complete');
  const d=run('phase50-artifact-chain-validator.mjs',['--phase44-input',f['phase44-input'],'--phase44-report',out.phase44,'--phase45-input',f['phase45-input'],'--phase45-report',out.phase45,'--phase47-report',out.phase47,'--phase46-report',out.phase46,'--phase48-receipt',out.phase48,'--out',out.phase50],work);
  runs.phase50={exitCode:d.exitCode,error:d.error};
  const p50=await read(out.phase50),h50=await reportHash(out.phase50);
  add('phase50_replayed_validated',p50.status==='ARTIFACT_CHAIN_VALIDATED'&&Object.values(p50.checks??{}).every(x=>x?.pass===true),{status:p50.status,exitCode:d.exitCode});
  add('phase50_byte_identical',h50===pkg.verified.find(x=>x.role==='phase50-report').sha256,{replayed:h50,frozen:pkg.verified.find(x=>x.role==='phase50-report').sha256});
  if(!checks.phase50_replayed_validated.pass||!checks.phase50_byte_identical.pass)throw new Error('Phase50 replay did not reproduce the frozen artifact-chain report');
  const e=run('phase67-evidence-chain-decision-audit.mjs',['--phase66-receipt',f['phase66-receipt'],'--phase44-input',f['phase44-input'],'--phase44-report',out.phase44,'--phase45-input',f['phase45-input'],'--phase45-report',out.phase45,'--phase47-report',out.phase47,'--phase46-report',out.phase46,'--phase48-receipt',out.phase48,'--phase50-report',out.phase50,'--phase51-report',f['phase51-report'],'--out',out.phase67],work);
  runs.phase67={exitCode:e.exitCode,error:e.error};
  const p67=await read(out.phase67);
  add('phase67_replayed_verified',p67.status==='PHASE67_CHAIN_VERIFIED'&&Object.values(p67.checks??{}).every(x=>x?.pass===true),{status:p67.status,exitCode:e.exitCode});
  add('phase51_decision_rebound',p51Bindings(await read(f['phase51-report']),h50,h46),{phase50ReplayHash:h50,phase46ReplayHash:h46});
  const status=findings.length?'PHASE69_REPLAY_MISMATCH':'PHASE69_REPLAY_REPRODUCED';
  const phase51ReportSha256=await reportHash(f['phase51-report']);
  const report={schemaVersion:1,status,manifest:{path:pkg.manifestReal,phase67OriginalSha256:pkg.manifest.phase67.sha256,verifiedFiles:pkg.verified},execution:{cwdMode:'isolated-temporary-directory-deliberately-different-from-repository',commands:runs},checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},decision:{phase51Status:objStatus(await read(f['phase51-report'])),phase51ReportSha256,humanReviewReexecuted:false,reason:'The frozen package does not contain the original human-review input. Phase51 is re-bound to replayed Phase50/46 hashes and independently re-audited by Phase67; the original human decision is not fabricated or replayed.'},safety:{readOnly:true,frozenSourceFilesModified:false,runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false,deploymentAllowed:false}};
  await fs.mkdir(path.dirname(path.resolve(outPath)),{recursive:true});await fs.writeFile(outPath,JSON.stringify(report,null,2)+'\n');return report;
 }catch(e){
  const report={schemaVersion:1,status:'PHASE69_REPLAY_MISMATCH',manifestPath:pkg.manifestReal,commands:runs,checks,findings:[...findings,{check:'replay_aborted',detail:String(e?.stack||e)}],summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length+1},safety:{readOnly:true,frozenSourceFilesModified:false,runtimeMutationAllowed:false,automaticFixAllowed:false,deploymentAllowed:false}};
  await fs.mkdir(path.dirname(path.resolve(outPath)),{recursive:true});await fs.writeFile(outPath,JSON.stringify(report,null,2)+'\n');return report;
 }finally{await fs.rm(work,{recursive:true,force:true});}
}
function objStatus(v){return v?.status??null;}
function p51Bindings(p51,h50,h46){return p51?.sourceHashes?.phase50ReportSha256===h50&&p51?.sourceHashes?.phase46ReportSha256===h46&&typeof p51.status==='string';}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'phase69-selftest-'));
 try{
  const root=path.join(dir,'package');await fs.mkdir(root);const files={},sourceHashes={};
  for(const role of roles){const p=path.join(root,role+'.json'),bytes=Buffer.from(role);await fs.writeFile(p,bytes);files[role]={role,path:path.basename(p),bytes:bytes.length,sha256:sha(bytes)};sourceHashes[role]=sha(bytes);}
  const p67={status:'PHASE67_CHAIN_VERIFIED',sourceHashes},p67Path=path.join(root,'phase67.json'),p67Bytes=Buffer.from(JSON.stringify(p67));await fs.writeFile(p67Path,p67Bytes);
  const manifest={status:'EVIDENCE_PACKAGE_FROZEN',root,phase67:{path:'phase67.json',status:p67.status,sha256:sha(p67Bytes)},files:Object.values(files)};
  const mp=path.join(root,'manifest.json');await fs.writeFile(mp,JSON.stringify(manifest));
  const good=await loadFrozenPackage(mp);
  await fs.writeFile(path.join(root,files['phase47-report'].path),'drift');
  let rejected=false;try{await loadFrozenPackage(mp);}catch{rejected=true;}
  const siblingOk=['phase44-first-divergence-owner.mjs','phase45-population-ledger-auditor.mjs','phase48-population-closure-integration-gate.mjs','phase50-artifact-chain-validator.mjs','phase67-evidence-chain-decision-audit.mjs'].every(n=>path.dirname(sibling(n))===SCRIPT_DIR);
  const cwdProbe=run('phase44-first-divergence-owner.mjs',['--self-test'],dir);
  const pass=good.verified.length===roles.length&&rejected&&siblingOk&&cwdProbe.exitCode===0&&!cwdProbe.error;
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',manifestVerified:good.verified.length,driftRejected:rejected,siblingPathsIndependentOfCwd:siblingOk,isolatedCwdExecution:cwdProbe.exitCode===0,error:cwdProbe.error},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.manifest||!args.out){console.error('Usage: node scripts/phase69-replay-frozen-evidence.mjs --manifest <phase68-manifest.json> --out <phase69-report.json>');process.exitCode=2;return;}
 const report=await replay(String(args.manifest),String(args.out));console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='PHASE69_REPLAY_REPRODUCED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'PHASE69_REPLAY_MISMATCH',error:String(e?.stack||e)},null,2));process.exitCode=2;});

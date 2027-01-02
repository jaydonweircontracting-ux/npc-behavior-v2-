#!/usr/bin/env node
/** Phase66: gated runner for the existing Phase44/45 auditors; no runtime or source mutation. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const sibling=name=>path.join(SCRIPT_DIR,name);
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const write=async(f,v)=>{await fs.mkdir(path.dirname(path.resolve(f)),{recursive:true});await fs.writeFile(f,JSON.stringify(v,null,2)+'\n');};
const run=(script,args)=>{const r=spawnSync(process.execPath,[script,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']});return{exitCode:r.status,signal:r.signal??null,error:r.error?String(r.error.message):null,stdout:r.stdout??'',stderr:r.stderr??''};};
function readyGate(g,p44,p45){
 const checks=g.checks??{},fail=Object.entries(checks).filter(([,v])=>v?.pass!==true).map(([k])=>k);
 const expected44=checks.phase44_sha256?.detail?.actual,expected45=checks.phase45_sha256?.detail?.actual;
 return{pass:g.status==='NORMALIZED_EVIDENCE_READY'&&fail.length===0&&expected44===p44&&expected45===p45,failedChecks:fail,expected44,expected45};
}
async function execute({gatePath,input44,input45,out44,out45,receiptPath}){
 const gate=await read(gatePath),hash44=await sha(input44),hash45=await sha(input45),pre=readyGate(gate,hash44,hash45);
 if(!pre.pass)return{schemaVersion:1,status:'AUDITORS_BLOCKED_PHASE65_NOT_READY',phase65:{path:path.resolve(gatePath),status:gate.status??null,checks:pre},safety:{inputFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false}};
 const a=run(sibling('phase44-first-divergence-owner.mjs'),['--input',input44,'--out',out44]);
 const b=run(sibling('phase45-population-ledger-auditor.mjs'),['--input',input45,'--out',out45]);
 let r44=null,r45=null,readErrors=[];
 try{r44=await read(out44);}catch(e){readErrors.push({report:'phase44',error:String(e?.message||e)});}
 try{r45=await read(out45);}catch(e){readErrors.push({report:'phase45',error:String(e?.message||e)});}
 const allowed44=['FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED','NO_DIVERGENCE_IN_CAPTURED_EVIDENCE'];
 const phase44Accepted=!!r44&&allowed44.includes(r44.status)&&Array.isArray(r44.comparisons)&&r44.comparisons.length===3&&Array.isArray(r44.identityFailures)&&r44.identityFailures.length===0;
 const phase45Accepted=!!r45&&r45.status==='POPULATION_LEDGER_RECONCILED'&&Array.isArray(r45.reports)&&r45.reports.length===3&&Array.isArray(r45.identityFailures)&&r45.identityFailures.length===0;
 const reportHashes={phase44ReportSha256:await sha(out44).catch(()=>null),phase45ReportSha256:await sha(out45).catch(()=>null)};
 const status=phase44Accepted&&phase45Accepted?'PHASE44_45_AUDITORS_ACCEPTED':'PHASE44_45_AUDITORS_REJECTED';
 return{schemaVersion:1,status,phase65:{path:path.resolve(gatePath),status:gate.status,sha256:await sha(gatePath),inputHashes:{phase44:hash44,phase45:hash45}},inputs:{phase44:path.resolve(input44),phase45:path.resolve(input45)},runs:{phase44:{exitCode:a.exitCode,signal:a.signal,error:a.error,status:r44?.status??null,accepted:phase44Accepted,reportPath:path.resolve(out44),reportSha256:reportHashes.phase44ReportSha256,stdout:a.stdout.slice(-6000),stderr:a.stderr.slice(-6000)},phase45:{exitCode:b.exitCode,signal:b.signal,error:b.error,status:r45?.status??null,accepted:phase45Accepted,reportPath:path.resolve(out45),reportSha256:reportHashes.phase45ReportSha256,stdout:b.stdout.slice(-6000),stderr:b.stderr.slice(-6000)}},readErrors,policy:{phase44LocatedDivergenceExit2IsExpected:true,phase44IdentityMustPass:true,phase45LedgerMustReconcile:true,phase47MayRunOnlyWhenAccepted:true},safety:{inputFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false,causalClaimAllowed:false}};
}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join((await import('node:os')).default.tmpdir(),'phase66-'));try{
  const a=path.join(dir,'a'),b=path.join(dir,'b'),g=path.join(dir,'g');
  await fs.writeFile(a,'a');await fs.writeFile(b,'b');
  const ha=await sha(a),hb=await sha(b),gate={status:'NORMALIZED_EVIDENCE_READY',checks:{phase44_sha256:{pass:true,detail:{actual:ha}},phase45_sha256:{pass:true,detail:{actual:hb}}}};
  await fs.writeFile(g,JSON.stringify(gate));
  const good=readyGate(gate,ha,hb),bad=readyGate({...gate,status:'NORMALIZED_EVIDENCE_REJECTED'},ha,hb),drift=readyGate(gate,ha,'wrong');
  const pass=good.pass&&!bad.pass&&!drift.pass;
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',ready:good.pass,rejected:!bad.pass,drift:!drift.pass},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase65-report','phase44-input','phase45-input','out44','out45','receipt'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase66-run-phase44-45-auditors.mjs --phase65-report <gate.json> --phase44-input <input.json> --phase45-input <input.json> --out44 <report.json> --out45 <report.json> --receipt <receipt.json>');process.exitCode=2;return;}
 const report=await execute({gatePath:String(args['phase65-report']),input44:String(args['phase44-input']),input45:String(args['phase45-input']),out44:String(args.out44),out45:String(args.out45),receiptPath:String(args.receipt)});
 await write(String(args.receipt),report);console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='PHASE44_45_AUDITORS_ACCEPTED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'PHASE44_45_AUDITORS_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

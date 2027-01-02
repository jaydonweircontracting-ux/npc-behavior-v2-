#!/usr/bin/env node
/** Phase48: guarded Phase47 -> Phase46 integration runner with provenance and execution receipt. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const sibling=name=>path.join(SCRIPT_DIR,name);
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const required=['phase44-input','phase44-report','phase45-input','phase45-report'];
const sha256=async file=>crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
const readJson=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const writeJson=async(file,value)=>{await fs.mkdir(path.dirname(path.resolve(file)),{recursive:true});await fs.writeFile(file,JSON.stringify(value,null,2)+'\n');};
function runNode(scriptPath,argv){const r=spawnSync(process.execPath,[scriptPath,...argv],{encoding:'utf8',stdio:['ignore','pipe','pipe']});return{status:r.status,signal:r.signal??null,error:r.error?String(r.error.message):null,stdout:r.stdout??'',stderr:r.stderr??''};}
function validateAdapter(a){
 const errors=[];
 if(a?.status!=='ADAPTER_READY')errors.push('Phase47 status is not ADAPTER_READY');
 if(!Array.isArray(a?.replicates)||a.replicates.length!==3)errors.push('exactly three adapted replicates required');
 const replicateIds=Array.isArray(a?.replicates)?a.replicates.map(r=>String(r.replicateId??'')):[];
 if(replicateIds.length===3&&(replicateIds.some(x=>!x)||new Set(replicateIds).size!==3))errors.push('replicate IDs must be present and unique');
 if(a?.contract?.identityBoundToCandidateAndLedger!==true||a?.contract?.mixedBuildsRejected!==true||a?.contract?.missingFieldsInvented!==false)errors.push('Phase47 contract flags missing or unsafe');
 for(let i=0;i<Math.min(3,Array.isArray(a?.replicates)?a.replicates.length:0);i++){
  const r=a.replicates[i],id=r.identity??{};
  if(!['rawLabel','expectedBuild','servedBuild','servedBlob','expectedBlob'].every(k=>id[k]!==null&&id[k]!==undefined))errors.push('replicate '+(i+1)+' identity field missing');
  if(String(id.rawLabel)!==String(id.expectedBuild)||String(id.servedBuild)!==String(id.expectedBuild)||String(id.servedBlob)!==String(id.expectedBlob))errors.push('replicate '+(i+1)+' identity mismatch');
  if(!Array.isArray(r.pageErrors)||r.pageErrors.length||!Array.isArray(r.unhandledRejections)||r.unhandledRejections.length)errors.push('replicate '+(i+1)+' has page errors or unhandled rejections');
  if(r.populationLedger?.status!=='POPULATION_LEDGER_RECONCILED')errors.push('replicate '+(i+1)+' population ledger not reconciled');
  if(r.owner?.reviewed!==true||r.owner?.writeSitesVerified!==true||!Array.isArray(r.owner.writeSites)||!r.owner.writeSites.length)errors.push('replicate '+(i+1)+' reviewed owner evidence incomplete');
  if(!Array.isArray(r.populationImpact?.personIds)||!r.populationImpact.personIds.length)errors.push('replicate '+(i+1)+' person impact IDs missing');
 }
 return{pass:errors.length===0,errors};
}
async function main(){
 if(args['self-test']){
  const valid={status:'ADAPTER_READY',replicates:[1,2,3].map(n=>({replicateId:'r'+n,identity:{rawLabel:9,expectedBuild:9,servedBuild:9,servedBlob:'b',expectedBlob:'b'},pageErrors:[],unhandledRejections:[],populationLedger:{status:'POPULATION_LEDGER_RECONCILED'},owner:{reviewed:true,writeSitesVerified:true,writeSites:[{}]},populationImpact:{personIds:['npc']}})),contract:{identityBoundToCandidateAndLedger:true,mixedBuildsRejected:true,missingFieldsInvented:false}};
  const good=validateAdapter(valid),partial=validateAdapter({...valid,status:'PARTIAL_UNVERIFIABLE'}),badIdentity=validateAdapter({...valid,replicates:valid.replicates.map((r,i)=>i===2?{...r,identity:{...r.identity,rawLabel:8}}:r)}),duplicateIds=validateAdapter({...valid,replicates:valid.replicates.map(r=>({...r,replicateId:'same'}))});
  const pass=good.pass&&!partial.pass&&!badIdentity.pass&&!duplicateIds.pass;
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',ready:good.pass,partialBlocked:!partial.pass,identityBlocked:!badIdentity.pass,duplicateIdsBlocked:!duplicateIds.pass},null,2));process.exitCode=pass?0:1;return;
 }
 const absent=required.filter(k=>!args[k]);
 if(absent.length){console.error('Usage: node scripts/phase48-population-closure-integration-gate.mjs --phase44-input <raw.json> --phase44-report <report.json> --phase45-input <raw.json> --phase45-report <report.json> [--adapter-out <phase47.json>] [--phase46-out <phase46.json>] [--receipt <phase48-receipt.json>]');process.exitCode=2;return;}
 const adapterOut=String(args['adapter-out']||'artifacts/phase47-adapted-input.json'),phase46Out=String(args['phase46-out']||'artifacts/phase46-population-causal-closure.json'),receiptOut=String(args.receipt||'artifacts/phase48-integration-receipt.json');
 const sourceHashes={};for(const key of required)sourceHashes[key]=await sha256(String(args[key]));
 await fs.rm(adapterOut,{force:true});
 const adapterArgs=['--phase44-input',String(args['phase44-input']),'--phase44-report',String(args['phase44-report']),'--phase45-input',String(args['phase45-input']),'--phase45-report',String(args['phase45-report']),'--out',adapterOut];
 const adapterRun=runNode(sibling('phase47-population-regression-evidence-adapter.mjs'),adapterArgs);
 let adapter=null,gate={pass:false,errors:['Phase47 did not produce a readable report']},phase46Run=null,phase46=null;
 try{adapter=await readJson(adapterOut);gate=validateAdapter(adapter);if(adapterRun.status!==0||adapterRun.error){gate.pass=false;gate.errors.push('Phase47 process did not exit successfully');}}catch(e){gate={pass:false,errors:[String(e?.message||e)]};}
 const receipt={schemaVersion:1,status:null,sourceHashes,adapter:{exitCode:adapterRun.status,signal:adapterRun.signal,error:adapterRun.error,status:adapter?.status??null,gate,reportPath:adapterOut,reportSha256:adapter?await sha256(adapterOut):null},phase46:{invoked:false,exitCode:null,status:null,reportPath:phase46Out,reportSha256:null},safety:{phase46InvokedOnlyAfterAdapterReady:true,runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false}};
 if(!gate.pass){receipt.status='PHASE46_BLOCKED_ADAPTER_NOT_READY';await writeJson(receiptOut,receipt);console.log(JSON.stringify(receipt,null,2));process.exitCode=2;return;}
 await fs.rm(phase46Out,{force:true});
 const p46Args=['--input',adapterOut,'--out',phase46Out];
 phase46Run=runNode(sibling('phase46-population-causal-closure.mjs'),p46Args);
 try{phase46=await readJson(phase46Out);}catch(e){phase46={status:'REPORT_UNREADABLE',error:String(e?.message||e)};}
 receipt.phase46={invoked:true,exitCode:phase46Run.status,signal:phase46Run.signal,error:phase46Run.error,status:phase46.status??null,reportPath:phase46Out,reportSha256:await sha256(phase46Out).catch(()=>null),stdout:phase46Run.stdout.slice(-12000),stderr:phase46Run.stderr.slice(-12000)};
 const knownPhase46Statuses=['REPEATED_POPULATION_OWNER_PATH_CONFIRMED','POPULATION_CAUSAL_CANDIDATE','PARTIAL_UNVERIFIABLE','NO_POPULATION_CAUSAL_PATH_ESTABLISHED'];
 receipt.status=phase46.status==='REPEATED_POPULATION_OWNER_PATH_CONFIRMED'&&phase46Run.status===0?'PHASE46_CONFIRMED_PATH_REVIEW_REQUIRED':knownPhase46Statuses.includes(phase46.status)&&!phase46Run.error&&phase46Run.status!==null?'PHASE46_COMPLETED_REVIEW_REQUIRED':'PHASE46_EXECUTION_OR_EVIDENCE_FAILURE';
 await writeJson(receiptOut,receipt);console.log(JSON.stringify(receipt,null,2));process.exitCode=receipt.status==='PHASE46_EXECUTION_OR_EVIDENCE_FAILURE'?2:0;
}
main().catch(e=>{console.error(JSON.stringify({status:'PARTIAL_UNVERIFIABLE',error:String(e?.stack||e)},null,2));process.exitCode=2;});

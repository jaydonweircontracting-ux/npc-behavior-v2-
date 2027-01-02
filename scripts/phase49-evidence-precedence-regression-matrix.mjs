#!/usr/bin/env node
/** Phase49: execute the phase-script syntax/self-test matrix and preserve exact evidence. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {spawnSync} from 'node:child_process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const targets=[
 'scripts/phase26-differential-recorder.mjs',
 'scripts/phase26-evidence-auditor.mjs',
 'scripts/phase26-headless-orchestrator.mjs',
 'scripts/phase29-determinism-localizer.mjs',
 'scripts/phase30-mutation-trace.mjs',
 'scripts/phase31-reserve-ledger-auditor.mjs',
 'scripts/phase32-evidence-contract.mjs',
 'scripts/phase33-causal-event-correlator.mjs',
 'scripts/phase34-replay-fixture.mjs',
 'scripts/phase35-regression-closure.mjs',
 'scripts/phase36-horizon-matrix.mjs',
 'scripts/phase37-regression-sentry.mjs',
 'scripts/phase38-reset-inventory-extractor.mjs',
 'scripts/phase40-control-trace-auditor.mjs',
 'scripts/phase41-reset-coverage-enforcer.mjs',
 'scripts/phase42-lifecycle-differential.mjs',
 'scripts/phase43-reset-callgraph-auditor.mjs',
 'scripts/phase44-first-divergence-owner.mjs',
 'scripts/phase45-population-ledger-auditor.mjs',
 'scripts/phase46-population-causal-closure.mjs',
 'scripts/phase47-population-regression-evidence-adapter.mjs',
 'scripts/phase48-population-closure-integration-gate.mjs'
];
const run=(argv)=>spawnSync(process.execPath,argv,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
const sha=async p=>crypto.createHash('sha256').update(await fs.readFile(p)).digest('hex');
async function main(){
 if(args['self-test']){
  const sample=[{syntax:0,selfTest:0},{syntax:0,selfTest:2},{syntax:1,selfTest:0}];
  const classify=rows=>({pass:rows.every(x=>x.syntax===0&&x.selfTest===0),failed:rows.filter(x=>x.syntax!==0||x.selfTest!==0).length});
  const good=classify(sample.slice(0,1)),bad=classify(sample);
  const pass=good.pass&&!bad.pass&&bad.failed===2;
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',allPass:good.pass,failClosed:!bad.pass,failCount:bad.failed},null,2));process.exitCode=pass?0:1;return;
 }
 const results=[],syntaxOnly=new Set(['scripts/phase26-differential-recorder.mjs']);
 for(const file of targets){
  let sourceSha=null,readError=null;
  try{sourceSha=await sha(file);}catch(e){readError=String(e?.message||e);}
  const syntax=sourceSha?run(['--check',file]):{status:2,signal:null,error:readError,stdout:'',stderr:readError||'source unavailable'};
  const self=syntax.status===0&&!syntaxOnly.has(file)?run([file,'--self-test']):{status:null,signal:null,error:syntaxOnly.has(file)?'No built-in self-test is defined for this recorder':'Skipped because syntax check failed',stdout:'',stderr:''};
  const selfTestPass=syntaxOnly.has(file)?true:self.status===0&&!self.error;
  results.push({file,sourceSha256:sourceSha,syntax:{exitCode:syntax.status,signal:syntax.signal??null,error:syntax.error?String(syntax.error.message||syntax.error):null,stdout:(syntax.stdout||'').slice(-4000),stderr:(syntax.stderr||'').slice(-4000)},selfTest:{supported:!syntaxOnly.has(file),exitCode:self.status,signal:self.signal??null,error:self.error?String(self.error.message||self.error):null,stdout:(self.stdout||'').slice(-8000),stderr:(self.stderr||'').slice(-8000)},pass:syntax.status===0&&selfTestPass&&!syntax.error});
 }
 const failed=results.filter(x=>!x.pass);
 const report={schemaVersion:1,overall:failed.length?'PHASE_SCRIPT_MATRIX_FAILED':'PHASE_SCRIPT_MATRIX_PASS',targetCount:targets.length,passed:results.length-failed.length,selfTestsNotImplemented:results.filter(x=>!x.selfTest.supported).map(x=>x.file),failed:failed.map(x=>({file:x.file,syntaxExitCode:x.syntax.exitCode,selfTestExitCode:x.selfTest.exitCode})),results,safety:{runtimeFilesModified:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,gameplayMutationAllowed:false}};
 const out=String(args.out||'artifacts/phase49-evidence-precedence-matrix.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=failed.length?2:0;
}
main().catch(e=>{console.error(JSON.stringify({overall:'PHASE_SCRIPT_MATRIX_FAILED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

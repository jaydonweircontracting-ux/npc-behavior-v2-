#!/usr/bin/env node
/** Phase61: long-horizon evidence capture plan contract. Validates a plan; never launches simulations. */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const required=[1,30,365,3650];
function validate(plan){
 const p=obj(plan),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 const runs=arr(p.runs);
 add('all_required_horizons_planned',runs.length===8&&required.every(d=>runs.filter(r=>obj(r).days===d).length===2),{requiredHorizons:required,runCount:runs.length,plannedDays:runs.map(r=>obj(r).days)});
 add('matched_seed_pairs',required.every(d=>{const pair=runs.filter(r=>obj(r).days===d);return pair.length===2&&text(obj(pair[0]).seed)&&obj(pair[0]).seed===obj(pair[1]).seed&&text(obj(pair[0]).replicate)&&text(obj(pair[1]).replicate)&&obj(pair[0]).replicate!==obj(pair[1]).replicate;}),{pairSummary:required.map(d=>({days:d,runs:runs.filter(r=>obj(r).days===d).map(r=>({seed:obj(r).seed,replicate:obj(r).replicate}))}))});
 add('commands_and_artifact_paths_present',runs.every(r=>text(obj(r).command)&&text(obj(r).artifactPath)&&!obj(r).artifactPath.startsWith('/')&&!obj(r).artifactPath.split('/').some(x=>x==='..'||x==='.'||x==='')),{invalidRuns:runs.filter(r=>!text(obj(r).command)||!text(obj(r).artifactPath)||obj(r).artifactPath.startsWith('/')||obj(r).artifactPath.split('/').some(x=>x==='..'||x==='.'||x==='')).length});
 add('determinism_and_save_load_capture_enabled',p.capture?.fullStateSha256===true&&p.capture?.saveLoadDiff===true&&p.capture?.rngState===true&&p.capture?.schedulerState===true,{capture:p.capture??null});
 add('safety_limits_and_stop_conditions',text(p.maxWallMinutes)&&text(p.maxMemoryMb)&&arr(p.stopConditions).length>=3&&p.stopConditions.every(text),{maxWallMinutes:p.maxWallMinutes??null,maxMemoryMb:p.maxMemoryMb??null,stopConditions:p.stopConditions??null});
 add('no_automatic_runtime_or_git_mutation',p.executeRuns!==true&&p.applyPatch!==true&&p.commit!==true&&p.deploy!==true,{executeRuns:p.executeRuns===true,applyPatch:p.applyPatch===true,commit:p.commit===true,deploy:p.deploy===true});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'LONG_HORIZON_CAPTURE_PLAN_VALID':'LONG_HORIZON_CAPTURE_PLAN_REJECTED',checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{planValidationOnly:true,simulationLaunchAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,deployAllowed:false}};
}
function selfTest(){
 const runs=required.flatMap(days=>['replicate-A','replicate-B'].map(replicate=>({days,seed:'fixed-seed-73421',replicate,command:'node local-runner.mjs --days '+days,artifactPath:'artifacts/horizon-'+days+'-'+replicate+'.json'})));
 const plan={runs,capture:{fullStateSha256:true,saveLoadDiff:true,rngState:true,schedulerState:true},maxWallMinutes:'180',maxMemoryMb:'8192',stopConditions:['state divergence','memory limit exceeded','population accounting mismatch'],executeRuns:false,applyPatch:false,commit:false,deploy:false};
 const good=validate(plan),missing=validate({...plan,runs:runs.slice(1)}),seed=validate({...plan,runs:runs.map((r,i)=>i===1?{...r,seed:'different-seed'}:r)}),unsafe=validate({...plan,executeRuns:true});
 const pass=good.status==='LONG_HORIZON_CAPTURE_PLAN_VALID'&&[missing,seed,unsafe].every(x=>x.status==='LONG_HORIZON_CAPTURE_PLAN_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingRun:missing.status,unmatchedSeed:seed.status,executionEnabled:unsafe.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 if(!args.plan){console.error('Usage: node scripts/phase61-long-horizon-capture-plan.mjs --plan <capture-plan.json> [--out <report.json>]');process.exitCode=2;return;}
 const plan=JSON.parse(await fs.readFile(String(args.plan),'utf8')),report=validate(plan),out=String(args.out||'artifacts/phase61-long-horizon-capture-plan.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='LONG_HORIZON_CAPTURE_PLAN_VALID'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'LONG_HORIZON_CAPTURE_PLAN_REJECTED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

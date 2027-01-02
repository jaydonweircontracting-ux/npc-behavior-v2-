#!/usr/bin/env node
/** Phase79: audit longitudinal repair stability from independently collected monitoring windows. Read-only; runs no simulation. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url)),REPO_ROOT=path.resolve(SCRIPT_DIR,'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const finite=v=>typeof v==='number'&&Number.isFinite(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8')),repoPath=v=>path.isAbsolute(v)?v:path.resolve(REPO_ROOT,v);
const requiredHorizons=['short','medium','long'];
function evaluate({phase78,monitoring,hashes}){
 const p=obj(phase78),m=obj(monitoring),windows=arr(m.windows),checks={},findings=[],metrics={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('independent_reproduction_confirmed',p.status==='INDEPENDENT_REPRODUCTION_CONFIRMED'&&obj(p.authority).independentEvidenceAuditOnly===true,{status:p.status??null});
 add('monitoring_binds_exact_phase78_report',m.phase78AuditSha256===hashes.phase78,{recorded:m.phase78AuditSha256??null,actual:hashes.phase78});
 add('monitoring_campaign_identity',text(m.campaignId)&&text(m.startedAt)&&text(m.completedAt)&&text(m.collector)&&text(m.environment),{campaignId:m.campaignId??null,startedAt:m.startedAt??null,completedAt:m.completedAt??null,collector:m.collector??null,environment:m.environment??null});
 const start=Date.parse(m.startedAt),end=Date.parse(m.completedAt);
 add('monitoring_time_window_valid',Number.isFinite(start)&&Number.isFinite(end)&&end>start,{startedAt:m.startedAt??null,completedAt:m.completedAt??null});
 const horizonIds=windows.map(w=>obj(w).horizon);
 add('required_horizons_present_once',requiredHorizons.every(h=>horizonIds.filter(x=>x===h).length===1)&&windows.length===3,{required:requiredHorizons,received:horizonIds});
 const phase78Commit=p.checkout?.commitSha,phase78Runtime=p.checkout?.runtimeSha256;
 let lastTick=-1;
 for(const w0 of windows){
  const w=obj(w0),h=w.horizon,id=String(h??'unknown'),d=obj(w.determinism),pop=obj(w.population),save=obj(w.saveLoad),health=obj(w.runtimeHealth),performance=obj(w.performance),evidence=obj(w.evidence);
  const prefix='window_'+id+'_';
  const ok=requiredHorizons.includes(h);
  add(prefix+'duration_and_order',ok&&finite(w.elapsedDays)&&w.elapsedDays>0&&finite(w.startTick)&&finite(w.endTick)&&w.endTick>w.startTick&&w.startTick>=lastTick,{elapsedDays:w.elapsedDays??null,startTick:w.startTick??null,endTick:w.endTick??null});
  if(finite(w.endTick))lastTick=w.endTick;
  add(prefix+'same_repaired_build_identity',w.commitSha===phase78Commit&&w.runtimeSha256===phase78Runtime&&text(w.buildId),{commitSha:w.commitSha??null,expectedCommitSha:phase78Commit??null,runtimeSha256:w.runtimeSha256??null,expectedRuntimeSha256:phase78Runtime??null,buildId:w.buildId??null});
  add(prefix+'determinism',d.verified===true&&hash(d.initialStateSha256)&&hash(d.finalStateSha256)&&hash(d.replayStateSha256)&&d.finalStateSha256===d.replayStateSha256&&finite(d.mismatchCount)&&d.mismatchCount===0,{verified:d.verified??false,mismatchCount:d.mismatchCount??null,finalStateSha256:d.finalStateSha256??null,replayStateSha256:d.replayStateSha256??null});
  add(prefix+'population_and_survival',finite(pop.initialPopulation)&&pop.initialPopulation>=0&&finite(pop.finalPopulation)&&pop.finalPopulation>=0&&finite(pop.births)&&pop.births>=0&&finite(pop.deaths)&&pop.deaths>=0&&finite(pop.extinctions)&&pop.extinctions>=0&&pop.extinctions<=pop.deaths&&finite(pop.unexplainedPopulationDelta)&&pop.unexplainedPopulationDelta===0,{initialPopulation:pop.initialPopulation??null,finalPopulation:pop.finalPopulation??null,births:pop.births??null,deaths:pop.deaths??null,extinctions:pop.extinctions??null,unexplainedPopulationDelta:pop.unexplainedPopulationDelta??null});
  add(prefix+'save_load_equivalence',save.verified===true&&hash(save.beforeSha256)&&hash(save.afterLoadSha256)&&save.beforeSha256===save.afterLoadSha256&&finite(save.stateDiffCount)&&save.stateDiffCount===0,{verified:save.verified??false,beforeSha256:save.beforeSha256??null,afterLoadSha256:save.afterLoadSha256??null,stateDiffCount:save.stateDiffCount??null});
  add(prefix+'runtime_health',Array.isArray(health.pageErrors)&&health.pageErrors.length===0&&Array.isArray(health.unhandledRejections)&&health.unhandledRejections.length===0&&finite(health.crashCount)&&health.crashCount===0,{pageErrors:health.pageErrors??null,unhandledRejections:health.unhandledRejections??null,crashCount:health.crashCount??null});
  add(prefix+'performance_budget',finite(performance.elapsedMs)&&performance.elapsedMs>0&&finite(performance.p95TickMs)&&performance.p95TickMs>0&&finite(performance.maxTickMs)&&performance.maxTickMs>=performance.p95TickMs&&finite(performance.budgetP95TickMs)&&performance.budgetP95TickMs>0&&performance.p95TickMs<=performance.budgetP95TickMs,{elapsedMs:performance.elapsedMs??null,p95TickMs:performance.p95TickMs??null,maxTickMs:performance.maxTickMs??null,budgetP95TickMs:performance.budgetP95TickMs??null});
  add(prefix+'evidence_provenance',hash(evidence.artifactIndexSha256)&&hash(evidence.commandLogSha256)&&hash(evidence.metricsSha256)&&text(evidence.sourceRunId),{artifactIndexSha256:evidence.artifactIndexSha256??null,commandLogSha256:evidence.commandLogSha256??null,metricsSha256:evidence.metricsSha256??null,sourceRunId:evidence.sourceRunId??null});
  metrics[id]={elapsedDays:w.elapsedDays??null,initialPopulation:pop.initialPopulation??null,finalPopulation:pop.finalPopulation??null,births:pop.births??null,deaths:pop.deaths??null,p95TickMs:performance.p95TickMs??null,budgetP95TickMs:performance.budgetP95TickMs??null,determinismMismatchCount:d.mismatchCount??null,saveLoadDiffCount:save.stateDiffCount??null};
 }
 const allRuntimeHashes=windows.map(w=>obj(w).runtimeSha256);
 add('runtime_hash_stable_across_horizons',allRuntimeHashes.length===3&&allRuntimeHashes.every(x=>x===phase78Runtime),{expected:phase78Runtime??null,observed:allRuntimeHashes});
 add('monitoring_provenance',hash(m.environmentLockSha256)&&hash(m.monitoringPlanSha256)&&hash(m.rawBundleSha256)&&text(m.nodeVersion)&&text(m.platform),{environmentLockSha256:m.environmentLockSha256??null,monitoringPlanSha256:m.monitoringPlanSha256??null,rawBundleSha256:m.rawBundleSha256??null,nodeVersion:m.nodeVersion??null,platform:m.platform??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'REPAIR_LONG_HORIZON_STABILITY_CONFIRMED':'REPAIR_LONG_HORIZON_STABILITY_REJECTED',sourceHashes:{phase78AuditSha256:hashes.phase78,monitoringReportSha256:hashes.monitoring},campaign:{campaignId:m.campaignId??null,startedAt:m.startedAt??null,completedAt:m.completedAt??null,collector:m.collector??null,environment:m.environment??null,repairCommitSha:phase78.checkout?.commitSha??null,runtimeSha256:phase78.checkout?.runtimeSha256??null,buildId:windows[0]?.buildId??null},horizonMetrics:metrics,checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{longHorizonEvidenceAuditOnly:true,simulationExecutedByAuditor:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false},interpretation:pass?'The supplied short, medium and long monitoring windows satisfy the determinism, population accounting, save/load, runtime-health, performance and provenance gates. This audits supplied evidence; it does not independently rerun the simulation.':'Long-horizon stability is not established. At least one horizon is missing, inconsistent, unhealthy, over budget or lacks verifiable provenance. Preserve the repair as unaccepted and investigate the failed checks.'};
}
async function selfTest(){
 const phase78={status:'INDEPENDENT_REPRODUCTION_CONFIRMED',authority:{independentEvidenceAuditOnly:true},checkout:{commitSha:'repair-commit',runtimeSha256:'1'.repeat(64)}};
 const windows=requiredHorizons.map((h,i)=>({horizon:h,elapsedDays:[1,30,365][i],startTick:i*100,endTick:(i+1)*100,commitSha:'repair-commit',runtimeSha256:'1'.repeat(64),buildId:'build-repair',determinism:{verified:true,initialStateSha256:'2'.repeat(64),finalStateSha256:'3'.repeat(64),replayStateSha256:'3'.repeat(64),mismatchCount:0},population:{initialPopulation:10,finalPopulation:10,births:2,deaths:2,extinctions:0,unexplainedPopulationDelta:0},saveLoad:{verified:true,beforeSha256:'4'.repeat(64),afterLoadSha256:'4'.repeat(64),stateDiffCount:0},runtimeHealth:{pageErrors:[],unhandledRejections:[],crashCount:0},performance:{elapsedMs:1000,p95TickMs:10,maxTickMs:20,budgetP95TickMs:15},evidence:{artifactIndexSha256:'5'.repeat(64),commandLogSha256:'6'.repeat(64),metricsSha256:'7'.repeat(64),sourceRunId:'run-'+h}}));
 const monitoring={phase78AuditSha256:'8'.repeat(64),campaignId:'campaign-79',startedAt:'2027-01-01T00:00:00Z',completedAt:'2027-01-02T00:00:00Z',collector:'independent-monitor',environment:'clean-runner',windows,environmentLockSha256:'9'.repeat(64),monitoringPlanSha256:'a'.repeat(64),rawBundleSha256:'b'.repeat(64),nodeVersion:'v22',platform:'win32'};
 const hashes={phase78:'8'.repeat(64),monitoring:'c'.repeat(64)},args={phase78,monitoring,hashes};
 const good=evaluate(args),missing=evaluate({...args,monitoring:{...monitoring,windows:windows.slice(0,2)}}),nondeterministic=evaluate({...args,monitoring:{...monitoring,windows:windows.map((w,i)=>i===2?{...w,determinism:{...w.determinism,mismatchCount:1}}:w)}}),overBudget=evaluate({...args,monitoring:{...monitoring,windows:windows.map((w,i)=>i===1?{...w,performance:{...w.performance,p95TickMs:30}}:w)}}),population=evaluate({...args,monitoring:{...monitoring,windows:windows.map((w,i)=>i===0?{...w,population:{...w.population,unexplainedPopulationDelta:1}}:w)}}),badSave=evaluate({...args,monitoring:{...monitoring,windows:windows.map((w,i)=>i===1?{...w,saveLoad:{...w.saveLoad,stateDiffCount:2}}:w)}});
 const pass=good.status==='REPAIR_LONG_HORIZON_STABILITY_CONFIRMED'&&[missing,nondeterministic,overBudget,population,badSave].every(x=>x.status==='REPAIR_LONG_HORIZON_STABILITY_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingHorizon:missing.status,determinismFailure:nondeterministic.status,performanceFailure:overBudget.status,populationAccountingFailure:population.status,saveLoadFailure:badSave.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const requiredArgs=['phase78-audit','monitoring','out'],missing=requiredArgs.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase79-repair-outcome-monitor.mjs --phase78-audit artifacts/phase78/reproduction-audit.json --monitoring artifacts/phase79/long-horizon-monitoring.json --out artifacts/phase79/stability-audit.json');process.exitCode=2;return;}
 const files={phase78:repoPath(String(args['phase78-audit'])),monitoring:repoPath(String(args.monitoring))};
 const [phase78,monitoring]=await Promise.all([read(files.phase78),read(files.monitoring)]);
 const hashes={phase78:sha(await fs.readFile(files.phase78)),monitoring:sha(await fs.readFile(files.monitoring))};
 const report=evaluate({phase78,monitoring,hashes}),out=repoPath(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='REPAIR_LONG_HORIZON_STABILITY_CONFIRMED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'REPAIR_LONG_HORIZON_STABILITY_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

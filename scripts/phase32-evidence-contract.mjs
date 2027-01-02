#!/usr/bin/env node
/**
 * Phase 32 evidence contract validator.
 * Validates determinism A/B snapshots and reserve-writer telemetry before causal triage.
 * It does not capture browser state itself; Muse supplies the artifact from the served build.
 */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((a,v,i,x)=>{if(v.startsWith('--'))a.push([v.slice(2),x[i+1]&&!x[i+1].startsWith('--')?x[++i]:true]);return a},[]));
const rows=v=>Array.isArray(v)?v:v&&typeof v==='object'?Object.values(v):[];
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function diffPaths(a,b){
 const out=[];function walk(x,y,p){
  if(same(x,y))return;
  if(x&&y&&typeof x==='object'&&typeof y==='object'&&!Array.isArray(x)&&!Array.isArray(y)){
   for(const k of [...new Set([...Object.keys(x),...Object.keys(y)])].sort())walk(x[k],y[k],p?p+'.'+k:k);return;
  }
  if(Array.isArray(x)&&Array.isArray(y)){for(let i=0;i<Math.max(x.length,y.length);i++)walk(x[i],y[i],p+'['+i+']');return;}
  out.push({path:p||'<root>',before:x===undefined?'__MISSING__':x,after:y===undefined?'__MISSING__':y});
 }walk(a,b,'');return out;
}
function validateSnapshots(d){
 const a=d?.determinism?.runA||d?.runA,b=d?.determinism?.runB||d?.runB;
 const errors=[];
 if(!a||!b)errors.push('runA and runB snapshots are both required');
 for(const [label,r] of [['runA',a],['runB',b]])if(r){
  for(const k of ['hash','state','seed','build','simulationMinutes'])if(r[k]===undefined||r[k]===null)errors.push(label+'.'+k+' missing');
  if(!r.state||typeof r.state!=='object')errors.push(label+'.state must be object/array');
 }
 if(a&&b){
  for(const k of ['seed','build','simulationMinutes'])if(a[k]!==undefined&&b[k]!==undefined&&String(a[k])!==String(b[k]))errors.push('A/B mismatch: '+k);
  if(a.seed!==undefined&&d.seed!==undefined&&String(a.seed)!==String(d.seed))errors.push('runA seed differs from artifact seed');
  if(a.build!==undefined&&d.build!==undefined&&String(a.build)!==String(d.build))errors.push('runA build differs from artifact build');
 }
 const paths=a?.state&&b?.state?diffPaths(a.state,b.state):[];
 const events=rows(d?.determinism?.mutationEvents||d?.mutationEvents);
 const first=events.filter(e=>e.run==='A'||e.run==='B').sort((x,y)=>Number(x.minute)-Number(y.minute)||Number(x.sequence)-Number(y.sequence))[0]||null;
 const identityMismatch=errors.some(e=>/A\/B mismatch: (seed|build|simulationMinutes)/.test(e));
 return{status:identityMismatch?'IDENTITY_REJECTED':paths.length?'DIVERGED':errors.length?'INCOMPLETE':'IDENTICAL',errors,runA:a?{hash:a.hash,seed:a.seed,build:a.build,simulationMinutes:a.simulationMinutes}:null,runB:b?{hash:b.hash,seed:b.seed,build:b.build,simulationMinutes:b.simulationMinutes}:null,changedPathCount:paths.length,changedPaths:paths.slice(0,1000),truncated:paths.length>1000,firstCapturedMutation:first,mutationEventCount:events.length,hashesEqual:!!a&&!!b&&String(a.hash)===String(b.hash)};
}
function validateReserve(d){
 const inventory=rows(d?.reserve?.writerInventory||d?.writerInventory),events=rows(d?.reserve?.events||d?.events);
 const errors=[],required=['sequence','minute','item','delta','before','after','reason','callsite'];
 const uncovered=inventory.filter(w=>w.instrumented!==true);
 const missing=events.map((e,i)=>({index:i,missing:required.filter(k=>e[k]===undefined||e[k]===null||e[k]==='')})).filter(x=>x.missing.length);
 const seqs=events.map(e=>Number(e.sequence));
 if(!inventory.length)errors.push('writerInventory missing; static write coverage is unproven');
 if(!events.length)errors.push('reserve mutation events missing');
 if(!d?.reserve?.initialBalances&&!d?.initialBalances)errors.push('initialBalances missing');
 if(!d?.reserve?.finalBalances&&!d?.finalBalances)errors.push('finalBalances missing');
 if(uncovered.length)errors.push('un-instrumented stockpile writers: '+uncovered.map(x=>x.symbol||x.callsite||x.path||'unknown').join(', '));
 if(missing.length)errors.push('events missing required fields: '+missing.length);
 for(let i=1;i<seqs.length;i++)if(!Number.isFinite(seqs[i])||seqs[i]<=seqs[i-1])errors.push('event sequence is not strictly increasing at index '+i);
 const sourceCounts={};for(const e of events){const k=String(e.reason||'UNSPECIFIED');sourceCounts[k]=(sourceCounts[k]||0)+1;}
 return{status:errors.length?'INCOMPLETE':'READY_FOR_PHASE31_AUDIT',errors,writerCount:inventory.length,instrumentedWriterCount:inventory.length-uncovered.length,uncoveredWriters:uncovered,eventCount:events.length,missingEventFieldCount:missing.length,reasonCounts:sourceCounts,requiredEventFields:required};
}
function validate(d){
 const determinism=validateSnapshots(d),reserve=validateReserve(d);
 return{schemaVersion:1,overall:determinism.status==='IDENTICAL'&&reserve.status==='READY_FOR_PHASE31_AUDIT'?'CAPTURE_COMPLETE':'PARTIAL_UNVERIFIABLE',determinism,reserve,
  commanderSequence:[
   'Run same served build, seed and exact simulation-minute horizon twice from clean reset.',
   'Capture canonical full-state snapshots, hash, build identity and seed for each run.',
   'Capture mutation events at the earliest divergent minute; include before/after, callsite, phase, actor, RNG stream and scheduler sequence.',
   'Instrument every communal reserve writer; attach static writer inventory with instrumented=true only after each callsite emits ledger events.',
   'Pass reserve.events and initial/final balances through Phase31 auditor.',
   'Run Phase29 localizer, then Phase30 mutation trace. Repair only the earliest proven causal edge.'
  ]};
}
function selfTest(){
 const clone=value=>JSON.parse(JSON.stringify(value));
 const snap={people:[{id:1,food:3}],rng:{food:8},clock:{minute:60}};
 const snapA=clone(snap),snapB=clone(snap);
 const good={build:1164,seed:42,determinism:{runA:{hash:'h',state:snapA,seed:42,build:1164,simulationMinutes:60},runB:{hash:'h',state:snapB,seed:42,build:1164,simulationMinutes:60},mutationEvents:[]},reserve:{writerInventory:[{symbol:'childMeal',instrumented:true}],initialBalances:{Berries:2},finalBalances:{Berries:1},events:[{sequence:1,minute:60,item:'Berries',delta:-1,before:2,after:1,reason:'childReserveFood',callsite:'childMeal'}]}};
 const bad=clone(good);bad.determinism.runB.state.people[0].food=2;bad.reserve.writerInventory[0].instrumented=false;
 const fixtureIsolation=good.determinism.runA.state!==good.determinism.runB.state&&good.determinism.runA.state.people!==good.determinism.runB.state.people;
 const a=validate(good),b=validate(bad),missing=validate({});
 const divergenceWithMissing=clone(bad);delete divergenceWithMissing.determinism.runB.hash;const divergenceWithMissingResult=validate(divergenceWithMissing);
 const pass=fixtureIsolation&&a.overall==='CAPTURE_COMPLETE'&&a.determinism.changedPathCount===0&&b.determinism.status==='DIVERGED'&&b.determinism.changedPaths[0].path==='people[0].food'&&b.reserve.status==='INCOMPLETE'&&missing.overall==='PARTIAL_UNVERIFIABLE'&&divergenceWithMissingResult.determinism.status==='DIVERGED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',fixtureIsolation,complete:a.overall,divergentPath:b.determinism.changedPaths[0]?.path,uncoveredWriter:b.reserve.uncoveredWriters.length,missing:missing.overall,divergenceWithMissing:divergenceWithMissingResult.determinism.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase32-evidence-contract.mjs --input artifacts/phase32-capture.json [--out artifacts/phase32-validation.json]');process.exitCode=2}
else{
 try{const d=JSON.parse(await fs.readFile(String(args.input),'utf8')),result=validate(d),out=String(args.out||'artifacts/phase32-validation.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));process.exitCode=result.overall==='CAPTURE_COMPLETE'?0:2}
 catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2}
}

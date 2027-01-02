#!/usr/bin/env node
/**
 * Phase 30: deterministic mutation trace + reserve-cliff analyzer.
 *
 * This is an evidence organizer, not a source-code oracle. It never guesses a
 * writer from a field name: source-writer attribution requires explicit
 * sourceMap entries (file/line/symbol) or mutationEvents captured at runtime.
 * Missing evidence remains NEEDS_EVIDENCE / NOT_RUN.
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((a,v,i,x)=>{if(v.startsWith('--'))a.push([v.slice(2),x[i+1]&&!x[i+1].startsWith('--')?x[++i]:true]);return a},[]));
const read=async p=>{try{return{value:JSON.parse(await fs.readFile(String(p),'utf8')),status:'READ'}}catch(e){return{value:null,status:e?.code==='ENOENT'?'MISSING':'INVALID',error:String(e?.message||e)}}};
const arr=v=>Array.isArray(v)?v:[];
const str=v=>v===undefined||v===null?'':String(v);
function classifyPath(path){
 const p=str(path).toLowerCase();
 const groups=[
  ['RNG',['rng','random','seed','prng','streamstate']],
  ['SCHEDULING',['clock','minute','day','schedule','interval','accum','nextsplit','cohort','queue','dueat','lastat']],
  ['SERIALIZATION',['save','load','serialize','deserialize','snapshot','fingerprint','hash','cache']],
  ['NPC_STATE',['people[','people.','population[','population.','npcs[','npcs.','food','water','energy','hp','inventory','relationship','pregnan','age']],
  ['WORLD_STATE',['weather','terrain','animal','plant','crop','tree','bush','stockpile','reserve','fire','hut','house','world']]
 ];
 for(const [group,needles] of groups)if(needles.some(n=>p.includes(n)))return group;
 return 'UNCLASSIFIED';
}
function trace(localization,evidence){
 const changed=arr(localization?.changedPaths),sourceMap=arr(evidence?.sourceMap),events=arr(evidence?.mutationEvents);
 const fields=changed.map(c=>{
  const path=str(c.path),writers=sourceMap.filter(w=>w.path===path||w.pathPrefix&&path.startsWith(w.pathPrefix));
  const mutations=events.filter(e=>e.path===path||e.pathPrefix&&path.startsWith(e.pathPrefix));
  return{path,category:classifyPath(path),before:c.before,after:c.after,
   writers:writers.map(w=>({file:w.file||null,line:w.line||null,symbol:w.symbol||null,operation:w.operation||null})),
   mutations:mutations.map(e=>({minute:e.minute??null,phase:e.phase||null,actor:e.actor??null,operation:e.operation||null,delta:e.delta??null,rngStream:e.rngStream||null,callsite:e.callsite||null,sequence:e.sequence??null}))};
 });
 const unresolved=fields.filter(f=>!f.writers.length&&!f.mutations.length);
 const categories=[...new Set(fields.map(f=>f.category))];
 const rng=fields.filter(f=>f.category==='RNG'),schedule=fields.filter(f=>f.category==='SCHEDULING'),serialization=fields.filter(f=>f.category==='SERIALIZATION');
 const order=arr(evidence?.phaseOrder),rngCalls=arr(evidence?.rngCalls),saveEvents=arr(evidence?.serializationEvents);
 return{status:changed.length?(unresolved.length?'PARTIAL_TRACE':'TRACE_MAPPED'):'NO_DIVERGENCE_PATHS',
  sourceLocalizationStatus:localization?.overall||'UNKNOWN',changedPathCount:changed.length,
  categories,fields,unresolvedPaths:unresolved.map(f=>f.path),
  causalEvidence:{phaseOrder:order,rngCalls,serializationEvents:saveEvents},
  nextChecks:[
   ...rng.map(f=>'Compare RNG stream/call count before first mutation: '+f.path),
   ...schedule.map(f=>'Compare due-time, cohort order and split boundary: '+f.path),
   ...serialization.map(f=>'Compare pre-save state vs loaded state and omitted/transient fields: '+f.path),
   ...unresolved.map(f=>'Find all writers/readers for exact path and add sourceMap/mutationEvents: '+f.path)
  ],
  repairRule:'Repair the earliest proven divergence at its writer or ordering boundary. Do not patch downstream symptoms, consume extra RNG, change scheduler cadence, or alter serialization until the first causal edge is evidenced.',
  limits:{sourceWriterInferred:false,missingSourceMapMeansUnresolved:true}
 };
}
function reserveAnalysis(run,sourceEvidence){
 const summary=run?.summary||run?.probes?.year1?.summary||run?.probes?.year1||run?.probes?.year10?.summary||run?.probes?.year10||run?.probes?.year100?.summary||run?.probes?.year100||run||{},min=Number(summary.reserveMin??run?.reserveMin),end=Number(summary.reserveUnits??summary.endReserve??summary.stockpileReserve??run?.endReserve??run?.reserveUnits);
 const traceRows=arr(sourceEvidence?.reserveEvents||run?.reserveTrace||summary?.reserveTrace);
 const economy=summary.foodEconomy||run?.foodEconomy||{};
 const farm=summary.farm||run?.farm||{};
 const minValid=Number.isFinite(min),endValid=Number.isFinite(end);
 const consumers=arr(sourceEvidence?.reserveWriters);
 const sampleCoverage=sourceEvidence?.reserveSampling||null;
 return{status:minValid&&endValid?(min===0&&end>0?'CLIFF_RECOVERED':min<end?'DRAWDOWN_RECOVERED':'NO_CLIFF_OBSERVED'):'INCOMPLETE',
  reserveMin:minValid?min:null,endReserve:endValid?end:null,recovered:minValid&&endValid?end-min:null,
  reserveEvents:traceRows,foodEconomy:economy,farm,
  verifiedCodeMechanisms:[
   {mechanism:'Reserve metric is sampled, not write-instrumented',evidence:'index.html:109',effect:'yearfastStockpileReserveUnits updates reserveMin only when this helper is called; min=0 proves a sampled zero, but does not prove every transient trough was sampled.'},
   {mechanism:'Child reserve meals consume one unit per eligible child service',evidence:'index.html:169 and :855',effect:'Every successful child reserve meal subtracts one Berries/Bread/Meat unit before hunger drain; cohorts can multiply demand.'},
   {mechanism:'Surplus forage has hysteresis, not a protected floor',evidence:'index.html:243-295',effect:'The hold stops surplus collection at >=800 and resumes only at <=600; it does not prevent consumers or other systems from drawing reserve below 600.'},
   {mechanism:'Farm production replenishes intermittently',evidence:'index.html:152-160 and :928',effect:'Production is due on a 360-minute cadence, harvests at most 12 ripe crops per pass, then converts Wheat to Bread; recovery later in the run can make end reserve high after a zero trough.'},
   {mechanism:'Post-latch harvest only runs below a separate threshold',evidence:'index.html:531',effect:'A reserve harvest attempt is invoked when reserveBefore<240, so it is a late recovery path rather than a hard reserve floor.'},
   {mechanism:'Market restock can transfer communal food out',evidence:'index.html:2649-2652',effect:'Bread/Berries above three units can be moved into merchantShop stock; include this sink in the ledger if its caller is active during yearfast.'},
   {mechanism:'Adult GOAP deferral is gated, not a reserve lock',evidence:'index.html:146 and :8847',effect:'The adult planner bypass applies only above 600 and after farm audit days>0; it does not stop child meals, market transfer, or other stockpile writers.'}
  ],
  interpretation:minValid&&endValid&&min===0&&end>0?'The run sampled an empty communal reserve at least once, then replenished it before completion. End reserve cannot invalidate the cliff. Current code evidence identifies plausible sinks and delayed replenishment, but does not prove which sink caused the #1158 trough without timestamped per-writer deltas.':'Do not infer a reserve cliff cause without per-writer deltas and sampled timeline.',
  requiredNextInstrumentation:[
   'Wrap every write to stockpile.Berries/Bread/Meat in one reserveDelta(reason, item, signedUnits, actor, gameMinute, phase) ledger; record before/after and sequence.',
   'Record reserve sample at every ledger write and before/after each service cohort; preserve minimum and first-zero event.',
   'Attribute sinks separately: childReserveFood, adult bulk meal, GOAP consume, market restock, reproduction/birth gate if it mutates stock, spoilage/decay, save/load.',
   'Record farm harvest/bake deposits and berry surplus deposits with the same sequence clock.',
   'Gate acceptance on reserve never reaching zero (or a deliberately approved floor), no unexplained negative delta, and exact end-reserve reconciliation: start + deposits - withdrawals = end.'
  ],
  evidence:{sampleCoverage,consumerWriterCount:consumers.length,foodEconomyKeys:Object.keys(economy),farmKeys:Object.keys(farm)}
 };
}
function selfTest(){
 const loc={overall:'FAIL',changedPaths:[{path:'people[0].food',before:7,after:6},{path:'rng.streams.food',before:4,after:5},{path:'clock.nextSplit',before:20,after:30},{path:'save.snapshot.people',before:1,after:2}]};
 const ev={sourceMap:[{path:'people[0].food',file:'index.html',line:10,symbol:'eatMeal',operation:'decrement'}],mutationEvents:[{path:'rng.streams.food',minute:20,rngStream:'food',callsite:'chooseMeal'}],phaseOrder:['needs','brain'],serializationEvents:[{phase:'save',field:'people'}]};
 const t=trace(loc,ev);
 const r=reserveAnalysis({summary:{reserveMin:0,reserveUnits:2122,foodEconomy:{eatenUnits:50}}},{reserveEvents:[{minute:10,delta:-1,reason:'childReserveFood'}]});
 const pass=t.status==='PARTIAL_TRACE'&&t.fields[0].writers[0].symbol==='eatMeal'&&t.fields[1].mutations[0].rngStream==='food'&&t.categories.includes('SCHEDULING')&&t.categories.includes('SERIALIZATION')&&r.status==='CLIFF_RECOVERED'&&r.recovered===2122&&r.requiredNextInstrumentation.length>=5&&classifyPath('weather.wind')==='WORLD_STATE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',traceStatus:t.status,unresolved:t.unresolvedPaths,reserveStatus:r.status,recovered:r.recovered,sourceWriterInferred:t.limits.sourceWriterInferred},null,2));
 process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else{
 if(!args.localization||!args.run){console.error('Usage: node scripts/phase30-mutation-trace.mjs --localization <phase29.json> --run <year-skip-report.json> [--evidence <trace-evidence.json>] [--out <phase30.json>]');process.exitCode=2}
 else{
  const l=await read(args.localization),r=await read(args.run),e=args.evidence?await read(args.evidence):{value:{},status:'NOT_SUPPLIED'};
  const result={schemaVersion:1,createdAt:new Date().toISOString(),mutationTrace:trace(l.value||{},e.value||{}),reserve:reserveAnalysis(r.value||{},e.value||{})};
  result.inputs={localization:l.status,run:r.status,evidence:e.status};
  if(l.status!=='READ'||r.status!=='READ'||(args.evidence&&e.status!=='READ'))result.overall='PARTIAL_UNVERIFIABLE';
  else result.overall=result.mutationTrace.status==='TRACE_MAPPED'?'TRACE_MAPPED':'PARTIAL_UNVERIFIABLE';
  const out=String(args.out||'artifacts/phase30-mutation-reserve-report.json'),parent=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';
  await fs.mkdir(parent,{recursive:true});await fs.writeFile(out,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));console.log('PHASE30_FILE='+out);
  process.exitCode=result.overall==='TRACE_MAPPED'&&result.reserve.status!=='INCOMPLETE'?0:2;
 }
}

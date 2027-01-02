#!/usr/bin/env node
/** Phase45: reconcile population membership with birth/death/removal ledgers across runs. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const num=v=>Number.isFinite(Number(v))?Number(v):null;
function reconcile(run){
 const events=arr(run.populationEvents),initial=new Set(arr(run.initialPeople).map(x=>String(x.id))),final=new Set(arr(run.finalPeople).filter(x=>!x.dead).map(x=>String(x.id)));
 const births=new Set(),deaths=new Set(),removals=new Map(),arrivals=new Set(),departures=new Set(),errors=[],ordered=[...events].sort((a,b)=>Number(a.sequence)-Number(b.sequence));
 for(const e of ordered){
  const id=String(e.personId??'');
  if(!id){errors.push({sequence:e.sequence,kind:'MISSING_PERSON_ID',event:e.type});continue;}
  if(e.type==='birth'){if(births.has(id))errors.push({personId:id,kind:'DUPLICATE_BIRTH'});births.add(id);}
  else if(e.type==='death'){if(deaths.has(id))errors.push({personId:id,kind:'DUPLICATE_DEATH'});deaths.add(id);}
  else if(e.type==='remove'){if(removals.has(id))errors.push({personId:id,kind:'DUPLICATE_REMOVE'});removals.set(id,e);}
  else if(e.type==='arrival')arrivals.add(id);
  else if(e.type==='departure')departures.add(id);
 }
 const terminalCollisions=[...deaths].filter(id=>removals.has(id)||departures.has(id)).map(personId=>({personId,death:true,remove:removals.has(personId),departure:departures.has(personId)}));
 const unexplainedMissing=[...initial].filter(id=>!final.has(id)&&!deaths.has(id)&&!removals.has(id)&&!departures.has(id));
 const deadStillAlive=[...deaths].filter(id=>final.has(id));
 const removedStillAlive=[...removals.keys()].filter(id=>final.has(id));
 const orphanDeaths=[...deaths].filter(id=>!initial.has(id)&&!births.has(id)&&!arrivals.has(id));
 const unexplainedFinal=[...final].filter(id=>!initial.has(id)&&!births.has(id)&&!arrivals.has(id));
 const expected=initial.size+births.size+arrivals.size-deaths.size-departures.size-removals.size;
 const countDelta=final.size-expected;
 const pruningCandidates=[...removals].map(([personId,e])=>({personId,reason:e.reason??null,caller:e.caller??null,ownerFunction:e.ownerFunction??null,minute:e.minute??null,sequence:e.sequence??null}));
 const status=errors.length||terminalCollisions.length||unexplainedMissing.length||deadStillAlive.length||removedStillAlive.length||orphanDeaths.length||unexplainedFinal.length||countDelta!==0?'POPULATION_LEDGER_MISMATCH':'POPULATION_LEDGER_RECONCILED';
 return{status,counts:{initial:initial.size,births:births.size,deaths:deaths.size,arrivals:arrivals.size,departures:departures.size,nonDeathRemovals:removals.size,finalAlive:final.size,expectedFinal:expected,countDelta},
  anomalies:{errors,terminalCollisions,unexplainedMissing,deadStillAlive,removedStillAlive,orphanDeaths,unexplainedFinal},pruningCandidates,
  interpretation:'A remove event is not automatically a bug: require reason, owner and intended lifecycle semantics. A missing person without a death/removal/departure event is unexplained. Population totals alone cannot distinguish a lost birth from an unrecorded removal.',
  causalProof:false};
}
function audit(input){
 const runs=arr(input.runs),missing=runs.length<3?['at least three matched replicates required']:[];
 const identityFailures=[];
 for(let i=0;i<runs.length;i++){
  const r=runs[i],id=obj(r.identity),same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b),ok=same(id.rawLabel,id.expectedBuild)&&same(id.servedBuild,id.expectedBuild)&&same(id.servedBlob,id.expectedBlob)&&Array.isArray(r.pageErrors)&&r.pageErrors.length===0&&Array.isArray(r.unhandledRejections)&&r.unhandledRejections.length===0;
  if(!ok)identityFailures.push(i+1);
 }
 const reports=runs.map((r,i)=>({replicate:i+1,...reconcile(r)}));
 const hasMismatch=reports.some(r=>r.status!=='POPULATION_LEDGER_RECONCILED');
 const status=identityFailures.length?'IDENTITY_REJECTED':hasMismatch?'POPULATION_LEDGER_MISMATCH':missing.length?'PARTIAL_UNVERIFIABLE':'POPULATION_LEDGER_RECONCILED';
 return{status,missing,identityFailures,reports,policy:'Reconcile identities and events before attributing population deltas to pruning. Do not infer causality from count differences.'};
}
function selfTest(){
 const identity={rawLabel:45,expectedBuild:45,servedBuild:45,servedBlob:'blob45',expectedBlob:'blob45'};
 const run=bad=>({identity,pageErrors:[],unhandledRejections:[],initialPeople:[{id:'a'},{id:'b'}],finalPeople:[{id:'a',dead:false}],populationEvents:bad?[{type:'remove',personId:'b',reason:'unknown',caller:'prunePopulation',sequence:1}]:[{type:'death',personId:'b',reason:'old age',sequence:1}]});
 const good=audit({runs:[run(false),run(false),run(false)]}),bad=audit({runs:[run(true),run(true),run(true)]});
 const pass=good.status==='POPULATION_LEDGER_RECONCILED'&&bad.status==='POPULATION_LEDGER_RECONCILED'&&bad.reports.every(r=>r.pruningCandidates.length===1);
 const malformed=audit({runs:[run(false)]});
 const contradictory=()=>({...run(true),populationEvents:[...run(true).populationEvents,{type:'remove',personId:'b',reason:'duplicate',caller:'prunePopulation',sequence:2}]});
 const mismatchAndShort=audit({runs:[contradictory()]});
 const staleAndMismatch=audit({runs:[{...contradictory(),identity:{...identity,rawLabel:44}}]});
 const ok=pass&&malformed.status==='PARTIAL_UNVERIFIABLE'&&mismatchAndShort.status==='POPULATION_LEDGER_MISMATCH'&&staleAndMismatch.status==='IDENTITY_REJECTED';
 console.log(JSON.stringify({selfTest:ok?'PASS':'FAIL',good:good.status,explicitRemoval:bad.status,missingReplicates:malformed.status,mismatchAndShort:mismatchAndShort.status,staleAndMismatch:staleAndMismatch.status},null,2));process.exitCode=ok?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase45-population-ledger-auditor.mjs --input <population-ledger.json> [--out <report.json>]');process.exitCode=2;}
else{try{const input=JSON.parse(await fs.readFile(String(args.input),'utf8')),report=audit(input),out=String(args.out||'artifacts/phase45-population-ledger.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='POPULATION_LEDGER_RECONCILED'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}

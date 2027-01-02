#!/usr/bin/env node
/** Phase 31 reserve ledger auditor. It validates supplied telemetry; it does not instrument index.html. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((a,v,i,x)=>{if(v.startsWith('--'))a.push([v.slice(2),x[i+1]&&!x[i+1].startsWith('--')?x[++i]:true]);return a},[]));
function audit(data){
 const events=Array.isArray(data?.events)?data.events:[];
 const initial=data?.initialBalances||{},final=data?.finalBalances||{};
 const balances={...initial},errors=[],seen=new Set();let min=Object.values(balances).reduce((n,v)=>n+(Number(v)||0),0),firstZero=min<=0?{sequence:0,minute:null}:null;
 let deposits=0,withdrawals=0,lastSequence=-Infinity;
 for(const e of events){
  const seq=Number(e.sequence),item=String(e.item||''),delta=Number(e.delta),before=Number(e.before),after=Number(e.after);
  if(!Number.isFinite(seq)||seen.has(seq)||seq<=lastSequence)errors.push({sequence:e.sequence,error:'sequence missing, duplicate, or non-increasing'});
  seen.add(seq);lastSequence=seq;
  if(!item||!Number.isFinite(delta)||!Number.isFinite(before)||!Number.isFinite(after))errors.push({sequence:e.sequence,error:'item/delta/before/after missing or non-numeric'});
  else{
   const current=Number(balances[item]||0);
   if(Math.abs(current-before)>1e-8)errors.push({sequence:seq,error:'before does not match prior ledger balance',expected:current,observed:before});
   if(Math.abs((after-before)-delta)>1e-8)errors.push({sequence:seq,error:'delta does not equal after-before'});
   balances[item]=after;
   if(delta>0)deposits+=delta;else withdrawals-=delta;
   const total=Object.values(balances).reduce((n,v)=>n+(Number(v)||0),0);
   min=Math.min(min,total);if(!firstZero&&total<=0)firstZero={sequence:seq,minute:e.minute??null};
   if(after<0)errors.push({sequence:seq,error:'negative item balance',item,after});
  }
 }
 for(const [item,value] of Object.entries(final)){
  if(Math.abs(Number(balances[item]||0)-Number(value))>1e-8)errors.push({error:'final balance mismatch',item,ledger:Number(balances[item]||0),reported:Number(value)});
 }
 const finalTotal=Object.values(final).reduce((n,v)=>n+(Number(v)||0),0);
 const ledgerTotal=Object.values(balances).reduce((n,v)=>n+(Number(v)||0),0);
 if(Object.keys(final).length&&Math.abs(finalTotal-ledgerTotal)>1e-8)errors.push({error:'aggregate final reconciliation mismatch',ledgerTotal,finalTotal});
 const finalProvided=Object.keys(final).length>0;\n return{status:!events.length?'NOT_RUN':!finalProvided?'INCOMPLETE':errors.length?'FAIL':'PASS',events:events.length,deposits,withdrawals,initialTotal:Object.values(initial).reduce((n,v)=>n+(Number(v)||0),0),finalTotal:Object.keys(final).length?finalTotal:ledgerTotal,minimumObserved:min,firstZero,errors,
  gates:{strictlyPositiveReserveThroughout:min>0,allEventsReconciled:errors.length===0,finalBalancesProvided:finalProvided},
  note:'PASS validates only the supplied event stream. Completeness requires runtime instrumentation proving every Berries/Bread/Meat writer emits exactly one event.'};
}
function selfTest(){
 const good={initialBalances:{Berries:2,Bread:0,Meat:0},events:[
  {sequence:1,minute:1,item:'Berries',delta:-1,before:2,after:1,reason:'meal'},
  {sequence:2,minute:2,item:'Bread',delta:2,before:0,after:2,reason:'farm'}],finalBalances:{Berries:1,Bread:2,Meat:0}};
 const bad={initialBalances:{Berries:1},events:[{sequence:1,item:'Berries',delta:-2,before:1,after:-1}],finalBalances:{Berries:-1}};
 const missing=audit({initialBalances:{Berries:1},events:[]});\n const incomplete=audit({initialBalances:{Berries:1},events:[{sequence:1,item:'Berries',delta:0,before:1,after:1}]});
 const a=audit(good),b=audit(bad);
 const pass=a.status==='PASS'&&a.minimumObserved===1&&a.gates.strictlyPositiveReserveThroughout&&b.status==='FAIL'&&b.errors.some(x=>x.error==='negative item balance')&&missing.status==='NOT_RUN'&&incomplete.status==='INCOMPLETE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',balanced:a.status,minimum:a.minimumObserved,negativeRejected:b.status,missingLedger:missing.status,missingFinalBalances:incomplete.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase31-reserve-ledger-auditor.mjs --input <reserve-ledger.json> [--out <report.json>]');process.exitCode=2}
else{
 try{const data=JSON.parse(await fs.readFile(String(args.input),'utf8')),result=audit(data),out=String(args.out||'artifacts/phase31-reserve-ledger-audit.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='PASS'&&result.gates.strictlyPositiveReserveThroughout?0:result.status==='NOT_RUN'?2:1}
 catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2}
}

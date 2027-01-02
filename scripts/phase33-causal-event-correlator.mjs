#!/usr/bin/env node
/**
 * Phase 33 causal event correlator.
 * Inputs are evidence artifacts from Muse; this script never infers runtime causes
 * from field names or accepts a failed served-identity gate for causal attribution.
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((out,value,index,all)=>{
  if(value.startsWith('--')) out.push([value.slice(2),all[index+1]&&!all[index+1].startsWith('--')?all[++index]:true]);
  return out;
},[]));
const list=value=>Array.isArray(value)?value:[];
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const valueOf=(obj,...keys)=>{for(const key of keys)if(obj?.[key]!==undefined&&obj?.[key]!==null)return obj[key];return null;};
const sortEvents=events=>list(events).slice().sort((a,b)=>Number(a.minute??a.simulationMinute??0)-Number(b.minute??b.simulationMinute??0)||Number(a.sequence??0)-Number(b.sequence??0));
const stable=value=>{
  if(Array.isArray(value))return value.map(stable);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])]));
  return value;
};
const equal=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const firstDifference=(a,b)=>{
  const left=list(a),right=list(b),limit=Math.max(left.length,right.length);
  for(let i=0;i<limit;i++){
    if(!equal(left[i],right[i]))return{index:i,eventA:left[i]??null,eventB:right[i]??null};
  }
  return null;
};
function identityGate(capture){
  const id=object(capture?.identity);
  const expectedBuild=valueOf(id,'expectedBuild','buildExpected');
  const servedBuild=valueOf(id,'servedBuild','actualBuild','build');
  const expectedBlob=valueOf(id,'expectedIndexBlob','indexBlobExpected');
  const servedBlob=valueOf(id,'servedIndexBlob','indexBlob');
  const rawLabel=valueOf(id,'rawServedLabel','rawServed');
  const headerLabel=valueOf(id,'headerLabel','servedHeaderLabel');
  const menuLabel=valueOf(id,'menuLabel','servedMenuLabel');
  const declared=id.status==='PASS'||id.identityPass===true||id.verified===true;
  const checks={
    declaredIdentityPass:declared,
    buildMatches:expectedBuild!==null&&servedBuild!==null&&String(expectedBuild)===String(servedBuild),
    indexBlobMatches:expectedBlob!==null&&servedBlob!==null&&String(expectedBlob)===String(servedBlob),
    rawServedMatches:rawLabel!==null&&servedBuild!==null&&String(rawLabel)===String(servedBuild),
    headerMatches:headerLabel===null||servedBuild!==null&&String(headerLabel)===String(servedBuild),
    menuMatches:menuLabel===null||servedBuild!==null&&String(menuLabel)===String(servedBuild),
    noPageErrors:Array.isArray(capture?.pageErrors)&&capture.pageErrors.length===0
  };
  const failed=Object.entries(checks).filter(([,pass])=>!pass).map(([name])=>name);
  return{status:failed.length?'REJECTED':'PASS',checks,failed,expectedBuild,servedBuild,expectedBlob,servedBlob,rawLabel};
}
function eventSignature(event){
  if(!event)return null;
  return{
    minute:valueOf(event,'minute','simulationMinute'),
    sequence:valueOf(event,'sequence','seq'),
    phase:valueOf(event,'phase','schedulerPhase'),
    actor:valueOf(event,'actorId','actor','entityId'),
    path:valueOf(event,'path','fieldPath'),
    operation:valueOf(event,'operation','op'),
    before:event.before??null,after:event.after??null,delta:event.delta??null,
    callsite:valueOf(event,'callsite','symbol','writer'),
    rngStream:valueOf(event,'rngStream','stream'),
    rngBefore:valueOf(event,'rngStateBefore','rngBefore','stateBefore'),
    rngAfter:valueOf(event,'rngStateAfter','rngAfter','stateAfter'),
    rngDraw:valueOf(event,'rngDrawCount','drawCount'),
    dueMinute:valueOf(event,'dueMinute','schedulerDue','dueAt'),
    cohort:valueOf(event,'cohortIndex','cohort','queueIndex'),
    actorOrder:valueOf(event,'actorOrder','actorIndex','tieBreakIndex'),
    serializationBoundary:valueOf(event,'serializationBoundary','saveLoadStage')
  };
}
function correlatePath(path,events){
  const matching=events.filter(event=>{
    const eventPath=String(valueOf(event,'path','fieldPath')??'');
    const prefix=valueOf(event,'pathPrefix');
    return eventPath===path||prefix&&path.startsWith(String(prefix));
  });
  const a=sortEvents(matching.filter(event=>event.run==='A'||event.run==='a'));
  const b=sortEvents(matching.filter(event=>event.run==='B'||event.run==='b'));
  const difference=firstDifference(a.map(eventSignature),b.map(eventSignature));
  const firstA=a[0]||null,firstB=b[0]||null;
  return{
    path,runAEventCount:a.length,runBEventCount:b.length,
    firstWriteA:firstA?eventSignature(firstA):null,
    firstWriteB:firstB?eventSignature(firstB):null,
    firstTraceDifference:difference,
    attribution:difference?'DIVERGENT_WRITE_TRACE':a.length&&b.length?'MATCHING_WRITES_SEEN':'NO_MATCHING_WRITE_EVIDENCE'
  };
}
function firstGlobalDivergence(capture){
  const events=list(capture?.mutationEvents);
  const a=sortEvents(events.filter(event=>event.run==='A'||event.run==='a'));
  const b=sortEvents(events.filter(event=>event.run==='B'||event.run==='b'));
  const diff=firstDifference(a.map(eventSignature),b.map(eventSignature));
  if(!diff)return{status:a.length&&b.length?'NO_EVENT_ORDER_DIFFERENCE':'NO_EVENT_TRACE',eventA:null,eventB:null};
  return{status:'FIRST_EVENT_DIVERGENCE',index:diff.index,eventA:diff.eventA,eventB:diff.eventB};
}
function correlateDeterminism(localization,capture){
  const changed=list(localization?.changedPaths);
  const events=list(capture?.mutationEvents);
  const paths=changed.map(change=>correlatePath(String(change.path??''),events));
  const global=firstGlobalDivergence(capture);
  const rng=firstDifference(
    sortEvents(capture?.rngCalls?.filter?.(event=>event.run==='A'||event.run==='a')).map(eventSignature),
    sortEvents(capture?.rngCalls?.filter?.(event=>event.run==='B'||event.run==='b')).map(eventSignature)
  );
  const scheduling=firstDifference(
    sortEvents(capture?.schedulerEvents?.filter?.(event=>event.run==='A'||event.run==='a')).map(eventSignature),
    sortEvents(capture?.schedulerEvents?.filter?.(event=>event.run==='B'||event.run==='b')).map(eventSignature)
  );
  const serialization=firstDifference(
    sortEvents(capture?.serializationEvents?.filter?.(event=>event.run==='A'||event.run==='a')).map(eventSignature),
    sortEvents(capture?.serializationEvents?.filter?.(event=>event.run==='B'||event.run==='b')).map(eventSignature)
  );
  const mapped=paths.filter(path=>path.firstTraceDifference);
  const firstField=mapped[0]||null;
  const candidates=[
    {kind:'FIELD_WRITE',evidence:firstField?.firstTraceDifference||null,path:firstField?.path||null},
    {kind:'GLOBAL_MUTATION_ORDER',evidence:global.status==='FIRST_EVENT_DIVERGENCE'?global:null},
    {kind:'RNG',evidence:rng},
    {kind:'SCHEDULING',evidence:scheduling},
    {kind:'SERIALIZATION',evidence:serialization}
  ].filter(item=>item.evidence);
  candidates.sort((left,right)=>{
    const a=left.evidence.eventA||left.evidence.eventB||left.evidence;
    const b=right.evidence.eventA||right.evidence.eventB||right.evidence;
    return Number(a.minute??a.simulationMinute??Infinity)-Number(b.minute??b.simulationMinute??Infinity)||
      Number(a.sequence??a.seq??Infinity)-Number(b.sequence??b.seq??Infinity);
  });
  const earliest=candidates[0]||null;
  const identity=identityGate(capture);
  const identityAccepted=identity.status==='PASS';
  return{
    status:!identityAccepted?'IDENTITY_REJECTED':!changed.length?'NO_CHANGED_PATHS':(mapped.length||global.status==='FIRST_EVENT_DIVERGENCE'||rng||scheduling||serialization)?'CORRELATED':'PARTIAL_TRACE',
    identity,localizationStatus:localization?.overall||'UNKNOWN',
    changedPathCount:changed.length,pathCorrelations:paths,
    globalMutationOrder:global,
    upstreamComparisons:{rng:rng?{firstDifference:rng}:null,scheduling:scheduling?{firstDifference:scheduling}:null,serialization:serialization?{firstDifference:serialization}:null},
    earliestEvidence:identityAccepted?earliest:null,
    minimalRepair:!identityAccepted?'DO_NOT_REPAIR_FROM_THIS_CAPTURE: served identity gate failed':
      earliest?{
        target:earliest.kind,path:earliest.path||null,
        commanderAction:'Inspect both callsites and the earliest differing event. Repair only the earliest proven causal edge; preserve RNG draw order, scheduler cadence, actor ordering and save schema unless that exact boundary is proven responsible.',
        requiredRegression:'Add same-build, same-seed, same-horizon A/B fixture that asserts this exact event and full-state equality.'
      }:{
        target:null,commanderAction:'NO CAUSAL REPAIR SPEC YET: capture complete per-run mutation, RNG, scheduler and serialization event streams; do not infer a writer from a changed field name.',
        requiredRegression:'Capture the first differing event before proposing a code change.'
      },
    unresolvedPaths:paths.filter(path=>path.attribution==='NO_MATCHING_WRITE_EVIDENCE').map(path=>path.path)
  };
}
function reserveRun(ledger){
  const initial=object(ledger?.initialBalances),final=object(ledger?.finalBalances);
  const events=sortEvents(ledger?.events);
  const balances={...initial};
  const total=()=>Object.values(balances).reduce((sum,value)=>sum+(Number(value)||0),0);
  let minimum=total(),firstZero=minimum<=0?{minute:null,sequence:0,balance:minimum}:null;
  const timeline=[],ledgerErrors=[];let lastSequence=-Infinity;
  for(const event of events){
    const item=String(event.item??''),before=Number(event.before),after=Number(event.after);
    if(!item||!Number.isFinite(before)||!Number.isFinite(after)){ledgerErrors.push({sequence:event.sequence??null,error:'missing item/before/after'});continue;}
    const sequence=Number(event.sequence);
    if(!Number.isFinite(sequence)||sequence<=lastSequence)ledgerErrors.push({sequence:event.sequence??null,error:'sequence missing, duplicate or non-increasing'});
    lastSequence=sequence;
    const current=Number(balances[item]||0);
    if(Math.abs(current-before)>1e-8)ledgerErrors.push({sequence,error:'before balance discontinuity',expected:current,observed:before});
    const delta=Number(event.delta??(after-before));
    if(!Number.isFinite(delta)||Math.abs((after-before)-delta)>1e-8)ledgerErrors.push({sequence,error:'delta does not equal after-before'});
    if(after<0)ledgerErrors.push({sequence,error:'negative item balance',item,after});
    const aggregateBefore=total();
    balances[item]=after;
    const aggregateAfter=total();
    minimum=Math.min(minimum,aggregateAfter);
    const row={minute:valueOf(event,'minute','simulationMinute'),sequence:event.sequence??null,item,
      reason:event.reason??null,callsite:valueOf(event,'callsite','symbol','writer'),actorId:event.actorId??event.actor??null,
      delta,before,after,aggregateBefore,aggregateAfter};
    timeline.push(row);
    if(!firstZero&&aggregateAfter<=0)firstZero={minute:row.minute,sequence:row.sequence,balance:aggregateAfter,event:row};
  }
  const firstIndex=firstZero?timeline.findIndex(row=>row.sequence===firstZero.sequence): -1;
  const precedingWithdrawals=firstIndex>=0?timeline.slice(0,firstIndex).filter(row=>row.delta<0):[];
  const following=firstIndex>=0?timeline.slice(firstIndex+1):[];
  const recoveryDeposits=following.filter(row=>row.delta>0);
  const recoveryWithdrawals=following.filter(row=>row.delta<0);
  const ledgerEnd=total();
  const reportedEnd=Object.keys(final).length?Object.values(final).reduce((sum,value)=>sum+(Number(value)||0),0):null;
  const mismatches=[];
  for(const item of new Set([...Object.keys(initial),...Object.keys(balances),...Object.keys(final)]))if(Math.abs(Number(balances[item]||0)-Number(final[item]||0))>1e-8)mismatches.push({item,ledger:Number(balances[item]||0),reported:Number(final[item]||0)});
  const coverage=list(ledger?.writerInventory);
  const uncovered=coverage.filter(writer=>writer.instrumented!==true);
  const inventoryComplete=ledger?.writerInventoryComplete===true;
  const firstZeroWithdrawal=firstZero?.event&&firstZero.event.delta<0?firstZero.event:null;
  const withdrawalsThroughFirstZero=[...precedingWithdrawals,...(firstZeroWithdrawal?[firstZeroWithdrawal]:[])];
  return{
    status:!events.length?'NOT_RUN':!Object.keys(initial).length||!Object.keys(final).length||!coverage.length||!inventoryComplete?'INCOMPLETE':uncovered.length||mismatches.length||ledgerErrors.length?'FAIL':'RECONCILED',
    initialReserve:Object.values(initial).reduce((sum,value)=>sum+(Number(value)||0),0),
    finalReserve:reportedEnd,ledgerFinalReserve:ledgerEnd,minimumObserved:minimum,firstZero,
    withdrawalsBeforeFirstZero:precedingWithdrawals,firstZeroWithdrawal,withdrawalsThroughFirstZero,recoveryDeposits,recoveryWithdrawals,
    recoveryDepositTotal:recoveryDeposits.reduce((sum,row)=>sum+row.delta,0),
    writerInventoryCount:coverage.length,writerInventoryComplete:inventoryComplete,uncoveredWriters:uncovered,mismatches,ledgerErrors,
    firstZeroAttribution:firstZero?.event?{
      likelyImmediateWriter:firstZero.event.callsite,reason:firstZero.event.reason,
      precedingWithdrawalCallsites:[...new Set(precedingWithdrawals.map(row=>row.callsite).filter(Boolean))],
      subsequentRecoveryCallsites:[...new Set(recoveryDeposits.map(row=>row.callsite).filter(Boolean))]
    }:null,
    limitation:'A ledger is causal only if the static writer inventory is exhaustive and every writer is instrumented. This report does not infer missing writes.'
  };
}
function correlateReserve(capture,ledger){
  const runs=ledger?.runs||capture?.reserveLedger?.runs;
  if(runs&&typeof runs==='object')return Object.fromEntries(Object.entries(runs).map(([name,run])=>[name,reserveRun(run)]));
  const single=ledger||capture?.reserveLedger||null;
  return single?{single:reserveRun(single)}:{single:{status:'NOT_RUN',reason:'No reserve ledger supplied'}};
}
function build(localization,capture,ledger){
  const identity=identityGate(capture);
  const determinism=correlateDeterminism(localization,capture);
  const reserve=correlateReserve(capture,ledger);
  const accepted=identity.status==='PASS';
  return{
    schemaVersion:1,overall:!accepted?'IDENTITY_REJECTED':
      determinism.status==='CORRELATED'?'CAUSAL_EVIDENCE_READY':'PARTIAL_UNVERIFIABLE',
    identity,determinism,reserve,
    commanderSequence:[
      'Reject capture unless expected/served build, index blob, raw-served label, header/menu labels and pageErrors pass identity checks.',
      'For each Phase29 changed path, compare ordered A/B writer events and identify the earliest differing before/after/callsite/actor/phase.',
      'Compare the first global mutation-order difference against RNG draw/state, scheduler due/cohort/tie-break and save/load boundary events.',
      'If no event directly explains the changed path, enumerate every writer/reader and recapture; do not infer causation.',
      'For reserve, inspect first-zero event, all preceding withdrawals and all later recovery deposits; require exhaustive writer inventory and final balance reconciliation.',
      'Issue one minimal repair at the earliest proven causal edge and add the exact event-level regression fixture.'
    ],
    safety:'No gameplay change is proposed by this tool. Failed served identity blocks all determinism causal attribution.'
  };
}
function selfTest(){
  const localization={overall:'FAIL',changedPaths:[{path:'people[0].food',before:4,after:3}]};
  const capture={
    identity:{status:'PASS',identityPass:true,expectedBuild:1165,servedBuild:1165,expectedIndexBlob:'abc',servedIndexBlob:'abc',rawServedLabel:1165,headerLabel:1165,menuLabel:1165},
    pageErrors:[],
    mutationEvents:[
      {run:'A',minute:10,sequence:1,path:'people[0].food',actorId:7,before:4,after:3,callsite:'eatMeal',rngStream:'food',rngStateBefore:1,rngStateAfter:2},
      {run:'B',minute:10,sequence:1,path:'people[0].food',actorId:7,before:4,after:2,callsite:'eatMeal',rngStream:'food',rngStateBefore:1,rngStateAfter:2}
    ],
    rngCalls:[],schedulerEvents:[],serializationEvents:[]
  };
  const ledger={initialBalances:{Berries:2,Bread:0,Meat:0},events:[
    {sequence:1,minute:1,item:'Berries',delta:-1,before:2,after:1,reason:'childMeal',callsite:'childMeal'},
    {sequence:2,minute:2,item:'Berries',delta:-1,before:1,after:0,reason:'adultMeal',callsite:'adultMeal'},
    {sequence:3,minute:3,item:'Bread',delta:2,before:0,after:2,reason:'farmBake',callsite:'farmBake'}
  ],finalBalances:{Berries:0,Bread:2,Meat:0},writerInventory:[{symbol:'childMeal',instrumented:true}],writerInventoryComplete:true};
  const result=build(localization,capture,ledger);
  const rejected=build(localization,{...capture,identity:{...capture.identity,rawServedLabel:1157}},ledger);
  const path=result.determinism.pathCorrelations[0];
  const reserve=result.reserve.single;
  const pass=result.overall==='CAUSAL_EVIDENCE_READY'&&path.firstTraceDifference?.index===0&&
    path.firstWriteA.after===3&&path.firstWriteB.after===2&&
    reserve.firstZero?.minute===2&&reserve.withdrawalsBeforeFirstZero.length===1&&
    reserve.recoveryDeposits.length===1&&rejected.overall==='IDENTITY_REJECTED'&&
    rejected.determinism.earliestEvidence===null;
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',firstField:path.path,firstWriteA:path.firstWriteA?.after,
    firstWriteB:path.firstWriteB?.after,reserveFirstZero:reserve.firstZero?.minute,
    precedingWithdrawals:reserve.withdrawalsBeforeFirstZero.length,recoveryDeposits:reserve.recoveryDeposits.length,
    staleIdentityRejected:rejected.overall},null,2));
  process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.localization||!args.capture){
  console.error('Usage: node scripts/phase33-causal-event-correlator.mjs --localization <phase29.json> --capture <phase32.json> [--ledger <phase31.json>] [--out <phase33.json>]');
  process.exitCode=2;
}else{
  try{
    const read=async path=>JSON.parse(await fs.readFile(String(path),'utf8'));
    const localization=await read(args.localization);
    const capture=await read(args.capture);
    const ledger=args.ledger?await read(args.ledger):null;
    const result=build(localization,capture,ledger);
    const output=String(args.out||'artifacts/phase33-causal-correlation.json');
    const parent=output.includes('/')?output.slice(0,output.lastIndexOf('/')):'.';
    await fs.mkdir(parent,{recursive:true});
    await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result,null,2));
    process.exitCode=result.overall==='CAUSAL_EVIDENCE_READY'?0:2;
  }catch(error){
    console.error('PARTIAL_UNVERIFIABLE: '+String(error?.message||error));
    process.exitCode=2;
  }
}

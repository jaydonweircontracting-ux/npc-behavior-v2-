#!/usr/bin/env node
/**
 * Phase 35 regression proof and causal-closure gate.
 * Consumes pre-repair Phase32 capture, Phase33 attribution, two independent
 * post-repair replay captures, and the Phase33 reserve audit. No game changes.
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((out,value,index,all)=>{
  if(value.startsWith('--'))out.push([value.slice(2),all[index+1]&&!all[index+1].startsWith('--')?all[++index]:true]);
  return out;
},[]));
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const list=value=>Array.isArray(value)?value:[];
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function identity(capture){
  const id=object(capture?.identity);
  const expectedBuild=id.expectedBuild??id.buildExpected;
  const servedBuild=id.servedBuild??id.actualBuild??id.build;
  const expectedBlob=id.expectedIndexBlob??id.indexBlobExpected??id.expectedBlob;
  const servedBlob=id.servedIndexBlob??id.indexBlob??id.servedBlob;
  const raw=id.rawServedLabel??id.rawServed??id.rawLabel;
  const header=id.headerLabel??id.servedHeaderLabel;
  const menu=id.menuLabel??id.servedMenuLabel;
  const checks={
    declared:id.status==='PASS'||id.identityPass===true||id.verified===true,
    build:expectedBuild!==undefined&&servedBuild!==undefined&&String(expectedBuild)===String(servedBuild),
    blob:expectedBlob!==undefined&&servedBlob!==undefined&&String(expectedBlob)===String(servedBlob),
    rawLabel:raw!==undefined&&servedBuild!==undefined&&String(raw)===String(servedBuild),
    header:header===undefined||servedBuild!==undefined&&String(header)===String(servedBuild),
    menu:menu===undefined||servedBuild!==undefined&&String(menu)===String(servedBuild),
    pageErrors:Array.isArray(capture?.pageErrors)?capture.pageErrors.length===0:id.checks?.noPageErrors===true
  };
  return{status:Object.values(checks).every(Boolean)?'PASS':'REJECTED',checks,build:servedBuild,blob:servedBlob};
}
function runFrom(capture,key){
  return capture?.run||capture?.determinism?.[key]||capture?.[key]||null;
}
function stateDiff(a,b){
  const changes=[];
  function walk(x,y,path){
    if(same(x,y))return;
    if(x&&y&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){
      const keys=Array.isArray(x)?Array.from({length:Math.max(x.length,y.length)},(_,i)=>String(i)):
        [...new Set([...Object.keys(x),...Object.keys(y)])].sort();
      for(const key of keys)walk(x[key],y[key],Array.isArray(x)?path+'['+key+']':path?(path+'.'+key):key);
      return;
    }
    changes.push({path:path||'<root>',before:x===undefined?'__MISSING__':x,after:y===undefined?'__MISSING__':y});
  }
  walk(a,b,'');return changes;
}
function validateRun(run,label){
  const errors=[];
  if(!run||typeof run!=='object')return{status:'MISSING',errors:[label+' run missing']};
  for(const field of ['hash','state','seed','build','simulationMinutes'])if(run[field]===undefined||run[field]===null)errors.push(label+'.'+field+' missing');
  if(!run.state||typeof run.state!=='object')errors.push(label+'.state must be object/array');
  return{status:errors.length?'INCOMPLETE':'READY',errors,hash:run.hash,seed:run.seed,build:run.build,simulationMinutes:run.simulationMinutes};
}
function reserveClosure(phase33){
  const reserve=object(phase33?.reserve);
  const entries=reserve.runs&&typeof reserve.runs==='object'?Object.entries(reserve.runs):Object.entries(reserve);
  const ledgers=entries.filter(([,value])=>value&&typeof value==='object'&&('status'in value||'writerInventoryComplete'in value));
  if(!ledgers.length)return{status:'NOT_RUN',errors:['Phase33 reserve ledger result missing']};
  const errors=[];
  for(const [name,ledger] of ledgers){
    if(ledger.status!=='RECONCILED')errors.push(name+' ledger status '+String(ledger.status));
    if(ledger.writerInventoryComplete!==true)errors.push(name+' writer inventory not explicitly complete');
    if(list(ledger.uncoveredWriters).length)errors.push(name+' has uncovered writers');
    if(list(ledger.mismatches).length)errors.push(name+' has balance mismatches');
    if(list(ledger.ledgerErrors).length)errors.push(name+' has ledger continuity/arithmetic errors');
    if(ledger.finalReserve===null||ledger.finalReserve===undefined)errors.push(name+' final reserve missing');
    if(ledger.firstZero?.event&&!ledger.firstZero.event.callsite)errors.push(name+' first-zero write lacks callsite');
  }
  return{status:errors.length?'INCOMPLETE':'RECONCILED',errors,ledgers:ledgers.map(([name,ledger])=>({
    name,status:ledger.status,firstZero:ledger.firstZero||null,
    withdrawalsThroughFirstZero:ledger.withdrawalsThroughFirstZero||ledger.withdrawalsBeforeFirstZero||[],
    recoveryDeposits:ledger.recoveryDeposits||[],finalReserve:ledger.finalReserve,
    writerInventoryComplete:ledger.writerInventoryComplete
  }))};
}
function build(pre,phase33,post1,post2){
  const preId=identity(pre),post1Id=identity(post1),post2Id=identity(post2),phase33Id=identity(phase33);
  const idErrors=[];
  for(const [label,id] of [['preRepair',preId],['phase33',phase33Id],['postReplay1',post1Id],['postReplay2',post2Id]])if(id.status!=='PASS')idErrors.push(label+' identity gate rejected: '+JSON.stringify(id.checks));
  const preA=runFrom(pre,'runA'),preB=runFrom(pre,'runB');
  const a=runFrom(post1,'runA'),b=runFrom(post2,'runA');
  const preAValidation=validateRun(preA,'preRepair.runA'),preBValidation=validateRun(preB,'preRepair.runB');
  const postAValidation=validateRun(a,'postReplay1.run'),postBValidation=validateRun(b,'postReplay2.run');
  const runErrors=[...preAValidation.errors,...preBValidation.errors,...postAValidation.errors,...postBValidation.errors];
  const preDivergence=preA&&preB?stateDiff(preA.state,preB.state):[];
  const preHashesDiffer=!!preA&&!!preB&&String(preA.hash)!==String(preB.hash);
  const replayMetaEqual=!!a&&!!b&&['seed','build','simulationMinutes'].every(key=>String(a[key])===String(b[key]));
  const postStateEqual=!!a&&!!b&&same(a.state,b.state);
  const postHashEqual=!!a&&!!b&&String(a.hash)===String(b.hash);
  const postIdentitiesEqual=post1Id.status==='PASS'&&post2Id.status==='PASS'&&
    String(post1Id.build)===String(post2Id.build)&&String(post1Id.blob)===String(post2Id.blob);
  const preIdentityMatchesPhase33=preId.status==='PASS'&&phase33Id.status==='PASS'&&
    String(preId.build)===String(phase33Id.build)&&String(preId.blob)===String(phase33Id.blob);
  const preRunMetadataEqual=!!preA&&!!preB&&['seed','build','simulationMinutes'].every(key=>String(preA[key])===String(preB[key]));
  const preBuildMatchesServed=!!preA&&!!preB&&String(preA.build)===String(preId.build)&&String(preB.build)===String(preId.build);
  const postBuildsMatchServed=!!a&&!!b&&String(a.build)===String(post1Id.build)&&String(b.build)===String(post2Id.build);
  const cleanResets=post1.cleanReset===true&&post2.cleanReset===true;
  const independent=post1.replayId!==undefined&&post2.replayId!==undefined&&String(post1.replayId)!==String(post2.replayId);
  const attribution=phase33?.determinism?.earliestEvidence;
  const attributionReady=phase33?.overall==='CAUSAL_EVIDENCE_READY'&&!!attribution&&phase33Id.status==='PASS';
  const path=attribution?.path||null;
  const prePathReproduced=path?preDivergence.some(change=>change.path===path):preDivergence.length>0;
  const postPath=path?stateDiff(a?.state,b?.state).filter(change=>change.path===path):[];
  const reserve=reserveClosure(phase33);
  const checks={
    identitiesPass:idErrors.length===0,
    preRepairSnapshotsComplete:runErrors.length===0,
    preRepairDivergenceReproduced:preDivergence.length>0||preHashesDiffer,
    preRepairAAndBMetadataEqual:preRunMetadataEqual,
    preRepairSnapshotsMatchServedBuild:preBuildMatchesServed,
    phase33UsesSamePreRepairIdentity:preIdentityMatchesPhase33,
    earliestCausalPathReproduced:prePathReproduced,
    attributionReady,
    samePostReplaySeedBuildHorizon:replayMetaEqual,
    postReplayIdentitiesMatch:postIdentitiesEqual,
    postReplaySnapshotsMatchServedBuild:postBuildsMatchServed,
    twoIndependentReplayIds:independent,
    bothPostReplaysStartedClean:cleanResets,
    postRepairFullStateEqual:postStateEqual,
    postRepairHashesEqual:postHashEqual,
    causalFieldNoLongerDiverges:postPath.length===0,
    reserveLedgerReconciled:reserve.status==='RECONCILED'
  };
  const failed=Object.entries(checks).filter(([,pass])=>!pass).map(([name])=>name);
  return{
    schemaVersion:1,overall:failed.length?'NOT_CLOSED':'CAUSAL_CLOSURE_PROVEN',
    checks,failed,identity:{preRepair:preId,phase33:phase33Id,postReplay1:post1Id,postReplay2:post2Id},
    preRepair:{runA:preAValidation,runB:preBValidation,changedPathCount:preDivergence.length,
      changedPaths:preDivergence.slice(0,100),hashesDiffer:preHashesDiffer},
    causalTarget:{kind:attribution?.kind||null,path,prePathReproduced,
      postPathDiffs:postPath,earliestEvidence:attribution||null},
    postRepair:{replay1:postAValidation,replay2:postBValidation,metadataEqual:replayMetaEqual,
      stateEqual:postStateEqual,hashEqual:postHashEqual,cleanResets,independentReplayIds:independent},
    reserve,identityErrors:idErrors,runErrors,
    limitations:'This gate proves only the supplied artifacts. It does not independently execute the game, establish unrecorded writer coverage, or certify a longer horizon than the captured simulationMinutes.',
    nextAction:failed.length?'Keep the defect OPEN. Repair missing evidence or the specific failed gate; do not label deterministic closure.':'Close this specific causal defect for the captured seed/build/horizon. Keep broader multi-seed and long-horizon certification separate.'
  };
}
function selfTest(){
  const preId={status:'PASS',identityPass:true,expectedBuild:1199,servedBuild:1199,expectedIndexBlob:'blob-pre',servedIndexBlob:'blob-pre',rawServedLabel:1199,headerLabel:1199,menuLabel:1199};
  const postId={status:'PASS',identityPass:true,expectedBuild:1200,servedBuild:1200,expectedIndexBlob:'blob-post',servedIndexBlob:'blob-post',rawServedLabel:1200,headerLabel:1200,menuLabel:1200};
  const pre={identity:preId,pageErrors:[],determinism:{runA:{hash:'ha',state:{people:[{food:3}]},seed:42,build:1199,simulationMinutes:100},
    runB:{hash:'hb',state:{people:[{food:2}]},seed:42,build:1199,simulationMinutes:100}}};
  const phase33={identity:{status:'PASS',identityPass:true,expectedBuild:1199,servedBuild:1199,expectedBlob:'blob-pre',servedBlob:'blob-pre',rawLabel:1199,checks:{noPageErrors:true}},overall:'CAUSAL_EVIDENCE_READY',determinism:{earliestEvidence:{kind:'FIELD_WRITE',path:'people[0].food',evidence:{eventA:{minute:5,sequence:2},eventB:{minute:5,sequence:2}}}},
    reserve:{single:{status:'RECONCILED',writerInventoryComplete:true,uncoveredWriters:[],mismatches:[],ledgerErrors:[],finalReserve:8,firstZero:{minute:10}}}};
  const replay=(idValue,replayId)=>({identity:idValue,pageErrors:[],cleanReset:true,replayId,run:{hash:'same-hash',state:{people:[{food:3}]},seed:42,build:1200,simulationMinutes:100}});
  const p1=replay(postId,'replay-1'),p2=replay(postId,'replay-2');
  const good=build(pre,phase33,p1,p2);
  const stale=build(pre,phase33,{...p1,identity:{...postId,rawServedLabel:1157}},p2);
  const failed=build(pre,phase33,{...p1,cleanReset:false},p2);
  const pass=good.overall==='CAUSAL_CLOSURE_PROVEN'&&stale.overall==='NOT_CLOSED'&&failed.overall==='NOT_CLOSED';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.overall,staleIdentity:stale.overall,
    missingCleanReset:failed.failed.includes('bothPostReplaysStartedClean')},null,2));
  process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.pre||!args.phase33||!args.post1||!args.post2){
  console.error('Usage: node scripts/phase35-regression-closure.mjs --pre <pre-repair-phase32.json> --phase33 <phase33-correlation.json> --post1 <post-replay-1.json> --post2 <post-replay-2.json> [--out <phase35-report.json>]');
  process.exitCode=2;
}else{
  try{
    const read=async path=>JSON.parse(await fs.readFile(String(path),'utf8'));
    const [pre,phase33,post1,post2]=await Promise.all([args.pre,args.phase33,args.post1,args.post2].map(read));
    const result=build(pre,phase33,post1,post2);
    const output=String(args.out||'artifacts/phase35-regression-closure.json');
    const directory=output.includes('/')?output.slice(0,output.lastIndexOf('/')):'.';
    await fs.mkdir(directory,{recursive:true});
    await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result,null,2));
    process.exitCode=result.overall==='CAUSAL_CLOSURE_PROVEN'?0:2;
  }catch(error){
    console.error('PARTIAL_UNVERIFIABLE: '+String(error?.message||error));
    process.exitCode=2;
  }
}

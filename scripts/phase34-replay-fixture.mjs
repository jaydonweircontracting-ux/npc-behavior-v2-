#!/usr/bin/env node
/**
 * Phase 34 extracts a minimal, identity-pinned regression fixture from Phase33.
 * It does not modify game code or claim the fixture has been replayed.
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
function pathParts(path){
  return String(path||'').replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean);
}
function readPath(root,path){
  let current=root;
  for(const part of pathParts(path)){
    if(current===null||current===undefined)return{available:false,value:null};
    current=current[part];
  }
  return{available:current!==undefined,value:current??null};
}
function makeFixture(correlation,capture){
  const identity=object(correlation?.identity);
  if(identity.status!=='PASS')return{status:'IDENTITY_REJECTED',reason:'Phase33 identity gate did not pass; refusing to create a replay fixture.'};
  const candidate=correlation?.determinism?.earliestEvidence;
  if(!candidate)return{status:'NO_CAUSAL_EVENT',reason:'Phase33 did not identify an earliest event; capture more evidence before creating a regression fixture.'};
  const det=capture?.determinism||{};
  const runA=det.runA||capture?.runA||null,runB=det.runB||capture?.runB||null;
  if(!runA||!runB||!runA.state||!runB.state)return{status:'SNAPSHOTS_MISSING',reason:'Both full A/B state snapshots are required.'};
  const path=candidate.path||candidate.evidence?.path||candidate.evidence?.eventA?.path||candidate.evidence?.eventB?.path||null;
  const fieldA=path?readPath(runA.state,path):{available:false,value:null};
  const fieldB=path?readPath(runB.state,path):{available:false,value:null};
  const eventEvidence=candidate.evidence||candidate;
  const minuteA=eventEvidence?.eventA?.minute??eventEvidence?.minute??null;
  const minuteB=eventEvidence?.eventB?.minute??eventEvidence?.minute??null;
  const seed=runA.seed??capture.seed??null;
  const build=runA.build??capture.build??identity.servedBuild??null;
  const horizon=runA.simulationMinutes??runA.horizonMinutes??null;
  const fixture={
    schemaVersion:1,status:'FIXTURE_READY_NOT_REPLAYED',
    identity:{expectedBuild:identity.expectedBuild,servedBuild:identity.servedBuild,
      expectedIndexBlob:identity.expectedBlob,servedIndexBlob:identity.servedBlob,
      rawServedLabel:identity.rawLabel},
    replay:{seed,build,simulationMinutes:horizon,
      resetBeforeEachRun:true,identicalRuntimeAndProbeOrder:true},
    divergence:{kind:candidate.kind||'UNCLASSIFIED',path,
      runA:{event:eventEvidence.eventA||null,fieldSnapshot:fieldA},
      runB:{event:eventEvidence.eventB||null,fieldSnapshot:fieldB}},
    checkpoints:{
      rng:list(capture.rngCalls).filter(event=>event.run==='A'||event.run==='B').filter(event=>{
        const minute=Number(event.minute??event.simulationMinute);
        return Number.isFinite(minute)&&[minuteA,minuteB].some(target=>target!==null&&Math.abs(minute-Number(target))<=1);
      }),
      scheduler:list(capture.schedulerEvents).filter(event=>{
        const minute=Number(event.minute??event.simulationMinute);
        return Number.isFinite(minute)&&[minuteA,minuteB].some(target=>target!==null&&Math.abs(minute-Number(target))<=1);
      }),
      serialization:list(capture.serializationEvents).filter(event=>{
        const minute=Number(event.minute??event.simulationMinute);
        return Number.isFinite(minute)&&[minuteA,minuteB].some(target=>target!==null&&Math.abs(minute-Number(target))<=1);
      })
    },
    assertions:[
      'Replay A and B from independent clean resets with the pinned build, seed and horizon.',
      'Assert the captured first divergent event is reproduced at the same minute and sequence.',
      'Assert the target field before/after values match the captured evidence.',
      'After the commander repair, assert full-state snapshots and hashes match across A/B.',
      'Do not mark PASS until Muse executes the replay against the served build.'
    ],
    provenance:{source:'Phase33 causal correlation + Phase32 capture',replayExecuted:false}
  };
  const missing=[];
  if(seed===null)missing.push('seed');
  if(build===null)missing.push('build');
  if(horizon===null)missing.push('simulationMinutes');
  if(!path)missing.push('changed field path');
  if(!fieldA.available||!fieldB.available)missing.push('target field in both snapshots');
  fixture.missing=missing;
  if(missing.length)fixture.status='INCOMPLETE_FIXTURE';
  return fixture;
}
function selfTest(){
  const correlation={identity:{status:'PASS',expectedBuild:10,servedBuild:10,expectedBlob:'x',servedBlob:'x',rawLabel:10},
    determinism:{earliestEvidence:{kind:'FIELD_WRITE',path:'people[0].food',evidence:{eventA:{minute:5,sequence:2,after:3},eventB:{minute:5,sequence:2,after:2}}}}};
  const capture={build:10,seed:42,determinism:{
    runA:{build:10,seed:42,simulationMinutes:100,state:{people:[{food:3}]}},
    runB:{build:10,seed:42,simulationMinutes:100,state:{people:[{food:2}]}}
  }};
  const good=makeFixture(correlation,capture);
  const stale=makeFixture({...correlation,identity:{...correlation.identity,rawLabel:7}},capture);
  const missing=makeFixture(correlation,{});
  const pass=good.status==='FIXTURE_READY_NOT_REPLAYED'&&good.divergence.runA.fieldSnapshot.value===3&&
    good.divergence.runB.fieldSnapshot.value===2&&stale.status==='IDENTITY_REJECTED'&&missing.status==='SNAPSHOTS_MISSING';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',fixture:good.status,path:good.divergence.path,
    staleIdentity:stale.status,missingSnapshots:missing.status},null,2));
  process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.correlation||!args.capture){
  console.error('Usage: node scripts/phase34-replay-fixture.mjs --correlation <phase33.json> --capture <phase32.json> [--out <fixture.json>]');
  process.exitCode=2;
}else{
  try{
    const read=async path=>JSON.parse(await fs.readFile(String(path),'utf8'));
    const correlation=await read(args.correlation),capture=await read(args.capture);
    const fixture=makeFixture(correlation,capture);
    const output=String(args.out||'artifacts/phase34-minimal-replay-fixture.json');
    const parent=output.includes('/')?output.slice(0,output.lastIndexOf('/')):'.';
    await fs.mkdir(parent,{recursive:true});
    await fs.writeFile(output,JSON.stringify(fixture,null,2)+'\n');
    console.log(JSON.stringify(fixture,null,2));
    process.exitCode=fixture.status==='FIXTURE_READY_NOT_REPLAYED'?0:2;
  }catch(error){
    console.error('PARTIAL_UNVERIFIABLE: '+String(error?.message||error));
    process.exitCode=2;
  }
}

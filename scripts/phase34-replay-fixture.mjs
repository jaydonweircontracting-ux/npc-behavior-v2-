#!/usr/bin/env node
/** Phase 34: build replay fixture only after independently revalidating raw and served identity. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
function readPath(root,path){let v=root;for(const p of String(path||'').replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean)){if(v===null||v===undefined)return{available:false,value:null};v=v[p];}return{available:v!==undefined,value:v??null};}
function validateIdentity(capture,correlation){
 const i=obj(correlation?.identity),a=obj(capture?.determinism?.runA||capture?.runA),b=obj(capture?.determinism?.runB||capture?.runB);
 const expectedBuild=i.expectedBuild??null,servedBuild=i.servedBuild??null,rawLabel=i.rawLabel??i.rawServedLabel??null;
 const expectedBlob=i.expectedBlob??i.expectedIndexBlob??null,servedBlob=i.servedBlob??i.servedIndexBlob??null;
 const checks={
  phase33IdentityPass:i.status==='PASS',
  rawLabelMatchesExpected:rawLabel!==null&&expectedBuild!==null&&String(rawLabel)===String(expectedBuild),
  servedBuildMatchesExpected:servedBuild!==null&&expectedBuild!==null&&String(servedBuild)===String(expectedBuild),
  servedBlobMatchesExpected:Boolean(expectedBlob&&servedBlob&&expectedBlob===servedBlob),
  runABuildMatches: a.build!==undefined&&String(a.build)===String(expectedBuild),
  runBBuildMatches: b.build!==undefined&&String(b.build)===String(expectedBuild),
  captureIdentityMatches:!capture.identity||(String(capture.identity.servedBuild??'')===String(servedBuild)&&String(capture.identity.servedBlob??capture.identity.servedIndexBlob??'')===String(servedBlob))
 };
 return{status:Object.values(checks).every(Boolean)?'PASS':'FAIL',checks,rawLabel,servedBuild,expectedBuild,servedBlob,expectedBlob};
}
function makeFixture(correlation,capture){
 const identityCheck=validateIdentity(capture,correlation);
 if(identityCheck.status!=='PASS')return{status:'IDENTITY_REJECTED',identityCheck};
 const candidate=correlation?.determinism?.earliestEvidence;
 if(!candidate)return{status:'NO_CAUSAL_EVENT',identityCheck};
 const det=capture?.determinism||{},a=det.runA||capture.runA,b=det.runB||capture.runB;
 if(!a?.state||!b?.state)return{status:'SNAPSHOTS_MISSING',identityCheck};
 const path=candidate.path||candidate.evidence?.path||candidate.evidence?.eventA?.path||candidate.evidence?.eventB?.path||null;
 const evidence=candidate.evidence||candidate,ma=evidence.eventA?.minute??evidence.minute??null,mb=evidence.eventB?.minute??evidence.minute??null;
 const seed=a.seed??capture.seed??null,build=a.build??capture.build??null,horizon=a.simulationMinutes??a.horizonMinutes??null;
 const near=events=>arr(events).filter(e=>{const m=Number(e.minute??e.simulationMinute);return Number.isFinite(m)&&[ma,mb].some(t=>t!==null&&Math.abs(m-Number(t))<=1);});
 const fa=path?readPath(a.state,path):{available:false,value:null},fb=path?readPath(b.state,path):{available:false,value:null};
 const missing=[];if(seed===null)missing.push('seed');if(build===null)missing.push('build');if(horizon===null)missing.push('simulationMinutes');if(!path)missing.push('changed field path');if(!fa.available||!fb.available)missing.push('field in both snapshots');
 return{schemaVersion:2,status:missing.length?'INCOMPLETE_FIXTURE':'FIXTURE_READY_NOT_REPLAYED',identityCheck,
  identity:{expectedBuild:identityCheck.expectedBuild,servedBuild:identityCheck.servedBuild,expectedBlob:identityCheck.expectedBlob,servedBlob:identityCheck.servedBlob,rawLabel:identityCheck.rawLabel},
  replay:{seed,build,simulationMinutes:horizon,resetBeforeEachRun:true},
  divergence:{kind:candidate.kind||'UNCLASSIFIED',path,runA:{event:evidence.eventA||null,field:fa},runB:{event:evidence.eventB||null,field:fb}},
  checkpoints:{rng:near(capture.rngCalls),scheduler:near(capture.schedulerEvents),serialization:near(capture.serializationEvents)},
  missing,provenance:{source:'Phase33 + Phase32',replayExecuted:false}};
}
function selfTest(){
 const correlation={identity:{status:'PASS',expectedBuild:10,servedBuild:10,expectedBlob:'blob',servedBlob:'blob',rawLabel:10},determinism:{earliestEvidence:{kind:'FIELD_WRITE',path:'people[0].food',evidence:{eventA:{minute:5},eventB:{minute:5}}}}};
 const capture={build:10,seed:42,identity:{servedBuild:10,servedBlob:'blob'},determinism:{runA:{build:10,seed:42,simulationMinutes:100,state:{people:[{food:3}]}},runB:{build:10,seed:42,simulationMinutes:100,state:{people:[{food:2}]}}}};
 const good=makeFixture(correlation,capture);
 const badRaw=makeFixture({...correlation,identity:{...correlation.identity,rawLabel:9}},capture);
 const badBuild=makeFixture({...correlation,identity:{...correlation.identity,servedBuild:9}},capture);
 const badBlob=makeFixture({...correlation,identity:{...correlation.identity,servedBlob:'stale'}},capture);
 const badRun=makeFixture(correlation,{...capture,determinism:{...capture.determinism,runB:{...capture.determinism.runB,build:9}}});
 const pass=good.status==='FIXTURE_READY_NOT_REPLAYED'&&good.divergence.runA.field.value===3&&good.divergence.runB.field.value===2&&[badRaw,badBuild,badBlob,badRun].every(x=>x.status==='IDENTITY_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,rawLabel:badRaw.status,servedBuild:badBuild.status,blob:badBlob.status,runBuild:badRun.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.correlation||!args.capture){console.error('Usage: node scripts/phase34-replay-fixture.mjs --correlation <phase33.json> --capture <phase32.json> [--out <fixture.json>]');process.exitCode=2;}
else{try{const read=async p=>JSON.parse(await fs.readFile(String(p),'utf8'));const result=makeFixture(await read(args.correlation),await read(args.capture));const out=String(args.out||'artifacts/phase34-minimal-replay-fixture.json');const dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='FIXTURE_READY_NOT_REPLAYED'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}

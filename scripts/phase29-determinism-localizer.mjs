#!/usr/bin/env node
/**
 * Phase 29 deterministic-state field localizer.
 * Compares the two actual state snapshots captured around godmode hash runs.
 * Missing snapshots or diff counters are NOT_RUN; no inferred zero-diff PASS.
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((a,v,i,x)=>{if(v.startsWith('--'))a.push([v.slice(2),x[i+1]&&!x[i+1].startsWith('--')?x[++i]:true]);return a},[]));
const finite=v=>v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
function compare(a,b){
 const paths=[];
 const walk=(x,y,p)=>{
  if(same(x,y))return;
  if(x&&y&&typeof x==='object'&&typeof y==='object'&&!Array.isArray(x)&&!Array.isArray(y)){
   const keys=[...new Set([...Object.keys(x),...Object.keys(y)])].sort();
   for(const k of keys)walk(x[k],y[k],p?p+'.'+k:k);
   return;
  }
  if(Array.isArray(x)&&Array.isArray(y)){
   for(let i=0;i<Math.max(x.length,y.length);i++)walk(x[i],y[i],p+'['+i+']');
   return;
  }
  paths.push({path:p||'<root>',before:x===undefined?'__MISSING__':x,after:y===undefined?'__MISSING__':y});
 };
 walk(a,b,'');
 return paths;
}
function localize(report,evidence){
 const god=report?.probes?.godmode||{},de=evidence?.determinism||god.determinismEvidence||{};
 const calls=Array.isArray(god.hashCalls)?god.hashCalls:[];
 const runA=de.runA||{hash:calls[0]?.result?.hash,state:calls[0]?.snapshot};
 const runB=de.runB||{hash:calls[2]?.result?.hash,state:calls[2]?.snapshot};
 const stateA=runA?.state??runA?.snapshot,stateB=runB?.state??runB?.snapshot;
 const hashA=runA?.hash??calls[0]?.result?.hash??null,hashB=runB?.hash??calls[2]?.result?.hash??null;
 const peopleDiff=finite(de.peopleDiff??god.godmode?.determinism?.peopleDiff);
 const fieldDiff=finite(de.fieldDiff??god.godmode?.determinism?.fieldDiff);
 const snapshotsAvailable=stateA!==undefined&&stateA!==null&&stateB!==undefined&&stateB!==null;
 const paths=snapshotsAvailable?compare(stateA,stateB):[];
 const peoplePaths=paths.filter(x=>['people','population','npcs'].some(root=>x.path===root||x.path.startsWith(root+'.')||x.path.startsWith(root+'[')));
 const nonPeoplePaths=paths.filter(x=>!peoplePaths.includes(x));
 const topLevel=[...new Set(paths.map(x=>{const d=x.path.indexOf('.'),b=x.path.indexOf('['),cuts=[d,b].filter(i=>i>=0),i=cuts.length?Math.min(...cuts):-1;return i<0?x.path:x.path.slice(0,i)}))].sort();
 const hashAvailable=hashA!==null&&hashB!==null;
 const countersAvailable=peopleDiff!==null&&fieldDiff!==null;
 const hashEqual=hashAvailable&&String(hashA)===String(hashB);
 const snapshotEqual=snapshotsAvailable&&paths.length===0;
 const failed=(hashAvailable&&!hashEqual)||(snapshotsAvailable&&!snapshotEqual)||(countersAvailable&&(peopleDiff!==0||fieldDiff!==0));
 const overall=failed?'FAIL':hashAvailable&&countersAvailable&&snapshotsAvailable?'PASS':'NOT_RUN';
 return{
  schemaVersion:1,createdAt:new Date().toISOString(),build:report?.identity?.expectedBuild??evidence?.build??null,
  overall,source:{url:report?.requestedUrl??evidence?.url??null,servedIndexBlob:report?.identity?.servedIndexBlob??null,
   servedFactoryBlob:report?.identity?.servedFactoryBlob??null},
  hashes:{runA:hashA,runB:hashB,available:hashAvailable,equal:hashEqual},
  declaredDiffs:{peopleDiff,fieldDiff,available:countersAvailable},
  snapshotComparison:{available:snapshotsAvailable,equal:snapshotEqual,totalChangedPaths:paths.length,
   peopleChangedPaths:peoplePaths.length,otherChangedPaths:nonPeoplePaths.length,topLevelFields:topLevel},
  changedPaths:paths.slice(0,1000),truncated:paths.length>1000,
  hints:{peopleFields:peoplePaths.slice(0,500),nonPeopleFields:nonPeoplePaths.slice(0,500),
   note:'Paths are literal snapshot differences. Do not treat omitted/truncated paths as absent.'},
  rule:'PASS requires both snapshots, both hashes, both declared diff counts, equal hashes, zero declared diffs and identical snapshots.'
 };
}
function selfTest(){
 const a={people:[{id:1,food:5},{id:2,water:4}],weather:{wind:2},clock:100};
 const b={people:[{id:1,food:4},{id:2,water:4}],weather:{wind:3},clock:100};
 const paths=compare(a,b),people=paths.filter(x=>x.path.startsWith('people.')||x.path.startsWith('people['));
 const good=paths.length===2&&people.length===1&&paths.some(x=>x.path==='people[0].food')&&paths.some(x=>x.path==='weather.wind');
 const missing=localize({probes:{godmode:{}}},{});
 const full=localize({identity:{expectedBuild:1161},probes:{godmode:{determinismEvidence:{
  runA:{hash:'same',state:a},runB:{hash:'same',state:a},peopleDiff:0,fieldDiff:0}}}},{});
 const bad=localize({identity:{expectedBuild:1161},probes:{godmode:{determinismEvidence:{
  runA:{hash:'a',state:a},runB:{hash:'b',state:b},peopleDiff:1,fieldDiff:2}}}},{});
 const pass=good&&missing.overall==='NOT_RUN'&&full.overall==='PASS'&&bad.overall==='FAIL';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',fixturePaths:paths.map(x=>x.path),
  missingNeverPass:missing.overall,identicalSnapshots:full.overall,changedSnapshots:bad.overall},null,2));
 process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else{
 if(!args.report){console.error('Usage: node scripts/phase29-determinism-localizer.mjs --report <orchestrator-report.json> [--evidence <normalized-evidence.json>] [--out <localization.json>]');process.exitCode=2}
 else{
  const safeRead=async(file)=>{try{return{value:JSON.parse(await fs.readFile(String(file),'utf8')),status:'READ'}}catch(e){return{value:null,status:e?.code==='ENOENT'?'MISSING':'INVALID',error:String(e?.message||e)}}};
  const r=await safeRead(args.report),e=args.evidence?await safeRead(args.evidence):{value:{},status:'NOT_SUPPLIED'};
  const result=localize(r.value||{},e.value||{});
  result.inputs={report:{path:String(args.report),status:r.status,error:r.error||null},
   evidence:{path:args.evidence?String(args.evidence):null,status:e.status,error:e.error||null}};
  if(r.status!=='READ'||(args.evidence&&e.status!=='READ'))result.overall=result.overall==='FAIL'?'FAIL':'NOT_RUN';
  const out=String(args.out||'artifacts/phase29-determinism-localization.json'),parent=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';
  await fs.mkdir(parent,{recursive:true});await fs.writeFile(out,JSON.stringify(result,null,2)+'\\n');
  console.log(JSON.stringify(result,null,2));console.log('LOCALIZATION_FILE='+out);
  process.exitCode=result.overall==='PASS'?0:result.overall==='FAIL'?1:2;
 }
}

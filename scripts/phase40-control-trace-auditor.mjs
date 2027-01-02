#!/usr/bin/env node
/** Phase40: validate Phase39 arm traces and identify earliest captured transient mismatch. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
function validateIdentity(e){const i=obj(e.identity);const checks={
 rawLabel:same(i.rawLabel,i.expectedBuild),servedBuild:same(i.servedBuild,i.expectedBuild),
 servedBlob:same(i.servedBlob,i.expectedBlob),pageErrors:Array.isArray(e.pageErrors)&&e.pageErrors.length===0,
 unhandledRejections:Array.isArray(e.unhandledRejections)&&e.unhandledRejections.length===0
 };return{status:Object.values(checks).every(Boolean)?'PASS':'FAIL',checks};}
function fingerprintMap(events){const map=new Map();for(const e of arr(events)){const k=[e.arm,e.replicate,e.symbol,e.checkpoint].join('|');map.set(k,e.digest??e.contentDigest??null);}return map;}
function earliestMismatch(events){const rows=arr(events).filter(e=>e&&Number.isFinite(Number(e.minute))&&Number.isFinite(Number(e.sequence))).sort((a,b)=>Number(a.minute)-Number(b.minute)||Number(a.sequence)-Number(b.sequence));const seen=new Map();for(const e of rows){const key=[e.replicate,e.symbol].join('|'),sig=JSON.stringify([e.operation,e.beforeDigest,e.afterDigest,e.generation]);if(seen.has(key)&&seen.get(key).signature!==sig)return{event:e,previousEvent:seen.get(key).event,previousSignature:seen.get(key).signature,signature:sig};seen.set(key,{signature:sig,event:e});}return null;}
function audit(input){
 const arms=obj(input.arms),required=['F','R0','R10','R10-sham','R10-reset-control'],missing=required.filter(k=>!Array.isArray(arms[k])||arms[k].length<3);
 const all=required.flatMap(k=>arr(arms[k]).map(x=>({...x,arm:k}))),identity=all.map(x=>({arm:x.arm,replicate:x.replicate,...validateIdentity(x)}));
 const badIdentity=identity.filter(x=>x.status!=='PASS'),events=all.flatMap(x=>arr(x.firstWrites).map(e=>({...e,arm:x.arm,replicate:x.replicate})));
 const mismatch=earliestMismatch(events),coverage=obj(input.inventory).symbols;
 const inventoryComplete=Array.isArray(coverage)&&coverage.length>0&&coverage.every(x=>x.reviewed===true&&x.resetCallsite&&x.writeSitesVerified===true);
 const result={status:badIdentity.length?'IDENTITY_REJECTED':mismatch?'TRANSIENT_MISMATCH_CANDIDATE':missing.length||!inventoryComplete?'PARTIAL_UNVERIFIABLE':'TRACE_VALIDATED_NOT_CAUSAL',
  requiredArms:required,missingArmsOrReplicates:missing,identityFailures:badIdentity,inventory:{symbolCount:Array.isArray(coverage)?coverage.length:0,complete:inventoryComplete},
  earliestTransientMismatch:mismatch,armSummaries:required.map(k=>({arm:k,replicates:arr(arms[k]).length,divergent:arr(arms[k]).filter(x=>x.stateDiffCount>0).length,hashes:arr(arms[k]).map(x=>x.stateHash??null)})),
  rule:'Trace validation locates a candidate only. Causal attribution still requires reset omission/write-site proof and successful controlled repeats.'};
 if(result.status==='TRACE_VALIDATED_NOT_CAUSAL'&&!mismatch)result.status='NO_TRANSIENT_MISMATCH_CAPTURED';
 return result;
}
function selfTest(){
 const identity={rawLabel:9,expectedBuild:9,servedBuild:9,servedBlob:'blob',expectedBlob:'blob'};
 const replicate=()=>({identity,pageErrors:[],unhandledRejections:[],stateHash:'h',stateDiffCount:0,firstWrites:[{minute:1,sequence:1,symbol:'memo',operation:'set',beforeDigest:'a',afterDigest:'b',generation:1}]});
 const arms={F:[replicate(),replicate(),replicate()],R0:[replicate(),replicate(),replicate()],'R10':[replicate(),replicate(),replicate()],'R10-sham':[replicate(),replicate(),replicate()],'R10-reset-control':[replicate(),replicate(),replicate()]};
 const inventory={symbols:[{reviewed:true,resetCallsite:'resetRun',writeSitesVerified:true}]};
 const divergent=()=>({...replicate(),firstWrites:[{...replicate().firstWrites[0],afterDigest:'changed'}]});
 const good=audit({arms,inventory}),bad=audit({arms:{...arms,R10:[divergent()]},inventory});
 const mismatchAndMissing=audit({arms:{...arms,R10:[divergent()]},inventory});
 const identityOutranksMismatch=audit({arms:{...arms,R10:[{...divergent(),identity:{...identity,rawLabel:8}}]},inventory});
 const pass=good.status==='NO_TRANSIENT_MISMATCH_CAPTURED'&&bad.status==='TRANSIENT_MISMATCH_CANDIDATE'&&mismatchAndMissing.status==='TRANSIENT_MISMATCH_CANDIDATE'&&identityOutranksMismatch.status==='IDENTITY_REJECTED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,bad:bad.status,mismatchAndMissing:mismatchAndMissing.status,identityOutranksMismatch:identityOutranksMismatch.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase40-control-trace-auditor.mjs --input <phase39-experiment.json> [--out <audit.json>]');process.exitCode=2;}
else{try{const input=JSON.parse(await fs.readFile(String(args.input),'utf8')),report=audit(input),out=String(args.out||'artifacts/phase40-control-trace-audit.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='TRACE_VALIDATED_NOT_CAUSAL'||report.status==='NO_TRANSIENT_MISMATCH_CAPTURED'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}

#!/usr/bin/env node
/** Phase42: compare lifecycle boundaries and transient fingerprints across Phase39 arms. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
const required=['F','R0','R10','R10-sham','R10-reset-control'];
const resetArms=new Set(['R0','R10','R10-reset-control']);
function identityGate(run){
 const i=obj(run.identity),checks={
  rawLabel:same(i.rawLabel,i.expectedBuild),servedBuild:same(i.servedBuild,i.expectedBuild),
  servedBlob:same(i.servedBlob,i.expectedBlob),
  pageErrors:Array.isArray(run.pageErrors)&&run.pageErrors.length===0,
  unhandledRejections:Array.isArray(run.unhandledRejections)&&run.unhandledRejections.length===0
 };
 return{status:Object.values(checks).every(Boolean)?'PASS':'IDENTITY_REJECTED',checks};
}
function lifecycleGate(run,arm){
 const events=arr(run.lifecycleEvents),types=events.map(e=>e.type),requiredTypes=['worldConstructEnter','worldConstructExit','firstSimulationTick'];
 if(resetArms.has(arm))requiredTypes.push('resetEnter','resetExit');
 const missing=requiredTypes.filter(t=>!types.includes(t));
 const sorted=[...events].sort((a,b)=>(Number(a.sequence)||0)-(Number(b.sequence)||0));
 const index=t=>sorted.findIndex(e=>e.type===t);
 const order=[];
 if(resetArms.has(arm)){
  if(index('resetEnter')<0||index('resetExit')<0||index('resetEnter')>=index('resetExit'))order.push('reset enter/exit order invalid');
  if(index('resetExit')>=0&&index('worldConstructEnter')>=0&&index('resetExit')>index('worldConstructEnter'))order.push('world construction began before reset exit');
  if(index('worldConstructExit')>=0&&index('firstSimulationTick')>=0&&index('worldConstructExit')>index('firstSimulationTick'))order.push('first tick preceded world construction exit');
 }else if(index('worldConstructExit')>=0&&index('firstSimulationTick')>=0&&index('worldConstructExit')>index('firstSimulationTick'))order.push('first tick preceded world construction exit');
 return{status:missing.length||order.length?'INCOMPLETE':'COMPLETE',missing,order,types};
}
function fingerprintIndex(run){
 const m=new Map();
 for(const f of arr(run.fingerprints)){
  const k=[f.symbol,f.checkpoint].join('|');
  if(m.has(k))m.set(k,{duplicate:true,entries:[m.get(k),f]});else m.set(k,f);
 }
 return m;
}
function compareFingerprints(runs){
 const mismatches=[],checkpoints=['beforeTickOne','postReset'];
 for(let replicate=0;replicate<3;replicate++){
  const baseline=runs.F[replicate];if(!baseline)continue;
  const base=fingerprintIndex(baseline);
  for(const arm of required.filter(a=>a!=='F')){
   const current=runs[arm][replicate];if(!current)continue;
   const idx=fingerprintIndex(current);
   for(const [key,b] of base){
    const [symbol,checkpoint]=key.split('|');
    if(checkpoint!=='beforeTickOne')continue;
    const candidateCheckpoints=arm==='R10-sham'?['beforeTickOne']:checkpoints;
    for(const cp of candidateCheckpoints){
     const got=idx.get([symbol,cp].join('|'));
     if(!got||got.duplicate||b.duplicate||!same(b.digest,got.digest)){
      mismatches.push({replicate:replicate+1,arm,symbol,baselineCheckpoint:checkpoint,candidateCheckpoint:cp,baselineDigest:b.digest??null,candidateDigest:got?.digest??null,kind:!got?'MISSING_FINGERPRINT':got.duplicate||b.duplicate?'DUPLICATE_FINGERPRINT':'DIGEST_MISMATCH'});
     }
    }
   }
  }
 }
 return mismatches;
}
function firstWriteDivergences(runs){
 const out=[];
 for(let replicate=0;replicate<3;replicate++){
  const baselineRun=runs.F[replicate];if(!baselineRun)continue;
  const baseline=arr(baselineRun.firstWrites),base=new Map();
  for(const e of baseline){const k=[e.symbol,e.sequence,e.operation].join('|');if(!base.has(k))base.set(k,e);}
  for(const arm of required.filter(a=>a!=='F')){
   const candidateRun=runs[arm][replicate];if(!candidateRun)continue;
   const candidate=arr(candidateRun.firstWrites),candidateKeys=new Set();
   for(const e of candidate){
    const k=[e.symbol,e.sequence,e.operation].join('|');candidateKeys.add(k);
    const baselineEvent=base.get(k);
    if(!baselineEvent||!same(baselineEvent.beforeDigest,e.beforeDigest)||!same(baselineEvent.afterDigest,e.afterDigest)||!same(baselineEvent.generation,e.generation))
     out.push({replicate:replicate+1,arm,symbol:e.symbol,sequence:e.sequence,operation:e.operation,baseline:baselineEvent?{beforeDigest:baselineEvent.beforeDigest,afterDigest:baselineEvent.afterDigest,generation:baselineEvent.generation}:null,candidate:{beforeDigest:e.beforeDigest,afterDigest:e.afterDigest,generation:e.generation},caller:e.caller??null,kind:baselineEvent?'FIRST_WRITE_SIGNATURE_DIFFERS':'FIRST_WRITE_NOT_IN_FRESH_CONTROL'});
   }
   for(const e of baseline){
    const k=[e.symbol,e.sequence,e.operation].join('|');
    if(!candidateKeys.has(k))
     out.push({replicate:replicate+1,arm,symbol:e.symbol,sequence:e.sequence,operation:e.operation,baseline:{beforeDigest:e.beforeDigest,afterDigest:e.afterDigest,generation:e.generation},candidate:null,caller:e.caller??null,kind:'FIRST_WRITE_MISSING_FROM_CANDIDATE'});
   }
  }
 }
 return out.sort((a,b)=>a.replicate-b.replicate||Number(a.sequence)-Number(b.sequence));
}
function audit(input){
 const arms=obj(input.arms),missing=required.filter(a=>!Array.isArray(arms[a])||arms[a].length<3);
 const runs={};for(const arm of required)runs[arm]=arr(arms[arm]).slice(0,3);
 const identity=[],lifecycle=[];
 for(const arm of required)for(let i=0;i<runs[arm].length;i++){
  const run=runs[arm][i],id=identityGate(run),life=lifecycleGate(run,arm);
  identity.push({arm,replicate:i+1,...id});lifecycle.push({arm,replicate:i+1,...life});
 }
 const inventory=arr(obj(input.inventory).symbols);
 const unreviewed=inventory.filter(x=>x.reviewed!==true||x.writeSitesVerified!==true||!x.ownerScope);
 const invNames=new Set(inventory.map(x=>x.symbol));
 const fingerprints=compareFingerprints(runs),firstWrites=firstWriteDivergences(runs),fingerprintCoverageMissing=[];
 for(const arm of required)for(let i=0;i<runs[arm].length;i++){const keys=new Set(arr(runs[arm][i].fingerprints).map(x=>x.symbol+'|'+x.checkpoint));for(const row of inventory){if(!keys.has(row.symbol+'|beforeTickOne'))fingerprintCoverageMissing.push({arm,replicate:i+1,symbol:row.symbol,checkpoint:'beforeTickOne'});if(resetArms.has(arm)&&!keys.has(row.symbol+'|postReset'))fingerprintCoverageMissing.push({arm,replicate:i+1,symbol:row.symbol,checkpoint:'postReset'});}}
 const badIdentity=identity.filter(x=>x.status!=='PASS'),badLifecycle=lifecycle.filter(x=>x.status!=='COMPLETE');
 const requiredHooks=['resetEnter','resetExit','worldConstructEnter','worldConstructExit','firstSimulationTick'];
 const confirmedMismatch=fingerprints.length>0||firstWrites.length>0;
 const status=badIdentity.length?'IDENTITY_REJECTED':confirmedMismatch?'LIFECYCLE_OR_TRANSIENT_MISMATCH_CANDIDATE':
  missing.length||badLifecycle.length||!inventory.length||unreviewed.length||fingerprintCoverageMissing.length?'PARTIAL_UNVERIFIABLE':'LIFECYCLE_MATCH_NO_CAUSAL_CLAIM';
 return{status,requiredArms:required,missingArmsOrReplicates:missing,identityFailures:badIdentity,lifecycleFailures:badLifecycle,
  inventory:{count:inventory.length,reviewed:inventory.length-unreviewed.length,unreviewed:unreviewed.map(x=>x.symbol),symbols:inventory.map(x=>x.symbol)},
  fingerprintMismatches:fingerprints,fingerprintCoverageMissing,firstWriteDivergences:firstWrites,
  interpretation:'This is a differential locator, not causal proof. A mismatch identifies an arm/symbol/checkpoint candidate. Confirm exact writer, owner scope, reset omission and reproduce the disappearance in at least three controlled trials before changing runtime behavior.',
  safety:{requiredHooks,readOnly:true,rngConsumptionAllowed:false,schedulerMutationAllowed:false,runtimeMutationAllowed:false}};
}
function selfTest(){
 const identity={rawLabel:42,expectedBuild:42,servedBuild:42,servedBlob:'blob42',expectedBlob:'blob42'};
 const run=(arm)=>({identity,pageErrors:[],unhandledRejections:[],lifecycleEvents:[
  ...(resetArms.has(arm)?[{type:'resetEnter',sequence:1},{type:'resetExit',sequence:2}]:[]),
  {type:'worldConstructEnter',sequence:3},{type:'worldConstructExit',sequence:4},{type:'firstSimulationTick',sequence:5}],
  fingerprints:[{symbol:'priceCache',checkpoint:'beforeTickOne',digest:'empty'},...(resetArms.has(arm)?[{symbol:'priceCache',checkpoint:'postReset',digest:'empty'}]:[])],firstWrites:[]});
 const arms={};for(const arm of required)arms[arm]=[run(arm),run(arm),run(arm)];
 const inventory={symbols:[{symbol:'priceCache',reviewed:true,writeSitesVerified:true,ownerScope:'world'}]};
 const good=audit({arms,inventory});
 const badArms={...arms,R10:[{...run('R10'),fingerprints:[{symbol:'priceCache',checkpoint:'postReset',digest:'dirty'},{symbol:'priceCache',checkpoint:'beforeTickOne',digest:'dirty'}]},run('R10'),run('R10')]};
 const bad=audit({arms:badArms,inventory});
 const missing=audit({arms:{...arms,R0:[run('R0')]},inventory});
 const mismatchAndMissing=audit({arms:{...badArms,R0:[run('R0')]},inventory});
 const shortMismatch=audit({arms:{...arms,R10:[{...run('R10'),fingerprints:[{symbol:'priceCache',checkpoint:'beforeTickOne',digest:'dirty'}]}],R0:[run('R0')]},inventory});
 const identityOutranksMismatch=audit({arms:{...badArms,R0:[{...run('R0'),identity:{...identity,rawLabel:99}}]},inventory});
 const firstWrite={symbol:'priceCache',sequence:6,operation:'set',beforeDigest:'empty',afterDigest:'warm',generation:1,caller:'worldInit'};
 const writeArms={...arms,F:[{...run('F'),firstWrites:[firstWrite]},...arms.F.slice(1)]};
 const missingCandidateWrite=audit({arms:writeArms,inventory});
 const missingCandidateWriteDetected=missingCandidateWrite.firstWriteDivergences.some(x=>x.arm==='R10'&&x.kind==='FIRST_WRITE_MISSING_FROM_CANDIDATE'&&x.symbol==='priceCache');
 const pass=good.status==='LIFECYCLE_MATCH_NO_CAUSAL_CLAIM'&&bad.status==='LIFECYCLE_OR_TRANSIENT_MISMATCH_CANDIDATE'&&missing.status==='PARTIAL_UNVERIFIABLE'&&mismatchAndMissing.status==='LIFECYCLE_OR_TRANSIENT_MISMATCH_CANDIDATE'&&shortMismatch.status==='LIFECYCLE_OR_TRANSIENT_MISMATCH_CANDIDATE'&&identityOutranksMismatch.status==='IDENTITY_REJECTED'&&missingCandidateWriteDetected;
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,mismatch:bad.status,missing:missing.status,mismatchAndMissing:mismatchAndMissing.status,shortMismatch:shortMismatch.status,identityOutranksMismatch:identityOutranksMismatch.status,missingCandidateWriteDetected},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase42-lifecycle-differential.mjs --input <phase39-experiment.json> [--out <phase42-lifecycle-diff.json>]');process.exitCode=2;}
else{try{const input=JSON.parse(await fs.readFile(String(args.input),'utf8')),report=audit(input),out=String(args.out||'artifacts/phase42-lifecycle-differential.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='LIFECYCLE_MATCH_NO_CAUSAL_CLAIM'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}

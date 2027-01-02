#!/usr/bin/env node
/** Phase44: attribute the earliest cross-build simulation divergence to a reviewed owner candidate. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const valid=v=>v!==undefined&&v!==null;
const same=(a,b)=>valid(a)&&valid(b)&&String(a)===String(b);
const stable=v=>JSON.stringify(v,Object.keys(obj(v)).sort());
function identity(run){
 const i=obj(run.identity),checks={
  rawLabel:same(i.rawLabel,i.expectedBuild),
  servedBuild:same(i.servedBuild,i.expectedBuild),
  servedBlob:same(i.servedBlob,i.expectedBlob),
  pageErrors:Array.isArray(run.pageErrors)&&run.pageErrors.length===0,
  unhandledRejections:Array.isArray(run.unhandledRejections)&&run.unhandledRejections.length===0
 };
 return{status:Object.values(checks).every(Boolean)?'PASS':'IDENTITY_REJECTED',checks};
}
function keyEvent(e){return[e.minute,e.type,e.actorId??'',e.symbol??'',e.operation??'',e.sequence??''].join('|');}
function eventCompare(base,candidate){
 const a=arr(base.events),b=arr(candidate.events),n=Math.max(a.length,b.length);
 for(let i=0;i<n;i++){
  const x=a[i],y=b[i];
  if(!x||!y)return{index:i,minute:x?.minute??y?.minute??null,kind:!x?'EVENT_MISSING_BASELINE':'EVENT_MISSING_CANDIDATE',baseline:x??null,candidate:y??null};
  if(keyEvent(x)!==keyEvent(y)||!same(x.beforeDigest,y.beforeDigest)||!same(x.afterDigest,y.afterDigest))
   return{index:i,minute:x.minute??y.minute??null,kind:'FIRST_EVENT_DIVERGENCE',baseline:x,candidate:y};
 }
 return null;
}
function stateCompare(base,candidate){
 const a=obj(base.state),b=obj(candidate.state),keys=[...new Set([...Object.keys(a),...Object.keys(b)])].sort();
 for(const k of keys)if(JSON.stringify(a[k])!==JSON.stringify(b[k]))return{field:k,baseline:a[k]??null,candidate:b[k]??null};
 return null;
}
function resolveOwner(divergence,inventory){
 if(!divergence)return{status:'NO_DIVERGENCE',candidates:[]};
 const e=obj(divergence.candidate??divergence.baseline),items=arr(inventory),matches=items.filter(x=>
  (e.symbol&&x.symbol===e.symbol)||(e.caller&&arr(x.callers).includes(e.caller))||(e.ownerFunction&&x.ownerFunction===e.ownerFunction));
 const complete=matches.filter(x=>x.reviewed===true&&x.writeSitesVerified===true&&x.ownerScope&&x.ownerFunction&&arr(x.writeSites).length);
 return{status:complete.length===1?'SINGLE_REVIEWED_OWNER_CANDIDATE':matches.length?'AMBIGUOUS_OR_UNREVIEWED_OWNER':'NO_OWNER_MATCH',candidates:matches.map(x=>({symbol:x.symbol,ownerScope:x.ownerScope,ownerFunction:x.ownerFunction,declarationLine:x.declarationLine,writeSites:arr(x.writeSites),resetSites:arr(x.resetSites),reviewed:x.reviewed===true,writeSitesVerified:x.writeSitesVerified===true})),causalProof:false};
}
function audit(input){
 const baseline=obj(input.baseline),candidate=obj(input.candidate),runsA=arr(baseline.runs),runsB=arr(candidate.runs);
 const missing=[];if(runsA.length<3)missing.push('baseline requires >=3 replicates');if(runsB.length<3)missing.push('candidate requires >=3 replicates');
 const identityFailures=[];
 for(const [side,runs] of [['baseline',runsA],['candidate',runsB]])for(let i=0;i<Math.min(3,runs.length);i++){const g=identity(runs[i]);if(g.status!=='PASS')identityFailures.push({side,replicate:i+1,...g});}
 const metadataChecks={
  sameSeed:same(baseline.seed,candidate.seed),
  sameHorizon:same(baseline.horizonMinutes,candidate.horizonMinutes),
  sameScenario:same(baseline.scenarioHash,candidate.scenarioHash),
  distinctBuilds:!same(baseline.build,candidate.build),
  baselineBuildConsistent:runsA.slice(0,3).every(r=>same(r.identity?.expectedBuild,baseline.build)),
  candidateBuildConsistent:runsB.slice(0,3).every(r=>same(r.identity?.expectedBuild,candidate.build))
 };
 const comparisons=[];
 for(let i=0;i<Math.min(3,runsA.length,runsB.length);i++){
  const ev=eventCompare(runsA[i],runsB[i]),state=stateCompare(runsA[i],runsB[i]),first=ev|| (state?{kind:'STATE_FIELD_DIVERGENCE',...state}:null);
  comparisons.push({replicate:i+1,firstDivergence:first,ownerAttribution:resolveOwner(first,input.inventory)});
 }
 const metadataValid=Object.values(metadataChecks).every(Boolean);
 const hasDivergence=comparisons.some(x=>x.firstDivergence);
 const status=identityFailures.length?'IDENTITY_REJECTED':!metadataValid?'PARTIAL_UNVERIFIABLE':
  hasDivergence?'FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED':missing.length?'PARTIAL_UNVERIFIABLE':'NO_DIVERGENCE_IN_CAPTURED_EVIDENCE';
 const aggregate={};
 for(const c of comparisons)if(c.firstDivergence){const k=[c.firstDivergence.kind,c.firstDivergence.candidate?.symbol??c.firstDivergence.field??'unknown',c.firstDivergence.candidate?.caller??''].join('|');aggregate[k]=(aggregate[k]||0)+1;}
 return{status,metadataChecks,missing,identityFailures,comparisons,repeatability:Object.entries(aggregate).map(([signature,replicates])=>({signature,replicates,threeReplicateMatch:replicates===3})),
  regressionContext:input.regressionContext??null,
  interpretation:'The earliest captured mismatch is a localization result, not proof of a causal owner. A reviewed owner candidate requires explicit symbol/caller mapping and verified writes. Do not infer pruning causality from population totals alone.',
  safety:{readOnly:true,runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,causalClaimAllowed:false}};
}
function selfTest(){
 const run=(build,blob,events,state)=>({identity:{rawLabel:build,expectedBuild:build,servedBuild:build,servedBlob:blob,expectedBlob:blob},pageErrors:[],unhandledRejections:[],events,state});
 const make=(build,blob,variant)=>[1,2,3].map(i=>run(build,blob,[{minute:1440,type:'tick',actorId:'npc-1',symbol:variant?'priceCache':'needs',operation:'read',sequence:1,beforeDigest:'a',afterDigest:variant?'c':'b'}],{alive:variant?7:8,deaths:variant?2:1,births:variant?3:9}));
 const base={build:1162,seed:42,horizonMinutes:5256000,scenarioHash:'seed42-world',runs:make(1162,'blob1162',false)};
 const candidate={build:1169,seed:42,horizonMinutes:5256000,scenarioHash:'seed42-world',runs:make(1169,'blob1169',true)};
 const inventory=[{symbol:'priceCache',ownerScope:'world',ownerFunction:'marketTick',declarationLine:2477,writeSites:[{line:2500}],callers:['marketTick'],resetSites:[],reviewed:true,writeSitesVerified:true}];
 const good=audit({baseline:base,candidate,inventory});
 const bad=audit({baseline:base,candidate:{...candidate,seed:99},inventory});
 const short=audit({baseline:base,candidate:{...candidate,runs:candidate.runs.slice(0,1)},inventory});
 const staleWithDiff=audit({baseline:base,candidate:{...candidate,runs:candidate.runs.map((r,i)=>i===0?{...r,identity:{...r.identity,rawLabel:1168}}:r)},inventory});
 const pass=good.status==='FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED'&&good.comparisons.every(x=>x.ownerAttribution.status==='SINGLE_REVIEWED_OWNER_CANDIDATE')&&bad.status==='PARTIAL_UNVERIFIABLE'&&short.status==='FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED'&&staleWithDiff.status==='IDENTITY_REJECTED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,bad:bad.status,short:short.status,staleWithDiff:staleWithDiff.status,first:good.comparisons[0]?.firstDivergence?.kind},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase44-first-divergence-owner.mjs --input <cross-build-runs.json> [--out <phase44-report.json>]');process.exitCode=2;}
else{try{const input=JSON.parse(await fs.readFile(String(args.input),'utf8')),report=audit(input),out=String(args.out||'artifacts/phase44-first-divergence-owner.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='NO_DIVERGENCE_IN_CAPTURED_EVIDENCE'?0:2;}catch(e){console.error('PARTIAL_UNVERIFIABLE: '+String(e?.message||e));process.exitCode=2;}}

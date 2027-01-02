#!/usr/bin/env node
/** Phase47: adapt Phase44 + Phase45 evidence into a strict Phase46 input contract. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
const uniq=a=>[...new Set(a.map(String))];
function runIdentity(run){
 const i=obj(run.identity);
 return{rawLabel:i.rawLabel??null,expectedBuild:i.expectedBuild??null,servedBuild:i.servedBuild??null,servedBlob:i.servedBlob??null,expectedBlob:i.expectedBlob??null,
  pageErrors:arr(run.pageErrors),unhandledRejections:arr(run.unhandledRejections)};
}
function identityOk(i){
 return same(i.rawLabel,i.expectedBuild)&&same(i.servedBuild,i.expectedBuild)&&same(i.servedBlob,i.expectedBlob)&&
  Array.isArray(i.pageErrors)&&i.pageErrors.length===0&&Array.isArray(i.unhandledRejections)&&i.unhandledRejections.length===0;
}
function lifecycleAudit(run){
 const events=arr(run.populationEvents),seen=new Map(),errors=[];
 for(const e of events){
  const id=String(e.personId??'');if(!id){errors.push({kind:'MISSING_PERSON_ID',type:e.type??null,sequence:e.sequence??null});continue;}
  const type=String(e.type??'').toLowerCase(),terminal=['death','remove','departure'].includes(type);
  if(!['birth','death','remove','arrival','departure'].includes(type))continue;
  const key=id+'|'+type;if(seen.has(key))errors.push({kind:'DUPLICATE_LIFECYCLE_EVENT',personId:id,type,firstSequence:seen.get(key),sequence:e.sequence??null});else seen.set(key,e.sequence??null);
 }
 const terminalByPerson=new Map();
 for(const e of events){const id=String(e.personId??''),type=String(e.type??'').toLowerCase();if(id&&['death','remove','departure'].includes(type)){const prior=terminalByPerson.get(id);if(prior&&prior!==type)errors.push({kind:'CONTRADICTORY_TERMINAL_EVENTS',personId:id,types:[prior,type]});else terminalByPerson.set(id,type);}}
 return{status:errors.length?'LIFECYCLE_EVENT_CONFLICT':'PASS',errors};
}
function adapt(input){
 const p44=obj(input.phase44),p45=obj(input.phase45),raw44=obj(input.phase44Input),raw45=obj(input.phase45Input);
 const base=obj(raw44.baseline),candidate=obj(raw44.candidate),baseRuns=arr(base.runs),candidateRuns=arr(candidate.runs),ledgerRuns=arr(raw45.runs);
 const comparisons=arr(p44.comparisons),ledgerReports=arr(p45.reports);
 const missing=[];
 if(baseRuns.length<3||candidateRuns.length<3||ledgerRuns.length<3||comparisons.length<3||ledgerReports.length<3)missing.push('at least three aligned baseline/candidate/ledger replicates and reports are required');
 const output=[],errors=[];
 if(!same(base.seed,candidate.seed)||!same(base.horizonMinutes,candidate.horizonMinutes)||!same(base.scenarioHash,candidate.scenarioHash))errors.push({kind:'PHASE44_CROSS_BUILD_METADATA_MISMATCH'});
 if(same(base.build,candidate.build))errors.push({kind:'BUILDS_NOT_DISTINCT'});
 for(let n=0;n<3;n++){
  const cr=candidateRuns[n],lr=ledgerRuns[n],cmp=comparisons[n],ledger=ledgerReports[n];
  if(!cr||!lr||!cmp||!ledger){continue;}
  const bi=runIdentity(baseRuns[n]),ci=runIdentity(cr),li=runIdentity(lr);
  if(!identityOk(bi)||!same(bi.expectedBuild,base.build))errors.push({replicate:n+1,kind:'BASELINE_IDENTITY_REJECTED'});
  if(!identityOk(ci)||!identityOk(li))errors.push({replicate:n+1,kind:'IDENTITY_REJECTED',candidateIdentityValid:identityOk(ci),ledgerIdentityValid:identityOk(li)});
  if(JSON.stringify([ci.rawLabel,ci.expectedBuild,ci.servedBuild,ci.servedBlob,ci.expectedBlob])!==JSON.stringify([li.rawLabel,li.expectedBuild,li.servedBuild,li.servedBlob,li.expectedBlob]))errors.push({replicate:n+1,kind:'CANDIDATE_LEDGER_IDENTITY_MISMATCH'});
  const candidateId=cr.replicateId??null,ledgerId=lr.replicateId??null;
  if(candidateId!==null&&ledgerId!==null&&!same(candidateId,ledgerId))errors.push({replicate:n+1,kind:'REPLICATE_ID_MISMATCH',candidateId,ledgerId});
  if(!same(ci.expectedBuild,candidate.build))errors.push({replicate:n+1,kind:'CANDIDATE_BUILD_MISMATCH',expected:candidate.build,actual:ci.expectedBuild});
  if(!same(li.expectedBuild,ci.expectedBuild)||!same(li.expectedBlob,ci.expectedBlob))errors.push({replicate:n+1,kind:'MIXED_BUILD_EVIDENCE'});
  const div=obj(cmp.firstDivergence),event=obj(div.candidate??div.baseline);
  const attribution=obj(cmp.ownerAttribution),owners=arr(attribution.candidates);
  const owner=owners.length===1?owners[0]:{};
  const ids=uniq(arr(event.personIds).concat(event.personId!==undefined?[event.personId]:[]).filter(v=>v!==null&&String(v).trim()!==''));
  const life=lifecycleAudit(lr);
  if(life.status!=='PASS')errors.push({replicate:n+1,kind:'LIFECYCLE_EVENT_CONFLICT',details:life.errors});
  if(!ids.length)errors.push({replicate:n+1,kind:'DIVERGENCE_PERSON_ID_MISSING'});
  const lifecycleIds=new Set(arr(lr.populationEvents).map(e=>String(e.personId??'')).filter(Boolean));
  const unlinkedIds=ids.filter(id=>!lifecycleIds.has(id));
  if(unlinkedIds.length)errors.push({replicate:n+1,kind:'DIVERGENCE_PERSON_NOT_IN_LIFECYCLE_LEDGER',personIds:unlinkedIds});
  const ledgerStatus=ledger.status??'MISSING';
  if(ledgerStatus!=='POPULATION_LEDGER_RECONCILED')errors.push({replicate:n+1,kind:'POPULATION_LEDGER_NOT_RECONCILED',status:ledgerStatus});
  output.push({replicateId:String(cr.replicateId??lr.replicateId??('replicate-'+(n+1))),identity:ci,pageErrors:ci.pageErrors,unhandledRejections:ci.unhandledRejections,
   firstDivergence:div,owner:{symbol:owner.symbol??null,ownerScope:owner.ownerScope??null,ownerFunction:owner.ownerFunction??null,writeSites:arr(owner.writeSites),resetSites:arr(owner.resetSites),reviewed:owner.reviewed===true,writeSitesVerified:owner.writeSitesVerified===true},
   populationLedger:{status:ledgerStatus,anomalies:obj(ledger.anomalies)},populationImpact:{personIds:ids,lifecycleAudit:life}});
 }
 const identityFailures=errors.some(e=>['IDENTITY_REJECTED','BASELINE_IDENTITY_REJECTED','CANDIDATE_LEDGER_IDENTITY_MISMATCH','CANDIDATE_BUILD_MISMATCH','MIXED_BUILD_EVIDENCE'].includes(e.kind));
 const conflicts=errors.some(e=>e.kind==='LIFECYCLE_EVENT_CONFLICT');
 const status=identityFailures?'IDENTITY_REJECTED':conflicts?'LIFECYCLE_EVENT_CONFLICT':missing.length||errors.length||output.length!==3?'PARTIAL_UNVERIFIABLE':'ADAPTER_READY';
 return{schemaVersion:1,status,source:{phase44Status:p44.status??null,phase45Status:p45.status??null,baselineBuild:base.build??null,candidateBuild:candidate.build??null,seed:candidate.seed??null,horizonMinutes:candidate.horizonMinutes??null,scenarioHash:candidate.scenarioHash??null},
  missing,errors,replicates:output,contract:{target:'Phase46 --input',minimumReplicates:3,identityBoundToCandidateAndLedger:true,perPersonLifecycleIds:true,mixedBuildsRejected:true,missingFieldsInvented:false},
  safety:{readOnly:true,runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,causalClaimAllowed:false}};
}
function selfTest(){
 const make=(n)=>{const identity={rawLabel:1169,expectedBuild:1169,servedBuild:1169,servedBlob:'blob-1169',expectedBlob:'blob-1169'};
 const event={minute:1440,type:'remove',personId:'npc-'+n,symbol:'people',caller:'populationOwner',sequence:12};
 const run={replicateId:'r'+n,identity,pageErrors:[],unhandledRejections:[],populationEvents:[{type:'birth',personId:'npc-'+n,sequence:1},{type:'remove',personId:'npc-'+n,sequence:12}]};
 return{candidateRun:{...run,events:[event]},ledgerRun:run,comparison:{firstDivergence:{kind:'FIRST_EVENT_DIVERGENCE',candidate:event},ownerAttribution:{candidates:[{symbol:'people',ownerScope:'world',ownerFunction:'populationOwner',writeSites:[{line:1}],reviewed:true,writeSitesVerified:true}]}},ledgerReport:{status:'POPULATION_LEDGER_RECONCILED',anomalies:{}}};};
 const triples=[1,2,3].map(make),baselineRuns=[1,2,3].map(n=>({identity:{rawLabel:1162,expectedBuild:1162,servedBuild:1162,servedBlob:'blob-1162',expectedBlob:'blob-1162'},pageErrors:[],unhandledRejections:[],events:[]}));
 const phase44Input={baseline:{build:1162,seed:42,horizonMinutes:525600,scenarioHash:'s',runs:baselineRuns},candidate:{build:1169,seed:42,horizonMinutes:525600,scenarioHash:'s',runs:triples.map(x=>x.candidateRun)}};
 const phase45Input={runs:triples.map(x=>x.ledgerRun)};
 const phase44={status:'FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED',comparisons:triples.map(x=>x.comparison)};
 const phase45={status:'POPULATION_LEDGER_RECONCILED',reports:triples.map(x=>x.ledgerReport)};
 const good=adapt({phase44Input,phase45Input,phase44,phase45});
 const mixed=adapt({phase44Input,phase45Input:{runs:phase45Input.runs.map((r,i)=>i===2?{...r,identity:{...r.identity,expectedBuild:1168}}:r)},phase44,phase45});
 const duplicate=adapt({phase44Input,phase45Input:{runs:phase45Input.runs.map((r,i)=>i===0?{...r,populationEvents:[...r.populationEvents,{type:'remove',personId:'npc-1',sequence:13}]}:r)},phase44,phase45});
 const missing=adapt({phase44Input,phase45Input:{runs:phase45Input.runs.slice(0,1)},phase44,phase45:{...phase45,reports:phase45.reports.slice(0,1)}});
 const misaligned=adapt({phase44Input,phase45Input:{runs:phase45Input.runs.map((r,i)=>i===2?{...r,replicateId:'wrong-r3'}:r)},phase44,phase45});
 const pass=good.status==='ADAPTER_READY'&&mixed.status==='IDENTITY_REJECTED'&&duplicate.status==='LIFECYCLE_EVENT_CONFLICT'&&missing.status==='PARTIAL_UNVERIFIABLE'&&misaligned.status==='PARTIAL_UNVERIFIABLE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,mixedBuild:mixed.status,duplicateLifecycle:duplicate.status,replicateAlignment:misaligned.status,missing:missing.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args['phase44-input']||!args['phase44-report']||!args['phase45-input']||!args['phase45-report']){console.error('Usage: node scripts/phase47-population-regression-evidence-adapter.mjs --phase44-input <raw-cross-build.json> --phase44-report <phase44-report.json> --phase45-input <raw-population-ledger.json> --phase45-report <phase45-report.json> [--out <phase46-input.json>]');process.exitCode=2;}
else{try{const read=async p=>JSON.parse(await fs.readFile(String(p),'utf8'));const input={phase44Input:await read(args['phase44-input']),phase44:await read(args['phase44-report']),phase45Input:await read(args['phase45-input']),phase45:await read(args['phase45-report'])};const report=adapt(input),out=String(args.out||'artifacts/phase46-adapted-input.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='ADAPTER_READY'?0:2;}catch(e){console.error(JSON.stringify({status:'PARTIAL_UNVERIFIABLE',error:String(e?.message||e)},null,2));process.exitCode=2;}}

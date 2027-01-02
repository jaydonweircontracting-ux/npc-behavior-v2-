#!/usr/bin/env node
/** Phase46: close population regression evidence across first divergence, person ledger and reviewed owner. */
import fs from 'node:fs/promises';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
function identity(run){
 const i=obj(run.identity),checks={rawLabel:same(i.rawLabel,i.expectedBuild),servedBuild:same(i.servedBuild,i.expectedBuild),servedBlob:same(i.servedBlob,i.expectedBlob),
  pageErrors:Array.isArray(run.pageErrors)&&run.pageErrors.length===0,unhandledRejections:Array.isArray(run.unhandledRejections)&&run.unhandledRejections.length===0};
 return{status:Object.values(checks).every(Boolean)?'PASS':'IDENTITY_REJECTED',checks};
}
function classify(rep){
 const d=obj(rep.firstDivergence),ledger=obj(rep.populationLedger),owner=obj(rep.owner),kind=String(d.kind||'');
 const event=obj(d.candidate??d.baseline),eventType=String(event.type??event.operation??'').toLowerCase();
 const removal=eventType.includes('remove')||eventType.includes('prun')||eventType.includes('death');
 const birthGate=eventType.includes('birth')||eventType.includes('reproduc')||eventType.includes('fertil');
 const hasDivergence=Object.keys(d).length>0;
 const ledgerStatus=ledger.status??'MISSING';
 const ownerComplete=owner.reviewed===true&&owner.writeSitesVerified===true&&nonblank(owner.symbol)&&nonblank(owner.ownerScope)&&nonblank(owner.ownerFunction)&&arr(owner.writeSites).length>0;
 const personIds=arr(event.personIds).length?arr(event.personIds):event.personId?[event.personId]:[];
 return{hasDivergence,kind,eventType,minute:event.minute??d.minute??null,sequence:event.sequence??null,symbol:event.symbol??owner.symbol??null,caller:event.caller??null,
  owner:{symbol:owner.symbol??null,ownerScope:owner.ownerScope??null,ownerFunction:owner.ownerFunction??null,writeSites:arr(owner.writeSites),resetSites:arr(owner.resetSites),complete:ownerComplete},
  ledgerStatus,ledgerAnomalies:obj(ledger.anomalies),personIds,removal,birthGate,repeatSignature:[kind,event.symbol??owner.symbol??'',event.caller??owner.ownerFunction??'',eventType].join('|')};
}
function audit(input){
 const reps=arr(input.replicates),missing=reps.length<3?['three independent matched replicates required']:[];
 const identityFailures=reps.map((r,i)=>({replicate:i+1,...identity(r)})).filter(x=>x.status!=='PASS');
 const results=reps.map((r,i)=>({replicate:i+1,...classify(r)}));
 const signatures=results.filter(x=>x.hasDivergence).map(x=>x.repeatSignature);
 const repeated=signatures.length>=3&&new Set(signatures.slice(0,3)).size===1;
 const allOwner=results.length>=3&&results.slice(0,3).every(x=>x.owner.complete);
 const allLedger=results.length>=3&&results.slice(0,3).every(x=>x.ledgerStatus==='POPULATION_LEDGER_RECONCILED');
 const removalConfirmed=results.length>=3&&results.slice(0,3).every(x=>x.removal);
 const birthGateConfirmed=results.length>=3&&results.slice(0,3).every(x=>x.birthGate);
 const explicitPersonImpact=results.length>=3&&results.slice(0,3).every(x=>x.personIds.length>0);
 const confirmedFinding=repeated&&identityFailures.length===0&&allOwner&&allLedger&&(removalConfirmed||birthGateConfirmed)&&explicitPersonImpact;
 const partial=missing.length||identityFailures.length||results.length<3||!allLedger||!allOwner||!repeated;
 const status=confirmedFinding?'REPEATED_POPULATION_OWNER_PATH_CONFIRMED':
  results.some(x=>x.hasDivergence&&(x.removal||x.birthGate))?'POPULATION_CAUSAL_CANDIDATE':
  partial?'PARTIAL_UNVERIFIABLE':'NO_POPULATION_CAUSAL_PATH_ESTABLISHED';
 return{status,missing,identityFailures,summary:{replicates:reps.length,repeatedFirstDivergence:repeated,allLedgersReconciled:allLedger,allOwnersReviewed:allOwner,explicitRemovalPath:removalConfirmed,explicitBirthGatePath:birthGateConfirmed,personImpactCaptured:explicitPersonImpact},
  replicates:results,requiredNextEvidence:confirmedFinding?[]:['same earliest divergence across >=3 replicates','person IDs tied to birth/death/removal event','reconciled population ledger','reviewed owner scope/function and complete write sites'],
  conclusion:confirmedFinding?'A repeated population-affecting event is tied to the same reviewed owner path across the supplied replicates. This is strong causal-path evidence, not proof that the behavior is unintended; inspect the owner policy and expected semantics before repair.':'Do not attribute the #1169 population regression to pruning from final totals. The first divergence, identity ledger and exact owner must agree.',
  safety:{runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false}};
}
function selfTest(){
 const make=(id)=>({identity:{rawLabel:46,expectedBuild:46,servedBuild:46,servedBlob:'blob46',expectedBlob:'blob46'},pageErrors:[],unhandledRejections:[],
  firstDivergence:{kind:'FIRST_EVENT_DIVERGENCE',candidate:{type:'remove',symbol:'people',caller:'prunePopulation',ownerFunction:'prunePopulation',minute:100,sequence:22,personId:id}},
  populationLedger:{status:'POPULATION_LEDGER_RECONCILED',anomalies:{}},
  owner:{symbol:'people',ownerScope:'worldState',ownerFunction:'prunePopulation',reviewed:true,writeSitesVerified:true,writeSites:[{line:100}]}
 });
 const good=audit({replicates:[make('npc-a'),make('npc-b'),make('npc-c')]});
 const incomplete=audit({replicates:[make('npc-a')]});
 const unowned=audit({replicates:[make('npc-a'),make('npc-b'),{...make('npc-c'),owner:{symbol:'people'}}]});
 const stale=audit({replicates:[make('npc-a'),make('npc-b'),{...make('npc-c'),identity:{rawLabel:45,expectedBuild:46,servedBuild:46,servedBlob:'blob46',expectedBlob:'blob46'}}]});
 const pass=good.status==='REPEATED_POPULATION_OWNER_PATH_CONFIRMED'&&incomplete.status==='POPULATION_CAUSAL_CANDIDATE'&&unowned.status==='POPULATION_CAUSAL_CANDIDATE'&&stale.status==='POPULATION_CAUSAL_CANDIDATE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,incomplete:incomplete.status,unowned:unowned.status,staleIdentity:stale.status},null,2));process.exitCode=pass?0:1;
}
if(args['self-test'])selfTest();
else if(!args.input){console.error('Usage: node scripts/phase46-population-causal-closure.mjs --input <phase46-evidence.json> [--out <phase46-report.json>]');process.exitCode=2;}
else{try{const input=JSON.parse(await fs.readFile(String(args.input),'utf8')),report=audit(input),out=String(args.out||'artifacts/phase46-population-causal-closure.json'),dir=out.includes('/')?out.slice(0,out.lastIndexOf('/')):'.';await fs.mkdir(dir,{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='REPEATED_POPULATION_OWNER_PATH_CONFIRMED'?0:2;}catch(e){console.error(JSON.stringify({status:'PARTIAL_UNVERIFIABLE',error:String(e?.message||e)},null,2));process.exitCode=2;}}

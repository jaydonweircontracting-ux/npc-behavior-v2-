#!/usr/bin/env node
/** Phase50: independently validate the Phase44 -> 45 -> 47 -> 46 -> 48 artifact provenance chain. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const required=['phase44-input','phase44-report','phase45-input','phase45-report','phase47-report','phase46-report','phase48-receipt'];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
const sha256=async file=>crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
const readJson=async file=>JSON.parse(await fs.readFile(file,'utf8'));
function inspectChain({phase44Input,phase44Report,phase45Input,phase45Report,phase47Report,phase46Report,phase48Receipt,hashes}){
 const findings=[],checks={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 const p44=obj(phase44Report),p45=obj(phase45Report),p47=obj(phase47Report),p46=obj(phase46Report),p48=obj(phase48Receipt);
 const b=obj(obj(phase44Input).baseline),c=obj(obj(phase44Input).candidate),r44=arr(b.runs),c44=arr(c.runs),r45=arr(obj(phase45Input).runs);
 const cmp=arr(p44.comparisons),led=arr(p45.reports),adapt=arr(p47.replicates),closure=arr(p46.replicates);
 const expectedSources={'phase44-input':hashes?.['phase44-input'],'phase44-report':hashes?.['phase44-report'],'phase45-input':hashes?.['phase45-input'],'phase45-report':hashes?.['phase45-report']};
 const receiptSources=obj(p48.sourceHashes);
 for(const [k,v] of Object.entries(expectedSources))add('receipt_source_hash_'+k,!!v&&same(receiptSources[k],v),{receipt:receiptSources[k]??null,actual:v??null});
 add('phase47_adapter_hash',!!hashes?.['phase47-report']&&same(obj(p48.adapter).reportSha256,hashes['phase47-report']),{receipt:obj(p48.adapter).reportSha256??null,actual:hashes?.['phase47-report']??null});
 add('phase46_report_hash',!!hashes?.['phase46-report']&&same(obj(p48.phase46).reportSha256,hashes['phase46-report']),{receipt:obj(p48.phase46).reportSha256??null,actual:hashes?.['phase46-report']??null});
 add('phase48_completion',(p48.status==='PHASE46_CONFIRMED_PATH_REVIEW_REQUIRED'||p48.status==='PHASE46_COMPLETED_REVIEW_REQUIRED')&&obj(p48.phase46).invoked===true,{status:p48.status??null,phase46Invoked:obj(p48.phase46).invoked===true});\n add('phase48_status_binding',same(obj(p48.adapter).status,p47.status)&&same(obj(p48.phase46).status,p46.status),{receiptAdapter:obj(p48.adapter).status??null,adapter:p47.status??null,receiptPhase46:obj(p48.phase46).status??null,phase46:p46.status??null});
 add('phase44_report_shape',!!p44.status&&cmp.length===3,{status:p44.status??null,comparisons:cmp.length});
 add('phase45_report_shape',!!p45.status&&led.length===3,{status:p45.status??null,reports:led.length});
 add('raw_replicate_alignment',r44.length>=3&&c44.length===3&&r45.length===3&&cmp.length===3&&led.length===3,{baseline:r44.length,candidate:c44.length,ledger:r45.length,comparisons:cmp.length,ledgerReports:led.length});
 add('phase47_ready',p47.status==='ADAPTER_READY'&&adapt.length===3,{status:p47.status??null,replicates:adapt.length});
 add('phase47_source_statuses',same(obj(p47.source).phase44Status,p44.status)&&same(obj(p47.source).phase45Status,p45.status),{phase47:obj(p47.source),phase44:p44.status??null,phase45:p45.status??null});
 const ids=adapt.map(x=>String(x.replicateId??''));
 add('phase47_unique_replicate_ids',ids.length===3&&ids.every(Boolean)&&new Set(ids).size===3,ids);
 add('phase46_three_replicates',closure.length===3,{count:closure.length,status:p46.status??null});
 const align=[];
 for(let i=0;i<3;i++){
  const ar=adapt[i],lr=r45[i],cr=c44[i],br=r44[i],aId=obj(ar?.identity),lId=obj(lr?.identity),cId=obj(cr?.identity),bId=obj(br?.identity),f=obj(closure[i]),fId=obj(f.identity);
  const fields=['rawLabel','expectedBuild','servedBuild','servedBlob','expectedBlob'];
  const baselineMatches=fields.every(k=>bId[k]!==undefined&&bId[k]!==null)&&same(bId.rawLabel,bId.expectedBuild)&&same(bId.servedBuild,bId.expectedBuild)&&same(bId.servedBlob,bId.expectedBlob)&&same(bId.expectedBuild,b.build);\n  const closureIdentity=obj(f.identity),closureChecks=obj(closureIdentity.checks);\n  const closureMatches=closureIdentity.status==='PASS'&&Object.keys(closureChecks).length>0&&Object.values(closureChecks).every(Boolean);\n  const runIdsMatch=(!cr?.replicateId||same(cr.replicateId,ar?.replicateId))&&(!lr?.replicateId||same(lr.replicateId,ar?.replicateId));\n  align.push({replicate:i+1,adapterId:ar?.replicateId??null,candidateMatches:fields.every(k=>same(aId[k],cId[k])),ledgerMatches:fields.every(k=>same(aId[k],lId[k])),baselineMatches,closureMatches,runIdsMatch});
 }
 add('replicate_identity_continuity',align.every(x=>x.candidateMatches&&x.ledgerMatches&&x.baselineMatches&&x.closureMatches&&x.runIdsMatch),align);
 add('phase47_contract',obj(p47.contract).identityBoundToCandidateAndLedger===true&&obj(p47.contract).mixedBuildsRejected===true&&obj(p47.contract).missingFieldsInvented===false,{contract:p47.contract??null});
 add('phase48_gate_passed',obj(p48.adapter).gate?.pass===true&&obj(p48.adapter).exitCode===0,{adapter:obj(p48.adapter)});
 const status=findings.length?'ARTIFACT_CHAIN_REJECTED':'ARTIFACT_CHAIN_VALIDATED';
 return{schemaVersion:1,status,checks,findings,replicateIdentityContinuity:align,sourceHashes:{...hashes},summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},
 interpretation:findings.length?'The artifact chain is not trusted. Do not use the Phase46 finding for runtime decisions until every provenance and alignment failure is resolved.':'The supplied Phase44/45/47/46 artifacts are internally linked to the Phase48 receipt by matching hashes and replicate identities. This validates artifact provenance only, not causal correctness or permission to change runtime.',
 safety:{readOnly:true,runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false}};
}
function selfTest(){
 const hashes={'phase44-input':'h1','phase44-report':'h2','phase45-input':'h3','phase45-report':'h4','phase47-report':'h5','phase46-report':'h6'};
 const ident=(build,blob)=>({rawLabel:build,expectedBuild:build,servedBuild:build,servedBlob:blob,expectedBlob:blob});
 const baseRuns=[1,2,3].map(()=>({identity:ident(1162,'b0')})),candRuns=[1,2,3].map(()=>({identity:ident(1169,'b1')})),ledgerRuns=[1,2,3].map((_,i)=>({replicateId:'r'+(i+1),identity:ident(1169,'b1')}));
 const p44={status:'FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED',comparisons:[{},{},{}]},p45={status:'POPULATION_LEDGER_RECONCILED',reports:[{},{},{}]};
 const p47={status:'ADAPTER_READY',source:{phase44Status:p44.status,phase45Status:p45.status},replicates:ledgerRuns.map(r=>({replicateId:r.replicateId,identity:r.identity})),contract:{identityBoundToCandidateAndLedger:true,mixedBuildsRejected:true,missingFieldsInvented:false}};
 const p46={status:'POPULATION_CAUSAL_CANDIDATE',replicates:ledgerRuns.map((r,i)=>({replicate:i+1,identity:{status:'PASS',checks:{rawLabel:true,servedBuild:true,servedBlob:true,pageErrors:true,unhandledRejections:true}}}))};
 const p48={status:'PHASE46_COMPLETED_REVIEW_REQUIRED',sourceHashes:{'phase44-input':'h1','phase44-report':'h2','phase45-input':'h3','phase45-report':'h4'},adapter:{exitCode:0,status:'ADAPTER_READY',reportSha256:'h5',gate:{pass:true}},phase46:{invoked:true,status:'POPULATION_CAUSAL_CANDIDATE',reportSha256:'h6'}};
 const input={phase44Input:{baseline:{build:1162,runs:baseRuns},candidate:{build:1169,runs:candRuns}},phase44Report:p44,phase45Input:{runs:ledgerRuns},phase45Report:p45,phase47Report:p47,phase46Report:p46,phase48Receipt:p48,hashes};
 const good=inspectChain(input),tampered=inspectChain({...input,hashes:{...hashes,'phase47-report':'wrong'}});
 const swapped=inspectChain({...input,phase46Report:{...p46,replicates:p46.replicates.map((r,i)=>i===1?{...r,identity:ident(1168,'bX')}:r)}});
 const blocked=inspectChain({...input,phase48Receipt:{...p48,status:'PHASE46_BLOCKED_ADAPTER_NOT_READY'}});
 const pass=good.status==='ARTIFACT_CHAIN_VALIDATED'&&tampered.status==='ARTIFACT_CHAIN_REJECTED'&&swapped.status==='ARTIFACT_CHAIN_REJECTED'&&blocked.status==='ARTIFACT_CHAIN_REJECTED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,tamperedHash:tampered.status,swappedReplicate:swapped.status,blockedReceipt:blocked.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const absent=required.filter(k=>!args[k]);
 if(absent.length){console.error('Usage: node scripts/phase50-artifact-chain-validator.mjs --phase44-input <raw.json> --phase44-report <report.json> --phase45-input <raw.json> --phase45-report <report.json> --phase47-report <adapter.json> --phase46-report <closure.json> --phase48-receipt <receipt.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(required.map(k=>[k,String(args[k])])),hashes={};
 for(const [k,file] of Object.entries(files))hashes[k]=await sha256(file);
 const data={};
 for(const [k,file] of Object.entries(files))data[k.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=await readJson(file);
 const report=inspectChain({...data,hashes}),out=String(args.out||'artifacts/phase50-artifact-chain-validation.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='ARTIFACT_CHAIN_VALIDATED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'ARTIFACT_CHAIN_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

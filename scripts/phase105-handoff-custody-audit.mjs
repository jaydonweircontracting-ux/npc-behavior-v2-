#!/usr/bin/env node
/** Phase105: audit package custody continuity and independent custodian separation. Read-only; no recovery execution. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const eventDigest=e=>{const x={...e};delete x.eventSha256;return sha(canonical(x));};
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase104,custodyLog,hashes,now=Date.now()}){
 const p=obj(phase104),log=obj(custodyLog),events=arr(log.events),findings=[],ids=new Set(),custodians=new Set();
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('phase104_package_verified',p.status==='RECOVERY_HANDOFF_PACKAGE_VERIFIED'&&hash(hashes.phase104)&&arr(p.findings).length===0&&p.summary?.failed===0&&p.authority?.recoveryExecutionAuthorized===false&&p.authority?.executionEnabled===false&&p.authority?.executionInvoked===false&&p.authority?.archiveMutated===false&&p.authority?.runtimeMutationAllowed===false,{status:p.status??null,failed:p.summary?.failed??null});
 const packageHash=p.sourceHashes?.packageSha256,packageId=p.packageId;
 add('custody_log_bound_to_verified_package',hash(packageHash)&&hash(hashes.log)&&log.phase104ReportSha256===hashes.phase104&&log.packageSha256===packageHash&&log.packageId===packageId&&text(log.logId)&&text(log.initialCustodian)&&text(log.finalCustodian),{packageId:log.packageId??null,packageHashMatches:log.packageSha256===packageHash});
 let prior=log.initialCustodian,priorTime=-Infinity,priorDigest=null,sequenceOk=true,chainOk=true,continuityOk=true;
 const forbidden=[p.operator,p.recoveryOwner,p.finalApprover,p.witness].filter(text);
 for(let i=0;i<events.length;i++){
  const e=obj(events[i]),time=Date.parse(e.transferredAt),idOk=text(e.custodyEventId)&&!ids.has(e.custodyEventId),seqOk=e.sequence===i+1,actorOk=text(e.fromCustodian)&&text(e.toCustodian)&&e.fromCustodian===prior&&e.toCustodian!==e.fromCustodian&&!forbidden.includes(e.fromCustodian)&&!forbidden.includes(e.toCustodian),eventPackageOk=e.packageSha256===packageHash,eventChainOk=(i===0?e.previousEventSha256===null:e.previousEventSha256===priorDigest)&&hash(e.eventSha256)&&e.eventSha256===eventDigest(e),timeOk=Number.isFinite(time)&&time>priorTime&&time<=now;
  if(!idOk||!seqOk||!actorOk||!eventPackageOk||!eventChainOk||!timeOk)findings.push({check:'custody_event_integrity',index:i,eventId:e.custodyEventId??null,idOk,seqOk,actorOk,eventPackageOk,eventChainOk,timeOk});
  if(text(e.custodyEventId))ids.add(e.custodyEventId);if(text(e.fromCustodian))custodians.add(e.fromCustodian);if(text(e.toCustodian))custodians.add(e.toCustodian);
  sequenceOk&&=seqOk;chainOk&&=eventChainOk;continuityOk&&=actorOk;
  prior=e.toCustodian;priorTime=time;priorDigest=e.eventSha256;
 }
 add('complete_custody_sequence',events.length>=2&&log.eventCount===events.length&&sequenceOk&&ids.size===events.length&&text(log.finalCustodian)&&prior===log.finalCustodian,{eventCount:events.length,declaredEventCount:log.eventCount??null,uniqueEventIds:ids.size,finalCustodian:prior??null,declaredFinal:log.finalCustodian??null});
 add('independent_custody_roles',custodians.size>=3&&[...custodians].every(x=>!forbidden.includes(x))&&text(p.operator)&&text(p.recoveryOwner)&&text(p.finalApprover)&&text(p.witness),{custodianCount:custodians.size,excludedRoles:forbidden});
 add('custody_log_safety_interlock',log.executionEnabled===false&&log.executionInvoked===false&&log.archiveMutationPerformed===false&&log.productionWritePerformed===false&&log.runtimeMutationPerformed===false,{executionEnabled:log.executionEnabled??null,executionInvoked:log.executionInvoked??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RECOVERY_HANDOFF_CUSTODY_AUDIT_PASSED':'RECOVERY_HANDOFF_CUSTODY_AUDIT_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase104Sha256:hashes.phase104,custodyLogSha256:hashes.log},packageId:packageId??null,packageSha256:packageHash??null,logId:log.logId??null,eventCount:events.length,uniqueCustodianCount:custodians.size,finalCustodian:log.finalCustodian??null,findings,summary:{failed:findings.length,eventCount:events.length},authority:{custodyAuditOnly:true,recoveryExecutionAuthorized:false,recoveryExecutedByVerifier:false,executionEnabled:false,executionInvoked:false,archiveMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),h={phase104:'a'.repeat(64),log:'b'.repeat(64),package:'c'.repeat(64)},phase104={status:'RECOVERY_HANDOFF_PACKAGE_VERIFIED',packageId:'package-1',operator:'operator-a',recoveryOwner:'owner-b',finalApprover:'approver-c',witness:'witness-d',sourceHashes:{packageSha256:h.package},findings:[],summary:{failed:0},authority:{recoveryExecutionAuthorized:false,executionEnabled:false,executionInvoked:false,archiveMutated:false,runtimeMutationAllowed:false}};
 const make=(seq,from,to,previous,minutes)=>{const e={custodyEventId:'event-'+seq,sequence:seq,fromCustodian:from,toCustodian:to,action:'TRANSFER_PACKAGE_CUSTODY',transferredAt:new Date(now-(3-minutes)*60000).toISOString(),packageSha256:h.package,previousEventSha256:previous};e.eventSha256=eventDigest(e);return e;};
 const e1=make(1,'assembler-e','custodian-f',null,0),e2=make(2,'custodian-f','custodian-g',e1.eventSha256,1),events=[e1,e2],custodyLog={phase104ReportSha256:h.phase104,packageSha256:h.package,packageId:'package-1',logId:'custody-1',initialCustodian:'assembler-e',finalCustodian:'custodian-g',eventCount:2,events,executionEnabled:false,executionInvoked:false,archiveMutationPerformed:false,productionWritePerformed:false,runtimeMutationPerformed:false},input={phase104,custodyLog,hashes:h,now},good=evaluate(input),tamper=evaluate({...input,custodyLog:{...custodyLog,events:[e1,{...e2,toCustodian:'intruder'}]}}),reorder=evaluate({...input,custodyLog:{...custodyLog,events:[e2,e1]}}),duplicate=evaluate({...input,custodyLog:{...custodyLog,events:[e1,{...e2,custodyEventId:e1.custodyEventId}]}}),sameActor=evaluate({...input,custodyLog:{...custodyLog,events:[e1,{...e2,fromCustodian:'owner-b',eventSha256:'0'.repeat(64)}]}}),wrongPackage=evaluate({...input,custodyLog:{...custodyLog,packageSha256:'0'.repeat(64)}}),enabled=evaluate({...input,custodyLog:{...custodyLog,executionEnabled:true}});
 const pass=good.status==='RECOVERY_HANDOFF_CUSTODY_AUDIT_PASSED'&&[tamper,reorder,duplicate,sameActor,wrongPackage,enabled].every(x=>x.status==='RECOVERY_HANDOFF_CUSTODY_AUDIT_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,tamperedEvent:tamper.status,reorderedEvents:reorder.status,duplicateEventId:duplicate.status,roleCollision:sameActor.status,packageMismatch:wrongPackage.status,executionEnabled:enabled.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase104||!args.custody||!args.out){console.error('Usage: node scripts/phase105-handoff-custody-audit.mjs --phase104 artifacts/phase104/package-verification-report.json --custody artifacts/phase105/custody-log.json --out artifacts/phase105/custody-audit-report.json');process.exitCode=2;return;}
 const paths={phase104:file(String(args.phase104)),custody:file(String(args.custody))},[phase104,custodyLog]=await Promise.all([read(paths.phase104),read(paths.custody)]),hashes={phase104:sha(await fs.readFile(paths.phase104)),log:sha(await fs.readFile(paths.custody))},report=evaluate({phase104,custodyLog,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RECOVERY_HANDOFF_CUSTODY_AUDIT_PASSED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RECOVERY_HANDOFF_CUSTODY_AUDIT_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

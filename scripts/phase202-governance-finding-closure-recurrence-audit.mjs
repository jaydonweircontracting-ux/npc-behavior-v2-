#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({ledger,observed={},now=Date.now()}){
 const l=obj(ledger),findings=[],records=arr(l.findings),add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('ledger_is_versioned_fresh_and_read_only',l.schemaVersion===1&&txt(l.ledgerId)&&Number.isFinite(Date.parse(l.reviewedAt))&&Date.parse(l.reviewedAt)<=now&&now-Date.parse(l.reviewedAt)<=30*86400000&&l.readOnlyAttested===true&&l.ledgerMutated===false&&l.findingsMutated===false&&l.productionWritePerformed===false&&l.runtimeMutationPerformed===false,{ledgerId:l.ledgerId??null,reviewedAt:l.reviewedAt??null});
 add('finding_ids_are_unique',records.length>0&&records.every(x=>txt(obj(x).findingId))&&new Set(records.map(x=>obj(x).findingId)).size===records.length,{count:records.length});
 for(const raw of records){
  const r=obj(raw),id=String(r.findingId??'unknown'),o=obj(observed[id]),history=arr(r.history),closed= r.status==='CLOSED';
  const historyIds=history.map(h=>obj(h).eventId);
  add('finding_'+id+'_history_is_ordered_and_unique',history.length>0&&history.every(h=>txt(obj(h).eventId)&&Number.isFinite(Date.parse(obj(h).at)))&&new Set(historyIds).size===historyIds.length&&history.every((h,i)=>i===0||Date.parse(obj(h).at)>=Date.parse(obj(history[i-1]).at)),{historyCount:history.length});
  const priorClosed=history.some(h=>obj(h).status==='CLOSED'),reopened=history.some(h=>obj(h).status==='REOPENED'),recurrence=history.some(h=>obj(h).eventType==='RECURRENCE');
  add('finding_'+id+'_recurrence_is_not_hidden',!(priorClosed&&r.status==='OPEN'&&!reopened)&&!(recurrence&&r.recurrenceDeclared!==true),{priorClosed,reopened,recurrence,status:r.status??null});
  add('finding_'+id+'_closure_has_independent_evidence',!closed||(txt(r.closureEvidenceRef)&&sha(r.closureEvidenceSha256)&&o.closureEvidenceSha256===r.closureEvidenceSha256&&o.closureVerified===true&&txt(o.verifier)&&o.verifier!==r.owner&&Number.isFinite(Date.parse(o.closedAt))&&Date.parse(o.closedAt)<=now),{status:r.status??null,verifier:o.verifier??null});
  const monitorDays=Number(r.monitoringDays),monitorStart=Date.parse(r.monitoringStartedAt),monitorEnd=Date.parse(r.monitoringEndsAt);
  add('finding_'+id+'_recurrence_monitoring_is_complete',!closed||(Number.isFinite(monitorDays)&&monitorDays>0&&Number.isFinite(monitorStart)&&Number.isFinite(monitorEnd)&&monitorEnd>=monitorStart&&monitorEnd<=now&&monitorEnd-monitorStart>=monitorDays*86400000&&o.monitoringComplete===true&&o.recurrenceCount===0&&sha(o.monitoringEvidenceSha256)&&o.monitoringEvidenceSha256===r.monitoringEvidenceSha256),{monitoringDays:r.monitoringDays??null,monitoringStartedAt:r.monitoringStartedAt??null,monitoringEndsAt:r.monitoringEndsAt??null,recurrenceCount:o.recurrenceCount??null});
  add('finding_'+id+'_prevention_is_independently_validated',!closed||(txt(r.preventionControlId)&&txt(r.preventionMethod)&&o.preventionValidated===true&&txt(o.preventionVerifier)&&o.preventionVerifier!==r.owner&&sha(o.preventionEvidenceSha256)&&o.preventionEvidenceSha256===r.preventionEvidenceSha256),{preventionControlId:r.preventionControlId??null,preventionValidated:o.preventionValidated??null});
  add('finding_'+id+'_status_is_supported',closed||r.status==='OPEN'||r.status==='IN_PROGRESS'||r.status==='REOPENED',{status:r.status??null});
 }
 add('no_findings_are_omitted',l.omittedFindingCount===0&&arr(l.omittedFindingIds).length===0,{omittedFindingCount:l.omittedFindingCount??null,omittedFindingIds:l.omittedFindingIds??[]});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_FINDING_RECURRENCE_VERIFIED_READ_ONLY':'GOVERNANCE_FINDING_RECURRENCE_BLOCKED',generatedAt:new Date(now).toISOString(),ledgerId:l.ledgerId??null,findingsChecked:records.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,ledgerMutated:false,findingsMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),record={findingId:'F-202',owner:'team-a',status:'CLOSED',history:[{eventId:'E1',status:'OPEN',at:new Date(now-20*86400000).toISOString()},{eventId:'E2',status:'CLOSED',at:new Date(now-10*86400000).toISOString()}],closureEvidenceRef:'evidence/close.json',closureEvidenceSha256:'a'.repeat(64),monitoringDays:7,monitoringStartedAt:new Date(now-9*86400000).toISOString(),monitoringEndsAt:new Date(now-2*86400000).toISOString(),monitoringEvidenceSha256:'b'.repeat(64),preventionControlId:'C-2',preventionMethod:'automated guard',preventionEvidenceSha256:'c'.repeat(64)};
 const ledger={schemaVersion:1,ledgerId:'FIND-202',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,findings:[record],omittedFindingCount:0,omittedFindingIds:[],ledgerMutated:false,findingsMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const actual={'F-202':{closureEvidenceSha256:'a'.repeat(64),closureVerified:true,verifier:'independent-auditor',closedAt:new Date(now-10*86400000).toISOString(),monitoringComplete:true,recurrenceCount:0,monitoringEvidenceSha256:'b'.repeat(64),preventionValidated:true,preventionVerifier:'independent-controls-reviewer',preventionEvidenceSha256:'c'.repeat(64)}};
 const base={ledger,observed:actual,now},good=evaluate(base);
 const recurrence=evaluate({...base,ledger:{...ledger,findings:[{...record,history:[...record.history,{eventId:'E3',status:'REOPENED',eventType:'RECURRENCE',at:new Date(now-1000).toISOString()}]}]}});
 const selfClose=evaluate({...base,observed:{'F-202':{...actual['F-202'],verifier:'team-a'}}});
 const monitor=evaluate({...base,observed:{'F-202':{...actual['F-202'],recurrenceCount:1}}});
 const prevention=evaluate({...base,observed:{'F-202':{...actual['F-202'],preventionValidated:false}}});
 const digest=evaluate({...base,observed:{'F-202':{...actual['F-202'],closureEvidenceSha256:'0'.repeat(64)}}});
 const mutation=evaluate({...base,ledger:{...ledger,findingsMutated:true}});
 const pass=good.status==='GOVERNANCE_FINDING_RECURRENCE_VERIFIED_READ_ONLY'&&[recurrence,selfClose,monitor,prevention,digest,mutation].every(x=>x.status==='GOVERNANCE_FINDING_RECURRENCE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[recurrence,selfClose,monitor,prevention,digest,mutation].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.ledger||!args.observed||!args.out){console.error('Usage: node scripts/phase202-governance-finding-closure-recurrence-audit.mjs --ledger <findings.json> --observed <evidence.json> --out <report.json>');process.exitCode=2;return;}
 const lp=path.resolve(ROOT,String(args.ledger)),op=path.resolve(ROOT,String(args.observed)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,lp)||!inside(ROOT,op)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({ledger:await read(lp),observed:await read(op)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_FINDING_RECURRENCE_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_FINDING_RECURRENCE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

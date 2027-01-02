#!/usr/bin/env node
/** Phase166: read-only trend, recurrence and systemic-cause audit for recovery governance exceptions. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),file=v=>path.resolve(ROOT,v),inside=(a,b)=>{const r=path.relative(a,b);return r!==''&&!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r);},read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
function evaluate({priorReport,history,hashes,now=Date.now()}){
 const p=obj(priorReport),h=obj(history),periods=arr(h.periods),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 const periodIds=periods.map(x=>obj(x).periodId),starts=periods.map(x=>Date.parse(obj(x).startAt)),ends=periods.map(x=>Date.parse(obj(x).endAt));
 const validPeriods=periods.length>=3&&periodIds.every(txt)&&new Set(periodIds).size===periodIds.length&&periods.every((x,i)=>Number.isFinite(starts[i])&&Number.isFinite(ends[i])&&starts[i]<=ends[i]&&ends[i]<=now&&hash(obj(x).evidenceSha256)&&txt(obj(x).evidenceRef))&&periods.every((x,i)=>i===0||starts[i]===ends[i-1]+1);
 const events=periods.flatMap(x=>arr(obj(x).events).map(e=>({...obj(e),periodId:obj(x).periodId,periodStart:obj(x).startAt})));
 const eventKeys=events.map(e=>String(e.eventId||'')+'|'+String(e.periodId||''));
 const duplicateEvents=eventKeys.length!==new Set(eventKeys).size;
 const validEvents=events.length>0&&events.every(e=>txt(e.eventId)&&txt(e.exceptionId)&&txt(e.causeFingerprint)&&txt(e.systemCategory)&&['CRITICAL','HIGH','MEDIUM','LOW'].includes(e.severity)&&hash(e.evidenceSha256)&&txt(e.evidenceRef)&&Number.isFinite(Date.parse(e.occurredAt))&&Date.parse(e.occurredAt)<=now&&['OPEN','CLOSED','REOPENED'].includes(e.status));
 const byCause=new Map();for(const e of events){const a=byCause.get(e.causeFingerprint)||[];a.push(e);byCause.set(e.causeFingerprint,a);}
 const recurrent=[...byCause.entries()].filter(([,a])=>a.length>=2);
 const idByCause=new Map();for(const e of events){const a=idByCause.get(e.causeFingerprint)||new Set();a.add(e.exceptionId);idByCause.set(e.causeFingerprint,a);}
 const hiddenRecurrence=recurrent.some(([cause,a])=>new Set(a.map(e=>e.exceptionId)).size>1);
 const closedEvents=events.filter(e=>e.status==='CLOSED'),latestByException=new Map();for(const e of events){const a=latestByException.get(e.exceptionId);if(!a||Date.parse(e.occurredAt)>Date.parse(a.occurredAt))latestByException.set(e.exceptionId,e);}
 const closureRecurrence=events.some(e=>{const earlier=closedEvents.filter(c=>c.causeFingerprint===e.causeFingerprint&&Date.parse(c.occurredAt)<Date.parse(e.occurredAt));return earlier.length>0&&e.status!=='CLOSED';});
 const risingSeverity=recurrent.some(([,a])=>a.some(e=>e.severity==='CRITICAL')&&a.some(e=>e.severity==='LOW'||e.severity==='MEDIUM'));
 const reviewers=arr(h.reviewers);
 add('phase165_closure_report_is_clean_and_hash_bound',p.status==='GOVERNANCE_RECOVERY_EXCEPTION_CLOSURE_VERIFIED_READ_ONLY'&&p.summary?.failed===0&&arr(p.findings).length===0&&hash(h.phase165ReportSha256)&&h.phase165ReportSha256===hashes.priorReport,{priorStatus:p.status??null,priorHashMatches:h.phase165ReportSha256===hashes.priorReport});
 add('trend_window_is_complete_ordered_and_evidence_bound',validPeriods,{periodCount:periods.length,periodIdsUnique:new Set(periodIds).size===periodIds.length});
 add('event_ledger_is_complete_unique_and_evidence_bound',validEvents&&!duplicateEvents,{eventCount:events.length,duplicateEvents});
 add('recurrence_and_systemic_causes_are_reported',recurrent.every(([cause,a])=>arr(h.reportedRecurringCauseFingerprints).includes(cause))&&(!hiddenRecurrence||h.changedExceptionIdsDetected===true),{recurringCauseCount:recurrent.length,changedExceptionIdsDetected:hiddenRecurrence});
 add('post_closure_recurrence_is_flagged',!closureRecurrence||h.postClosureRecurrenceFlagged===true,{postClosureRecurrenceDetected:closureRecurrence});
 add('severity_and_frequency_escalations_are_flagged',!risingSeverity||h.severityEscalationFlagged===true,{severityEscalationDetected:risingSeverity});
 add('systemic_cause_ownership_and_followup_are_evidenced',recurrent.every(([cause])=>{const c=obj(arr(h.systemicCauseReviews).find(x=>obj(x).causeFingerprint===cause));return txt(c.ownerIdentity)&&txt(c.reviewRef)&&hash(c.reviewSha256)&&txt(c.followupActionId);}),{recurringCauseCount:recurrent.length});
 add('reviewers_are_independent_recent_and_attested',reviewers.length>=2&&reviewers.every(r=>obj(r).independent===true&&obj(r).attested===true&&txt(obj(r).identity)&&txt(obj(r).statement))&&new Set(reviewers.map(r=>obj(r).identity)).size===reviewers.length&&Number.isFinite(Date.parse(h.reviewedAt))&&Date.parse(h.reviewedAt)<=now&&now-Date.parse(h.reviewedAt)<=90*86400000,{reviewerCount:reviewers.length,reviewedAt:h.reviewedAt??null});
 add('audit_is_explicitly_read_only',h.status==='GOVERNANCE_RECOVERY_EXCEPTION_TREND_VERIFIED_READ_ONLY'&&h.recordsMutated===false&&h.exceptionsMutated===false&&h.actionsMutated===false&&h.notificationsSent===false&&h.remediationExecuted===false&&h.productionWrites===false,{status:h.status??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_RECOVERY_EXCEPTION_TREND_VERIFIED_READ_ONLY':'GOVERNANCE_RECOVERY_EXCEPTION_TREND_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase165ReportSha256:hashes.priorReport,historySha256:hashes.history},periodCount:periods.length,eventCount:events.length,recurringCauseFingerprints:recurrent.map(([cause])=>cause),postClosureRecurrenceDetected:closureRecurrence,findings,summary:{failed:findings.length},authority:{trendAuditOnly:true,recordsMutated:false,exceptionsMutated:false,actionsMutated:false,notificationsSent:false,remediationExecuted:false,productionWrites:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),H={priorReport:'a'.repeat(64),history:'b'.repeat(64)},priorReport={status:'GOVERNANCE_RECOVERY_EXCEPTION_CLOSURE_VERIFIED_READ_ONLY',summary:{failed:0},findings:[]};
 const base={phase165ReportSha256:H.priorReport,periods:[0,1,2].map(i=>({periodId:'p'+i,startAt:new Date(now-(3-i)*86400000).toISOString(),endAt:new Date(now-(2-i)*86400000-1).toISOString(),evidenceRef:'period-'+i,evidenceSha256:String(i+1).repeat(64),events:[{eventId:'e'+i,exceptionId:i===2?'EX-RENAMED':'EX-1',causeFingerprint:'cause-db-timeout',systemCategory:'storage',severity:i===2?'HIGH':'MEDIUM',evidenceRef:'event-'+i,evidenceSha256:'d'.repeat(64),occurredAt:new Date(now-(3-i)*86400000).toISOString(),status:i===1?'CLOSED':'OPEN'}]})),reportedRecurringCauseFingerprints:['cause-db-timeout'],changedExceptionIdsDetected:true,postClosureRecurrenceFlagged:true,severityEscalationFlagged:true,systemicCauseReviews:[{causeFingerprint:'cause-db-timeout',ownerIdentity:'system-owner',reviewRef:'cause-review',reviewSha256:'e'.repeat(64),followupActionId:'ACTION-1'}],reviewers:[{identity:'reviewer-a',independent:true,attested:true,statement:'Reviewed recurrence evidence.'},{identity:'reviewer-b',independent:true,attested:true,statement:'Reviewed systemic cause.'}],reviewedAt:new Date(now-86400000).toISOString(),status:'GOVERNANCE_RECOVERY_EXCEPTION_TREND_VERIFIED_READ_ONLY',recordsMutated:false,exceptionsMutated:false,actionsMutated:false,notificationsSent:false,remediationExecuted:false,productionWrites:false};
 const input={priorReport,history:base,hashes:H,now},good=evaluate(input);
 const badHash=evaluate({...input,history:{...base,phase165ReportSha256:'0'.repeat(64)}}),gap=evaluate({...input,history:{...base,periods:base.periods.slice(1)}}),duplicate=evaluate({...input,history:{...base,periods:base.periods.map((p,i)=>i===2?{...p,events:[...p.events,p.events[0]]}:p)}}),hidden=evaluate({...input,history:{...base,changedExceptionIdsDetected:false}}),unflagged=evaluate({...input,history:{...base,postClosureRecurrenceFlagged:false}}),missingCause=evaluate({...input,history:{...base,systemicCauseReviews:[]}}),mutation=evaluate({...input,history:{...base,actionsMutated:true}});
 const negatives=[badHash,gap,duplicate,hidden,unflagged,missingCause,mutation],pass=good.status==='GOVERNANCE_RECOVERY_EXCEPTION_TREND_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_RECOVERY_EXCEPTION_TREND_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,wrongPriorHash:badHash.status,missingPeriod:gap.status,duplicateEvent:duplicate.status,recurrenceHiddenByChangedId:hidden.status,unflaggedPostClosureRecurrence:unflagged.status,missingSystemicCauseEvidence:missingCause.status,mutation:mutation.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.priorReport||!args.history||!args.out){console.error('Usage: node scripts/phase166-recovery-exception-trend-audit.mjs --priorReport artifacts/phase165/recovery-exception-closure-report.json --history artifacts/phase166/recovery-exception-history.json --out artifacts/phase166/recovery-exception-trend-report.json');process.exitCode=2;return;}
 const pp=file(String(args.priorReport)),hp=file(String(args.history)),[priorReport,history]=await Promise.all([read(pp),read(hp)]),hashes={priorReport:sha(await fs.readFile(pp)),history:sha(await fs.readFile(hp))},report=evaluate({priorReport,history,hashes}),out=file(String(args.out));
 if(!inside(ROOT,out))throw new Error('output_path_outside_repository');
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_RECOVERY_EXCEPTION_TREND_VERIFIED_READ_ONLY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_RECOVERY_EXCEPTION_TREND_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

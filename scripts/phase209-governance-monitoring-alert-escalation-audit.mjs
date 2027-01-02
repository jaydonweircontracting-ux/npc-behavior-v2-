#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({monitoring,observed={},now=Date.now()}){
 const m=obj(monitoring),schedules=arr(m.schedules),alerts=arr(m.alerts),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('monitoring_register_is_versioned_fresh_and_read_only',m.schemaVersion===1&&txt(m.registerId)&&Number.isFinite(Date.parse(m.reviewedAt))&&Date.parse(m.reviewedAt)<=now&&now-Date.parse(m.reviewedAt)<=30*86400000&&m.readOnlyAttested===true&&m.registerMutated===false&&observed.mutated===false,{registerId:m.registerId??null,reviewedAt:m.reviewedAt??null});
 add('monitoring_schedules_are_complete_and_unique',schedules.length>0&&schedules.every(x=>txt(obj(x).scheduleId)&&txt(obj(x).controlId)&&txt(obj(x).owner)&&Number.isFinite(Number(obj(x).intervalMinutes))&&Number(obj(x).intervalMinutes)>0&&Number.isFinite(Number(obj(x).maxGapMinutes))&&Number(obj(x).maxGapMinutes)>=Number(obj(x).intervalMinutes))&&new Set(schedules.map(x=>obj(x).scheduleId)).size===schedules.length&&new Set(schedules.map(x=>obj(x).controlId)).size===schedules.length,{scheduleCount:schedules.length});
 for(const raw of schedules){
  const s=obj(raw),id=String(s.scheduleId??'unknown'),o=obj(obj(observed.schedules)[id]),last=Date.parse(o.lastSuccessfulAt),gap=Number(s.maxGapMinutes);
  add('schedule_'+id+'_has_recent_successful_observation',o.observationStatus==='SUCCESS'&&Number.isFinite(last)&&last<=now&&now-last<=gap*60000&&sha(o.evidenceSha256)&&o.scheduleId===s.scheduleId,{lastSuccessfulAt:o.lastSuccessfulAt??null,observationStatus:o.observationStatus??null});
  add('schedule_'+id+'_missed_windows_are_detected',Number.isFinite(Number(o.expectedWindows))&&Number(o.expectedWindows)>=0&&Number.isFinite(Number(o.completedWindows))&&Number(o.completedWindows)>=0&&Number(o.completedWindows)<=Number(o.expectedWindows)&&Number(o.missedWindows)===Number(o.expectedWindows)-Number(o.completedWindows)&&o.missedWindowAlerted=== (Number(o.missedWindows)>0),{expected:o.expectedWindows??null,completed:o.completedWindows??null,missed:o.missedWindows??null});
 }
 add('alert_ids_and_events_are_unique_and_valid',alerts.every(x=>txt(obj(x).alertId)&&txt(obj(x).severity)&&['LOW','MEDIUM','HIGH','CRITICAL'].includes(obj(x).severity)&&txt(obj(x).status)&&Number.isFinite(Date.parse(obj(x).detectedAt)))&&new Set(alerts.map(x=>obj(x).alertId)).size===alerts.length,{alertCount:alerts.length});
 for(const raw of alerts){
  const a=obj(raw),id=String(a.alertId??'unknown'),o=obj(obj(observed.alerts)[id]),detected=Date.parse(a.detectedAt),ack=Date.parse(o.acknowledgedAt),deadline=Number(a.acknowledgementSlaMinutes);
  add('alert_'+id+'_acknowledgement_meets_sla',txt(a.owner)&&Number.isFinite(deadline)&&deadline>0&&Number.isFinite(ack)&&ack>=detected&&ack<=now&&ack-detected<=deadline*60000&&txt(o.acknowledgedBy),{owner:a.owner,acknowledgedAt:o.acknowledgedAt??null,slaMinutes:a.acknowledgementSlaMinutes??null});
  const escalation=arr(a.escalations),events=escalation.map(x=>obj(x).eventId);
  add('alert_'+id+'_escalation_chain_is_complete_and_ordered',escalation.length>0&&escalation.every((x,i)=>txt(obj(x).eventId)&&txt(obj(x).owner)&&Number.isFinite(Date.parse(obj(x).at))&&Date.parse(obj(x).at)>=detected&&(i===0||Date.parse(obj(x).at)>=Date.parse(obj(escalation[i-1]).at)))&&new Set(events).size===events.length&&txt(a.escalationPolicyRef)&&o.escalationExecuted===true&&o.escalationOwnerVerified===true,{escalationCount:escalation.length,executed:o.escalationExecuted??null});
  const overdue=a.status!=='RESOLVED'&&Number.isFinite(Number(a.resolutionSlaMinutes))&&now-detected>Number(a.resolutionSlaMinutes)*60000;
  add('alert_'+id+'_overdue_state_is_escalated',!overdue||(o.overdueEscalated===true&&txt(o.overdueEscalationOwner)&&Number.isFinite(Date.parse(o.overdueEscalatedAt))&&Date.parse(o.overdueEscalatedAt)<=now),{status:a.status??null,overdue,overdueEscalated:o.overdueEscalated??null});
  add('alert_'+id+'_resolution_has_independent_evidence',a.status!=='RESOLVED'||txt(a.resolutionRef)&&sha(a.resolutionSha256)&&o.resolutionVerified===true&&o.resolutionSha256===a.resolutionSha256&&txt(o.resolutionVerifier)&&o.resolutionVerifier!==a.owner&&Number.isFinite(Date.parse(o.resolvedAt))&&Date.parse(o.resolvedAt)<=now,{status:a.status??null,resolutionVerifier:o.resolutionVerifier??null});
 }
 add('monitoring_and_alert_inventory_has_no_omissions',m.omittedScheduleCount===0&&arr(m.omittedScheduleIds).length===0&&m.omittedAlertCount===0&&arr(m.omittedAlertIds).length===0,{omittedSchedules:m.omittedScheduleIds??[],omittedAlerts:m.omittedAlertIds??[]});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_MONITORING_ESCALATION_VERIFIED_READ_ONLY':'GOVERNANCE_MONITORING_ESCALATION_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:m.registerId??null,schedulesChecked:schedules.length,alertsChecked:alerts.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,registerMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),monitoring={schemaVersion:1,registerId:'MON-209',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,registerMutated:false,schedules:[{scheduleId:'S1',controlId:'C1',owner:'ops-a',intervalMinutes:10,maxGapMinutes:30}],alerts:[{alertId:'A1',severity:'HIGH',status:'RESOLVED',owner:'ops-b',detectedAt:new Date(now-20*60000).toISOString(),acknowledgementSlaMinutes:10,resolutionSlaMinutes:60,escalationPolicyRef:'policy/escalation-v1',escalations:[{eventId:'E1',owner:'manager-a',at:new Date(now-15*60000).toISOString()}],resolutionRef:'evidence/resolution.json',resolutionSha256:'b'.repeat(64)}],omittedScheduleCount:0,omittedScheduleIds:[],omittedAlertCount:0,omittedAlertIds:[]};
 const observed={mutated:false,schedules:{S1:{observationStatus:'SUCCESS',lastSuccessfulAt:new Date(now-60000).toISOString(),evidenceSha256:'a'.repeat(64),scheduleId:'S1',expectedWindows:6,completedWindows:6,missedWindows:0,missedWindowAlerted:false}},alerts:{A1:{acknowledgedAt:new Date(now-19*60000).toISOString(),acknowledgedBy:'operator-a',escalationExecuted:true,escalationOwnerVerified:true,resolutionVerified:true,resolutionSha256:'b'.repeat(64),resolutionVerifier:'independent-reviewer',resolvedAt:new Date(now-1000).toISOString()}}};
 const base={monitoring,observed,now},good=evaluate(base);
 const stale=evaluate({...base,observed:{...observed,schedules:{S1:{...observed.schedules.S1,lastSuccessfulAt:new Date(now-60*60000).toISOString()}}}});
 const missed=evaluate({...base,observed:{...observed,schedules:{S1:{...observed.schedules.S1,completedWindows:4,missedWindows:2}}}});
 const lateAck=evaluate({...base,observed:{...observed,alerts:{A1:{...observed.alerts.A1,acknowledgedAt:new Date(now-5*60000).toISOString()}}}});
 const noEscalation=evaluate({...base,observed:{...observed,alerts:{A1:{...observed.alerts.A1,escalationExecuted:false}}}});
 const selfClose=evaluate({...base,observed:{...observed,alerts:{A1:{...observed.alerts.A1,resolutionVerifier:'ops-b'}}}});
 const omitted=evaluate({...base,monitoring:{...monitoring,omittedAlertCount:1,omittedAlertIds:['A2']}});
 const mutation=evaluate({...base,monitoring:{...monitoring,registerMutated:true}});
 const negatives=[stale,missed,lateAck,noEscalation,selfClose,omitted,mutation];
 const pass=good.status==='GOVERNANCE_MONITORING_ESCALATION_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_MONITORING_ESCALATION_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.monitoring||!args.observed||!args.out){console.error('Usage: node scripts/phase209-governance-monitoring-alert-escalation-audit.mjs --monitoring <monitoring.json> --observed <observed.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['monitoring','observed','out'].map(k=>path.resolve(ROOT,String(args[k])));
 if(paths.some(p=>!inside(ROOT,p)))throw new Error('path_outside_repository');
 const [monitoring,observed]=await Promise.all(paths.slice(0,2).map(read));
 const report=evaluate({monitoring,observed});
 await fs.mkdir(path.dirname(paths[2]),{recursive:true});await fs.writeFile(paths[2],JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_MONITORING_ESCALATION_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_MONITORING_ESCALATION_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

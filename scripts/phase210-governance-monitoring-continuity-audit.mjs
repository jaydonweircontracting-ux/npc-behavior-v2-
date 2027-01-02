#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({monitoringReport,monitoringRegister,observedEvidence={},continuityRegister,observedContinuity={},now=Date.now()}){
 const report=obj(monitoringReport),monitor=obj(monitoringRegister),continuity=obj(continuityRegister),schedules=arr(monitor.schedules),alerts=arr(monitor.alerts),records=arr(continuity.records),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('phase209_monitoring_report_is_verified',report.status==='GOVERNANCE_MONITORING_ESCALATION_VERIFIED_READ_ONLY'&&arr(report.findings).length===0,{status:report.status??null,findings:arr(report.findings).length});
 add('monitoring_report_digest_matches_exact_source',sha(continuity.monitoringReportSha256)&&continuity.monitoringReportSha256===observedEvidence.monitoringReportSha256,{registered:continuity.monitoringReportSha256??null,observed:observedEvidence.monitoringReportSha256??null});
 add('continuity_register_is_fresh_and_read_only',continuity.schemaVersion===1&&txt(continuity.registerId)&&Number.isFinite(Date.parse(continuity.reviewedAt))&&Date.parse(continuity.reviewedAt)<=now&&now-Date.parse(continuity.reviewedAt)<=30*86400000&&continuity.readOnlyAttested===true&&continuity.registerMutated===false&&continuity.sourceModified===false&&continuity.runtimeMutationPerformed===false,{registerId:continuity.registerId??null,reviewedAt:continuity.reviewedAt??null});
 add('phase209_inventory_is_complete_and_unique',schedules.length>0&&alerts.every(x=>txt(obj(x).alertId))&&new Set(alerts.map(x=>obj(x).alertId)).size===alerts.length&&new Set(schedules.map(x=>obj(x).scheduleId)).size===schedules.length&&continuity.expectedScheduleCount===schedules.length&&continuity.expectedAlertCount===alerts.length,{schedules:schedules.length,alerts:alerts.length,expectedSchedules:continuity.expectedScheduleCount??null,expectedAlerts:continuity.expectedAlertCount??null});
 add('continuity_records_are_complete_and_unique',records.length>0&&records.every(x=>txt(obj(x).recordId)&&txt(obj(x).recordType)&&txt(obj(x).sourceRef)&&sha(obj(x).sourceSha256)&&Number.isFinite(Date.parse(obj(x).capturedAt))&&txt(obj(x).custodian)&&Number.isFinite(Date.parse(obj(x).expiresAt))&&Date.parse(obj(x).expiresAt)>now)&&new Set(records.map(x=>obj(x).recordId)).size===records.length,{recordCount:records.length});
 for(const raw of records){
  const r=obj(raw),id=String(r.recordId??'unknown'),seen=obj(obj(observedContinuity.records)[id]);
  add('record_'+id+'_source_integrity_and_custody_verified',seen.present===true&&seen.sha256===r.sourceSha256&&seen.immutableSource===true&&seen.complete===true&&seen.truncated===false&&seen.superseded===false&&seen.custodian===r.custodian,{sourceRef:r.sourceRef??null,expectedSha256:r.sourceSha256??null,observedSha256:seen.sha256??null});
  add('record_'+id+'_retention_and_restore_test_current',seen.retentionEnforced===true&&seen.restoreTested===true&&Number.isFinite(Date.parse(seen.lastRestoreTestAt))&&Date.parse(seen.lastRestoreTestAt)<=now&&now-Date.parse(seen.lastRestoreTestAt)<=90*86400000&&sha(seen.restoreEvidenceSha256),{retentionEnforced:seen.retentionEnforced??null,lastRestoreTestAt:seen.lastRestoreTestAt??null});
  add('record_'+id+'_access_is_restricted_and_audited',seen.accessRestricted===true&&Array.isArray(seen.accessLog)&&seen.accessLog.length>0&&seen.accessLog.every(e=>txt(obj(e).actor)&&txt(obj(e).action)&&Number.isFinite(Date.parse(obj(e).at)))&&seen.unauthorizedAccessCount===0,{accessRestricted:seen.accessRestricted??null,unauthorizedAccessCount:seen.unauthorizedAccessCount??null});
 }
 add('schedule_and_alert_evidence_is_linked',schedules.every(s=>records.some(r=>obj(r).sourceRef===obj(s).evidenceRef||obj(r).recordType==='SCHEDULE'&&obj(r).sourceRef===obj(s).scheduleId))&&alerts.every(a=>records.some(r=>obj(r).recordType==='ALERT'&&obj(r).sourceRef===obj(a).alertId)),{scheduleCount:schedules.length,alertCount:alerts.length,recordCount:records.length});
 add('continuity_register_has_no_omissions_or_mutations',continuity.omittedRecordCount===0&&arr(continuity.omittedRecordIds).length===0&&continuity.deletionPerformed===false&&continuity.exportPerformed===false&&continuity.notificationsSent===false,{omittedRecordCount:continuity.omittedRecordCount??null,deletionPerformed:continuity.deletionPerformed??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_MONITORING_CONTINUITY_VERIFIED_READ_ONLY':'GOVERNANCE_MONITORING_CONTINUITY_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:continuity.registerId??null,recordsChecked:records.length,schedulesChecked:schedules.length,alertsChecked:alerts.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,registerMutated:false,sourceModified:false,productionWritten:false,runtimeMutationAllowed:false,notificationsSent:false}};
}
async function selfTest(){
 const now=Date.now(),monitoringReport={status:'GOVERNANCE_MONITORING_ESCALATION_VERIFIED_READ_ONLY',findings:[]},monitoringRegister={schedules:[{scheduleId:'S1',evidenceRef:'S1'}],alerts:[{alertId:'A1'}]};
 const record={recordId:'R1',recordType:'SCHEDULE',sourceRef:'S1',sourceSha256:'a'.repeat(64),capturedAt:new Date(now-1000).toISOString(),custodian:'custodian-a',expiresAt:new Date(now+86400000).toISOString()},alertRecord={recordId:'R2',recordType:'ALERT',sourceRef:'A1',sourceSha256:'d'.repeat(64),capturedAt:new Date(now-1000).toISOString(),custodian:'custodian-b',expiresAt:new Date(now+86400000).toISOString()};
 const continuityRegister={schemaVersion:1,registerId:'CONT-210',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,registerMutated:false,sourceModified:false,runtimeMutationPerformed:false,monitoringReportSha256:'b'.repeat(64),expectedScheduleCount:1,expectedAlertCount:1,records:[record,alertRecord],omittedRecordCount:0,omittedRecordIds:[],deletionPerformed:false,exportPerformed:false,notificationsSent:false};
 const observedContinuity={records:{R1:{present:true,sha256:'a'.repeat(64),immutableSource:true,complete:true,truncated:false,superseded:false,custodian:'custodian-a',retentionEnforced:true,restoreTested:true,lastRestoreTestAt:new Date(now-86400000).toISOString(),restoreEvidenceSha256:'c'.repeat(64),accessRestricted:true,accessLog:[{actor:'auditor',action:'read',at:new Date(now-1000).toISOString()}],unauthorizedAccessCount:0},R2:{present:true,sha256:'d'.repeat(64),immutableSource:true,complete:true,truncated:false,superseded:false,custodian:'custodian-b',retentionEnforced:true,restoreTested:true,lastRestoreTestAt:new Date(now-86400000).toISOString(),restoreEvidenceSha256:'e'.repeat(64),accessRestricted:true,accessLog:[{actor:'auditor',action:'read',at:new Date(now-1000).toISOString()}],unauthorizedAccessCount:0}}};
 const base={monitoringReport,monitoringRegister,observedEvidence:{monitoringReportSha256:'b'.repeat(64)},continuityRegister,observedContinuity,now},good=evaluate(base);
 const tamper=evaluate({...base,observedContinuity:{records:{R1:{...observedContinuity.records.R1,sha256:'d'.repeat(64)}}}});
 const staleRestore=evaluate({...base,observedContinuity:{records:{R1:{...observedContinuity.records.R1,lastRestoreTestAt:new Date(now-120*86400000).toISOString()}}}});
 const access=evaluate({...base,observedContinuity:{records:{R1:{...observedContinuity.records.R1,unauthorizedAccessCount:1}}}});
 const omission=evaluate({...base,continuityRegister:{...continuityRegister,omittedRecordCount:1,omittedRecordIds:['R2']}});
 const expiry=evaluate({...base,continuityRegister:{...continuityRegister,records:[{...record,expiresAt:new Date(now-1).toISOString()}]}});
 const mutation=evaluate({...base,continuityRegister:{...continuityRegister,sourceModified:true}});
 const bad=[tamper,staleRestore,access,omission,expiry,mutation];
 const pass=good.status==='GOVERNANCE_MONITORING_CONTINUITY_VERIFIED_READ_ONLY'&&bad.every(x=>x.status==='GOVERNANCE_MONITORING_CONTINUITY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:bad.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.monitoringReport||!args.monitoringRegister||!args.register||!args.observed||!args.out){console.error('Usage: node scripts/phase210-governance-monitoring-continuity-audit.mjs --monitoringReport <phase209-report.json> --monitoringRegister <monitoring.json> --register <continuity.json> --observed <observed.json> --out <report.json>');process.exitCode=2;return;}
 const files={monitoringReport:path.resolve(ROOT,String(args.monitoringReport)),monitoringRegister:path.resolve(ROOT,String(args.monitoringRegister)),register:path.resolve(ROOT,String(args.register)),observed:path.resolve(ROOT,String(args.observed)),out:path.resolve(ROOT,String(args.out))};
 if(Object.values(files).some(p=>!inside(ROOT,p)))throw new Error('path_outside_repository');
 const [reportBytes,monitoringRegister,continuityRegister,observed]=await Promise.all([fs.readFile(files.monitoringReport),read(files.monitoringRegister),read(files.register),read(files.observed)]);
 const result=evaluate({monitoringReport:JSON.parse(reportBytes),monitoringRegister,continuityRegister,observedEvidence:{monitoringReportSha256:digest(reportBytes)},observedContinuity:obj(observed.records)});
 await fs.mkdir(path.dirname(files.out),{recursive:true});await fs.writeFile(files.out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='GOVERNANCE_MONITORING_CONTINUITY_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_MONITORING_CONTINUITY_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

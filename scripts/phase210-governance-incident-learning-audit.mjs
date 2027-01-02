#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({incidents,observed={},now=Date.now()}){
 const l=obj(incidents),records=arr(l.records),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('incident_ledger_is_versioned_fresh_and_read_only',l.schemaVersion===1&&txt(l.ledgerId)&&Number.isFinite(Date.parse(l.reviewedAt))&&Date.parse(l.reviewedAt)<=now&&now-Date.parse(l.reviewedAt)<=30*86400000&&l.readOnlyAttested===true&&l.ledgerMutated===false&&observed.mutated===false,{ledgerId:l.ledgerId??null});
 add('incident_records_are_complete_and_unique',records.length>0&&records.every(x=>txt(obj(x).incidentId)&&txt(obj(x).severity)&&['LOW','MEDIUM','HIGH','CRITICAL'].includes(obj(x).severity)&&Number.isFinite(Date.parse(obj(x).openedAt))&&txt(obj(x).owner))&&new Set(records.map(x=>obj(x).incidentId)).size===records.length,{count:records.length});
 for(const raw of records){
  const x=obj(raw),id=String(x.incidentId??'unknown'),o=obj(obj(observed.records)[id]),closed=x.status==='CLOSED';
  const milestones=arr(x.timeline),eventIds=milestones.map(v=>obj(v).eventId);
  add('incident_'+id+'_timeline_is_ordered_and_unique',milestones.length>0&&milestones.every((v,i)=>txt(obj(v).eventId)&&Number.isFinite(Date.parse(obj(v).at))&&Date.parse(obj(v).at)>=Date.parse(x.openedAt)&&(i===0||Date.parse(obj(v).at)>=Date.parse(obj(milestones[i-1]).at)))&&new Set(eventIds).size===eventIds.length,{timelineCount:milestones.length});
  add('incident_'+id+'_impact_and_cause_analysis_are_evidenced',txt(x.impactSummary)&&txt(x.rootCause)&&txt(x.contributingFactors)&&txt(x.detectionGapAssessment)&&txt(o.analysisRef)&&sha(o.analysisSha256)&&o.analysisVerified===true,{analysisRef:o.analysisRef??null});
  add('incident_'+id+'_response_and_recovery_are_verified',txt(x.responsePlanRef)&&sha(x.responsePlanSha256)&&o.responseExecuted===true&&o.recoveryVerified===true&&sha(o.recoveryEvidenceSha256)&&o.recoveryEvidenceSha256===x.recoveryEvidenceSha256,{responseExecuted:o.responseExecuted??null,recoveryVerified:o.recoveryVerified??null});
  add('incident_'+id+'_lessons_have_accountable_actions',arr(x.lessons).length>0&&arr(x.lessons).every(v=>txt(obj(v).lessonId)&&txt(obj(v).actionId)&&txt(obj(v).owner)&&Number.isFinite(Date.parse(obj(v).dueAt))&&txt(obj(v).successMeasure))&&new Set(arr(x.lessons).map(v=>obj(v).lessonId)).size===arr(x.lessons).length,{lessonCount:arr(x.lessons).length});
  add('incident_'+id+'_closure_is_independently_approved',!closed||(txt(x.closureRef)&&sha(x.closureSha256)&&o.closureVerified===true&&o.closureSha256===x.closureSha256&&txt(o.closureApprover)&&o.closureApprover!==x.owner&&Number.isFinite(Date.parse(o.closedAt))&&Date.parse(o.closedAt)<=now),{status:x.status??null,approver:o.closureApprover??null});
  const overdue=arr(x.lessons).filter(v=>obj(v).status!=='COMPLETE'&&Number.isFinite(Date.parse(obj(v).dueAt))&&Date.parse(obj(v).dueAt)<now);
  add('incident_'+id+'_overdue_lesson_actions_are_escalated',overdue.length===0||o.overdueActionsEscalated===true&&txt(o.escalationOwner)&&sha(o.escalationEvidenceSha256),{overdueActions:overdue.length,escalated:o.overdueActionsEscalated??null});
 }
 add('incident_inventory_has_no_omissions',l.omittedIncidentCount===0&&arr(l.omittedIncidentIds).length===0&&l.omittedLessonCount===0&&arr(l.omittedLessonIds).length===0,{omittedIncidents:l.omittedIncidentIds??[],omittedLessons:l.omittedLessonIds??[]});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_INCIDENT_LEARNING_VERIFIED_READ_ONLY':'GOVERNANCE_INCIDENT_LEARNING_BLOCKED',generatedAt:new Date(now).toISOString(),ledgerId:l.ledgerId??null,incidentsChecked:records.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,ledgerMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),record={incidentId:'INC-1',severity:'HIGH',status:'CLOSED',owner:'ops-a',openedAt:new Date(now-86400000).toISOString(),timeline:[{eventId:'EV1',at:new Date(now-86400000).toISOString()},{eventId:'EV2',at:new Date(now-3600000).toISOString()}],impactSummary:'service disruption',rootCause:'control gap',contributingFactors:'stale alert route',detectionGapAssessment:'monitoring lag',responsePlanRef:'response/plan.json',responsePlanSha256:'a'.repeat(64),recoveryEvidenceSha256:'b'.repeat(64),lessons:[{lessonId:'L1',actionId:'ACT1',owner:'team-b',dueAt:new Date(now+86400000).toISOString(),successMeasure:'alert test passes',status:'OPEN'}],closureRef:'closure/INC-1.json',closureSha256:'c'.repeat(64)};
 const incidents={schemaVersion:1,ledgerId:'INCIDENT-210',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,ledgerMutated:false,records:[record],omittedIncidentCount:0,omittedIncidentIds:[],omittedLessonCount:0,omittedLessonIds:[]};
 const observed={mutated:false,records:{'INC-1':{analysisRef:'analysis/INC-1.json',analysisSha256:'d'.repeat(64),analysisVerified:true,responseExecuted:true,recoveryVerified:true,recoveryEvidenceSha256:'b'.repeat(64),closureVerified:true,closureSha256:'c'.repeat(64),closureApprover:'independent-reviewer',closedAt:new Date(now-1000).toISOString()}}};
 const base={incidents,observed,now},good=evaluate(base);
 const noCause=evaluate({...base,incidents:{...incidents,records:[{...record,rootCause:''}]}});
 const selfClose=evaluate({...base,observed:{...observed,records:{'INC-1':{...observed.records['INC-1'],closureApprover:'ops-a'}}}});
 const noRecovery=evaluate({...base,observed:{...observed,records:{'INC-1':{...observed.records['INC-1'],recoveryVerified:false}}}});
 const noLessons=evaluate({...base,incidents:{...incidents,records:[{...record,lessons:[]}]}});
 const overdue=evaluate({...base,incidents:{...incidents,records:[{...record,lessons:[{...record.lessons[0],dueAt:new Date(now-1000).toISOString()}]}]}});
 const omitted=evaluate({...base,incidents:{...incidents,omittedIncidentCount:1,omittedIncidentIds:['INC-2']}});
 const mutation=evaluate({...base,incidents:{...incidents,ledgerMutated:true}});
 const negatives=[noCause,selfClose,noRecovery,noLessons,overdue,omitted,mutation];
 const pass=good.status==='GOVERNANCE_INCIDENT_LEARNING_VERIFIED_READ_ONLY'&&negatives.every(x=>x.status==='GOVERNANCE_INCIDENT_LEARNING_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:negatives.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.incidents||!args.observed||!args.out){console.error('Usage: node scripts/phase210-governance-incident-learning-audit.mjs --incidents <incidents.json> --observed <observed.json> --out <report.json>');process.exitCode=2;return;}
 const paths=['incidents','observed','out'].map(k=>path.resolve(ROOT,String(args[k])));
 if(paths.some(p=>!inside(ROOT,p)))throw new Error('path_outside_repository');
 const [incidents,observed]=await Promise.all(paths.slice(0,2).map(read));
 const report=evaluate({incidents,observed});
 await fs.mkdir(path.dirname(paths[2]),{recursive:true});await fs.writeFile(paths[2],JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_INCIDENT_LEARNING_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_INCIDENT_LEARNING_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const txt=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const date=v=>Number.isFinite(Date.parse(v));
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({phase192Report,learningRegister,observed={},now=Date.now()}){
 const p=obj(phase192Report),r=obj(learningRegister),lessons=arr(r.lessons),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('phase192_closure_gate_is_verified',p.status==='GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY'&&arr(p.findings).length===0,{status:p.status??null,findings:arr(p.findings).length});
 add('phase192_digest_is_exactly_bound',sha(r.phase192ReportSha256)&&r.phase192ReportSha256===observed.phase192ReportSha256&&sha(observed.phase192ReportSha256),{registered:r.phase192ReportSha256??null,observed:observed.phase192ReportSha256??null});
 add('learning_register_is_current_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&r.readOnlyAttested===true&&date(r.reviewedAt)&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('lesson_manifest_reconciles_to_closed_items',Number.isInteger(p.closureItemsChecked)&&lessons.length===p.closureItemsChecked&&lessons.every(x=>txt(obj(x).lessonId))&&new Set(lessons.map(x=>obj(x).lessonId)).size===lessons.length,{closureItemsChecked:p.closureItemsChecked??null,lessons:lessons.length});
 add('each_lesson_is_traceable_and_evidence_bound',lessons.every(x=>{const v=obj(x);return txt(v.actionId)&&txt(v.lessonRecordRef)&&sha(v.lessonRecordSha256)&&txt(v.originEvidenceRef)&&sha(v.originEvidenceSha256)&&v.disposition==='RETAINED';}),{lessons:lessons.length});
 add('each_lesson_has_reusable_learning_and_owner',lessons.every(x=>{const v=obj(x);return txt(v.learningStatement)&&txt(v.triggerCondition)&&txt(v.preventivePractice)&&txt(v.validationMethod)&&txt(v.maintenanceOwner)&&txt(v.reviewCadence);}),{lessons:lessons.length});
 add('learning_records_are_sanitized_and_not_secrets',lessons.every(x=>obj(x).sanitized===true&&obj(x).containsCredentials===false&&obj(x).containsPersonalIdentifiers===false),{lessons:lessons.length});
 add('no_lesson_is_silently_dropped_or_unowned',r.droppedLessons===0&&r.unownedLessons===0&&r.unresolvedLearningGaps===0&&arr(r.omittedLessonIds).length===0,{droppedLessons:r.droppedLessons??null,unownedLessons:r.unownedLessons??null,unresolvedLearningGaps:r.unresolvedLearningGaps??null});
 add('audit_did_not_mutate_records_or_trigger_actions',r.recordsMutated===false&&r.actionsExecuted===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false&&r.notificationsSent===false,{recordsMutated:r.recordsMutated??null,actionsExecuted:r.actionsExecuted??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_VERIFIED_READ_ONLY':'GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,lessonsChecked:lessons.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,recordsMutated:false,actionsExecuted:false,productionWritten:false,runtimeMutationAllowed:false,notificationsSent:false}};
}
async function selfTest(){
 const now=Date.now(),p={status:'GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY',findings:[],closureItemsChecked:1};
 const lesson={lessonId:'L-1',actionId:'A-1',lessonRecordRef:'lesson.json',lessonRecordSha256:'a'.repeat(64),originEvidenceRef:'evidence.json',originEvidenceSha256:'b'.repeat(64),disposition:'RETAINED',learningStatement:'Validate inputs before release',triggerCondition:'A new audit input is registered',preventivePractice:'Require a schema and digest check',validationMethod:'Run positive and negative fixtures',maintenanceOwner:'governance-owner',reviewCadence:'quarterly',sanitized:true,containsCredentials:false,containsPersonalIdentifiers:false};
 const r={schemaVersion:1,registerId:'LEARN-193',phase192ReportSha256:'c'.repeat(64),reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,lessons:[lesson],droppedLessons:0,unownedLessons:0,unresolvedLearningGaps:0,omittedLessonIds:[],recordsMutated:false,actionsExecuted:false,productionWritePerformed:false,runtimeMutationPerformed:false,notificationsSent:false};
 const base={phase192Report:p,learningRegister:r,observed:{phase192ReportSha256:r.phase192ReportSha256},now},good=evaluate(base);
 const bad=[
  evaluate({...base,observed:{phase192ReportSha256:'0'.repeat(64)}}),
  evaluate({...base,learningRegister:{...r,lessons:[{...lesson,disposition:'DISCARDED'}]}}),
  evaluate({...base,learningRegister:{...r,lessons:[{...lesson,maintenanceOwner:''}]}}),
  evaluate({...base,learningRegister:{...r,lessons:[{...lesson,containsCredentials:true}]}}),
  evaluate({...base,learningRegister:{...r,droppedLessons:1}}),
  evaluate({...base,learningRegister:{...r,actionsExecuted:true}})
 ];
 const pass=good.status==='GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_VERIFIED_READ_ONLY'&&bad.every(x=>x.status==='GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:bad.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase192Report||!args.learningRegister||!args.out){console.error('Usage: node scripts/phase193-governance-institutional-learning-continuity-audit.mjs --phase192Report <report.json> --learningRegister <register.json> --out <report.json>');process.exitCode=2;return;}
 const p=path.resolve(ROOT,String(args.phase192Report)),r=path.resolve(ROOT,String(args.learningRegister)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,p)||!inside(ROOT,r)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const [phase192Report,learningRegister,bytes]=await Promise.all([read(p),read(r),fs.readFile(p)]);
 const observed={phase192ReportSha256:crypto.createHash('sha256').update(bytes).digest('hex')};
 const report=evaluate({phase192Report,learningRegister,observed});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

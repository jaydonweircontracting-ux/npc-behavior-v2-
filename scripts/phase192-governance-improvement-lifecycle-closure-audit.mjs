#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((out,v,i,a)=>{if(v.startsWith('--'))out.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return out;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const txt=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const date=v=>Number.isFinite(Date.parse(v));
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));

export function evaluate({phase191Report,closureRegister,observed={},now=Date.now()}){
 const p=obj(phase191Report),r=obj(closureRegister),items=arr(r.closureItems),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('phase191_sustainability_gate_is_verified',p.status==='GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_VERIFIED_READ_ONLY'&&arr(p.findings).length===0,{status:p.status??null,findings:arr(p.findings).length});
 add('phase191_source_digest_is_exactly_bound',sha(r.phase191ReportSha256)&&r.phase191ReportSha256===observed.phase191ReportSha256&&sha(observed.phase191ReportSha256),{registered:r.phase191ReportSha256??null,observed:observed.phase191ReportSha256??null});
 add('closure_register_is_current_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&r.readOnlyAttested===true&&date(r.reviewedAt)&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('closure_manifest_reconciles_to_monitoring_count',Number.isInteger(p.monitoringItemsChecked)&&items.length===p.monitoringItemsChecked&&items.every(x=>txt(obj(x).actionId))&&new Set(items.map(x=>obj(x).actionId)).size===items.length,{monitoringItemsChecked:p.monitoringItemsChecked??null,closureItems:items.length});
 add('all_items_have_evidence_backed_closed_outcomes',items.every(x=>{const v=obj(x);return v.status==='CLOSED'&&txt(v.outcome)&&v.acceptanceCriteriaMet===true&&txt(v.acceptanceEvidenceRef)&&sha(v.acceptanceEvidenceSha256)&&txt(v.finalStateEvidenceRef)&&sha(v.finalStateEvidenceSha256)&&v.openExceptions===0&&v.unresolvedRegressions===0&&v.rollbackRequired===false;}),{items:items.length});
 add('closure_roles_are_independent',items.every(x=>{const v=obj(x);return txt(v.owner)&&txt(v.closureApprover)&&txt(v.independentReviewer)&&new Set([v.owner,v.closureApprover,v.independentReviewer]).size===3&&txt(v.reviewEvidenceRef)&&sha(v.reviewEvidenceSha256);}),{items:items.length});
 add('no_open_risks_exceptions_or_followups_are_suppressed',r.openExceptions===0&&r.unresolvedRegressions===0&&r.unassignedFollowups===0&&arr(r.openRiskIds).length===0&&arr(r.suppressedItems).length===0,{openExceptions:r.openExceptions??null,unresolvedRegressions:r.unresolvedRegressions??null,unassignedFollowups:r.unassignedFollowups??null});
 add('institutional_lessons_are_preserved_and_reusable',items.every(x=>txt(obj(x).lessonId)&&txt(obj(x).lessonRecordRef)&&sha(obj(x).lessonRecordSha256)&&obj(x).lessonDisposition==='RETAINED'),{items:items.length});
 add('closure_authority_is_not_execution_or_mutation',r.executionPerformed===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false&&r.recordsMutated===false&&r.controlsChanged===false&&r.notificationsSent===false,{executionPerformed:r.executionPerformed??null,recordsMutated:r.recordsMutated??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY':'GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,closureItemsChecked:items.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,executionPerformed:false,productionWritten:false,runtimeMutationAllowed:false,recordsMutated:false,controlsChanged:false,notificationsSent:false}};
}

async function selfTest(){
 const now=Date.now(),p={status:'GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_VERIFIED_READ_ONLY',findings:[],monitoringItemsChecked:1};
 const item={actionId:'ACT-1',status:'CLOSED',outcome:'Benefit sustained across review window',acceptanceCriteriaMet:true,acceptanceEvidenceRef:'acceptance.json',acceptanceEvidenceSha256:'a'.repeat(64),finalStateEvidenceRef:'final.json',finalStateEvidenceSha256:'b'.repeat(64),openExceptions:0,unresolvedRegressions:0,rollbackRequired:false,owner:'owner',closureApprover:'approver',independentReviewer:'reviewer',reviewEvidenceRef:'review.json',reviewEvidenceSha256:'c'.repeat(64),lessonId:'LESSON-1',lessonRecordRef:'lesson.json',lessonRecordSha256:'d'.repeat(64),lessonDisposition:'RETAINED'};
 const r={schemaVersion:1,registerId:'CLOSE-192',phase191ReportSha256:'e'.repeat(64),reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,closureItems:[item],openExceptions:0,unresolvedRegressions:0,unassignedFollowups:0,openRiskIds:[],suppressedItems:[],executionPerformed:false,productionWritePerformed:false,runtimeMutationPerformed:false,recordsMutated:false,controlsChanged:false,notificationsSent:false};
 const base={phase191Report:p,closureRegister:r,observed:{phase191ReportSha256:r.phase191ReportSha256},now};
 const good=evaluate(base);
 const cases=[
  evaluate({...base,observed:{phase191ReportSha256:'0'.repeat(64)}}),
  evaluate({...base,closureRegister:{...r,closureItems:[{...item,status:'OPEN'}]}}),
  evaluate({...base,closureRegister:{...r,closureItems:[{...item,independentReviewer:'owner'}]}}),
  evaluate({...base,closureRegister:{...r,openExceptions:1}}),
  evaluate({...base,closureRegister:{...r,closureItems:[{...item,lessonDisposition:'DISCARDED'}]}}),
  evaluate({...base,closureRegister:{...r,recordsMutated:true}})
 ];
 const pass=good.status==='GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY'&&cases.every(x=>x.status==='GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:cases.map(x=>x.status)},null,2));
 process.exitCode=pass?0:1;
}

async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase191Report||!args.closureRegister||!args.out){console.error('Usage: node scripts/phase192-governance-improvement-lifecycle-closure-audit.mjs --phase191Report <report.json> --closureRegister <register.json> --out <report.json>');process.exitCode=2;return;}
 const p=path.resolve(ROOT,String(args.phase191Report)),r=path.resolve(ROOT,String(args.closureRegister)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,p)||!inside(ROOT,r)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const [phase191Report,closureRegister,bytes]=await Promise.all([read(p),read(r),fs.readFile(p)]);
 const observed={phase191ReportSha256:crypto.createHash('sha256').update(bytes).digest('hex')};
 const report=evaluate({phase191Report,closureRegister,observed});
 await fs.mkdir(path.dirname(out),{recursive:true});
 await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 process.exitCode=report.status==='GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

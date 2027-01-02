#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const digestBytes=b=>crypto.createHash('sha256').update(b).digest('hex');
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({decisionRegister,phase204Report,phase204Review,observed={},observedEvidence={},now=Date.now()}){
 const r=obj(decisionRegister),p=obj(phase204Report),review=obj(phase204Review),roles=obj(review.roles),people=obj(review.people),decisions=arr(r.decisions),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 const roleNames=['controlOwner','evidenceOwner','assessor','approver','independentReviewer'],roleIds=roleNames.map(k=>roles[k]);
 add('phase204_independence_report_is_verified',p.status==='GOVERNANCE_INDEPENDENCE_VERIFIED_READ_ONLY'&&arr(p.findings).length===0,{status:p.status??null,findings:arr(p.findings).length});
 add('phase204_report_digest_is_exact',sha(r.phase204ReportSha256)&&sha(observed.phase204ReportSha256)&&r.phase204ReportSha256===observed.phase204ReportSha256,{registered:r.phase204ReportSha256??null,observed:observed.phase204ReportSha256??null});
 add('phase204_review_digest_is_exact',sha(r.phase204ReviewSha256)&&sha(observed.phase204ReviewSha256)&&r.phase204ReviewSha256===observed.phase204ReviewSha256,{registered:r.phase204ReviewSha256??null,observed:observed.phase204ReviewSha256??null});
 add('phase204_review_is_current_and_read_only',review.schemaVersion===1&&txt(review.reviewId)&&Number.isFinite(Date.parse(review.reviewedAt))&&Date.parse(review.reviewedAt)<=now&&now-Date.parse(review.reviewedAt)<=30*86400000&&review.readOnlyAttested===true&&review.reviewMutated===false&&review.productionWritePerformed===false&&review.runtimeMutationPerformed===false,{reviewId:review.reviewId??null,reviewedAt:review.reviewedAt??null});
 add('decision_register_is_fresh_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&Number.isFinite(Date.parse(r.reviewedAt))&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000&&r.readOnlyAttested===true&&r.registerMutated===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false&&r.notificationsSent===false,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('phase204_decision_roles_are_present_and_distinct',roleIds.every(txt)&&new Set(roleIds).size===roleNames.length,{roles});
 add('phase204_decision_roles_remain_active_and_conflict_free',roleIds.every(id=>{const person=obj(people[id]);return person.userId===id&&person.active===true&&person.authorized===true&&person.conflictDeclared===true&&person.conflictOfInterest===false;}),{roleIds});
 add('decision_manifest_is_complete_and_unique',decisions.length>0&&decisions.every(x=>txt(obj(x).decisionId))&&new Set(decisions.map(x=>obj(x).decisionId)).size===decisions.length&&r.omittedDecisionCount===0&&arr(r.omittedDecisionIds).length===0,{decisionCount:decisions.length,omittedDecisionCount:r.omittedDecisionCount??null});
 for(const raw of decisions){
  const d=obj(raw),id=String(d.decisionId??'unknown'),e=obj(observedEvidence[d.evidenceRef]);
  add('decision_'+id+'_has_bounded_scope_and_finding',txt(d.findingRef)&&txt(d.controlRef)&&obj(d.scope).resources&&Array.isArray(d.scope.resources)&&d.scope.resources.length>0&&d.scope.resources.every(txt)&&Array.isArray(d.scope.actions)&&d.scope.actions.length>0&&d.scope.actions.every(txt),{findingRef:d.findingRef??null,controlRef:d.controlRef??null,scope:d.scope??null});
  add('decision_'+id+'_binds_complete_evidence',txt(d.evidenceRef)&&sha(d.evidenceSha256)&&e.sha256===d.evidenceSha256&&e.immutableSource===true&&e.complete===true&&e.truncated===false&&e.superseded===false,{evidenceRef:d.evidenceRef??null,registered:d.evidenceSha256??null,observed:e.sha256??null});
  add('decision_'+id+'_uses_separated_authority',txt(d.owner)&&d.owner===roles.controlOwner&&d.approvedBy===roles.approver&&d.reviewedBy===roles.independentReviewer&&d.owner!==d.approvedBy&&d.approvedBy!==d.reviewedBy,{owner:d.owner??null,approvedBy:d.approvedBy??null,reviewedBy:d.reviewedBy??null});
  add('decision_'+id+'_has_valid_state_and_time_bounds',['AUTHORIZED','DENIED'].includes(d.state)&&Number.isFinite(Date.parse(d.decidedAt))&&Date.parse(d.decidedAt)<=now&&Number.isFinite(Date.parse(d.expiresAt))&&Date.parse(d.expiresAt)>now,{state:d.state??null,decidedAt:d.decidedAt??null,expiresAt:d.expiresAt??null});
  add('decision_'+id+'_has_approval_and_review_evidence',txt(d.approvalRef)&&txt(d.independentReviewRef)&&d.authorizationAttested===true&&d.noExecutionAttested===true,{approvalRef:d.approvalRef??null,independentReviewRef:d.independentReviewRef??null});
 }
 add('decision_register_attests_no_execution_or_mutation',r.actionsExecuted===false&&r.controlsChanged===false&&r.recordsChanged===false&&r.runtimeMutation===false&&r.productionWrite===false,{actionsExecuted:r.actionsExecuted??null,controlsChanged:r.controlsChanged??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_VERIFIED_READ_ONLY':'GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,decisionsChecked:decisions.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,actionsExecuted:false,controlsChanged:false,productionWritten:false,runtimeMutationAllowed:false,notificationsSent:false}};
}
async function selfTest(){
 const now=Date.now(),roles={controlOwner:'owner',evidenceOwner:'evidence',assessor:'assessor',approver:'approver',independentReviewer:'reviewer'},people={};
 for(const id of Object.values(roles))people[id]={userId:id,active:true,authorized:true,conflictDeclared:true,conflictOfInterest:false};
 const phase204Report={status:'GOVERNANCE_INDEPENDENCE_VERIFIED_READ_ONLY',findings:[]},phase204Review={schemaVersion:1,reviewId:'IND-204',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,reviewMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false,roles,people};
 const decision={decisionId:'DEC-1',findingRef:'finding/F-1',controlRef:'control/C-1',scope:{resources:['control/C-1'],actions:['review-only']},evidenceRef:'evidence/E-1',evidenceSha256:'a'.repeat(64),owner:'owner',approvedBy:'approver',reviewedBy:'reviewer',state:'AUTHORIZED',decidedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+86400000).toISOString(),approvalRef:'approval/A-1',independentReviewRef:'review/R-1',authorizationAttested:true,noExecutionAttested:true};
 const decisionRegister={schemaVersion:1,registerId:'DECISION-205',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,registerMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false,notificationsSent:false,phase204ReportSha256:'b'.repeat(64),phase204ReviewSha256:'c'.repeat(64),decisions:[decision],omittedDecisionCount:0,omittedDecisionIds:[],actionsExecuted:false,controlsChanged:false,recordsChanged:false,runtimeMutation:false,productionWrite:false};
 const base={decisionRegister,phase204Report,phase204Review,observed:{phase204ReportSha256:'b'.repeat(64),phase204ReviewSha256:'c'.repeat(64)},observedEvidence:{'evidence/E-1':{sha256:'a'.repeat(64),immutableSource:true,complete:true,truncated:false,superseded:false}},now};
 const good=evaluate(base);
 const overlap=evaluate({...base,phase204Review:{...phase204Review,roles:{...roles,approver:'owner'}}});
 const conflict=evaluate({...base,phase204Review:{...phase204Review,people:{...people,approver:{...people.approver,conflictOfInterest:true}}}});
 const tamper=evaluate({...base,observedEvidence:{'evidence/E-1':{...base.observedEvidence['evidence/E-1'],sha256:'d'.repeat(64)}}});
 const selfApprove=evaluate({...base,decisionRegister:{...decisionRegister,decisions:[{...decision,approvedBy:'owner'}]}});
 const expired=evaluate({...base,decisionRegister:{...decisionRegister,decisions:[{...decision,expiresAt:new Date(now-1).toISOString()}]}});
 const omission=evaluate({...base,decisionRegister:{...decisionRegister,omittedDecisionCount:1}});
 const mutation=evaluate({...base,decisionRegister:{...decisionRegister,actionsExecuted:true}});
 const bad=[overlap,conflict,tamper,selfApprove,expired,omission,mutation];
 const pass=good.status==='GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_VERIFIED_READ_ONLY'&&bad.every(x=>x.status==='GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:bad.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase204Report||!args.phase204Review||!args.register||!args.observed||!args.out){console.error('Usage: node scripts/phase205-governance-decision-authorization-traceability-audit.mjs --phase204Report <report.json> --phase204Review <review.json> --register <decisions.json> --observed <observations.json> --out <report.json>');process.exitCode=2;return;}
 const files={phase204Report:path.resolve(ROOT,String(args.phase204Report)),phase204Review:path.resolve(ROOT,String(args.phase204Review)),register:path.resolve(ROOT,String(args.register)),observed:path.resolve(ROOT,String(args.observed)),out:path.resolve(ROOT,String(args.out))};
 if(Object.values(files).some(file=>!inside(ROOT,file)))throw new Error('path_outside_repository');
 const [reportBytes,reviewBytes,decisionRegister,observed]=await Promise.all([fs.readFile(files.phase204Report),fs.readFile(files.phase204Review),read(files.register),read(files.observed)]);
 const result=evaluate({decisionRegister,phase204Report:JSON.parse(reportBytes),phase204Review:JSON.parse(reviewBytes),observed:{phase204ReportSha256:digestBytes(reportBytes),phase204ReviewSha256:digestBytes(reviewBytes)},observedEvidence:obj(observed.evidence)});
 await fs.mkdir(path.dirname(files.out),{recursive:true});await fs.writeFile(files.out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

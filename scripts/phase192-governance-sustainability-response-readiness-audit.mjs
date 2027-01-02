#!/usr/bin/env node
/** Phase192: read-only audit of response readiness for sustainability findings. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((out,value,index,all)=>{if(value.startsWith('--'))out.push([value.slice(2),all[index+1]&&!all[index+1].startsWith('--')?all[++index]:true]);return out;},[]));
const obj=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const arr=value=>Array.isArray(value)?value:[];
const txt=value=>typeof value==='string'&&value.trim().length>0;
const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/i.test(value);
const date=value=>Number.isFinite(Date.parse(value));
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const inside=(root,file)=>{const relative=path.relative(root,file);return relative!==''&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);};

function evaluate({phase191Report,responseRegister,observed={},now=Date.now()}){
 const source=obj(phase191Report),register=obj(responseRegister),findings=arr(source.findings),plans=arr(register.responsePlans),failures=[];
 const add=(check,pass,detail)=>{if(!pass)failures.push({check,detail});};
 const allowed=['GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_RECURRENCE_MONITORING_VERIFIED_READ_ONLY','GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_RECURRENCE_MONITORING_BLOCKED'];
 add('phase191_source_report_has_recognized_status',allowed.includes(source.status)&&Array.isArray(source.findings),{status:source.status??null});
 add('phase191_source_digest_is_exactly_bound',hash(register.phase191ReportSha256)&&hash(observed.phase191ReportSha256)&&register.phase191ReportSha256===observed.phase191ReportSha256,{registerDigest:register.phase191ReportSha256??null,sourceDigest:observed.phase191ReportSha256??null});
 add('response_register_is_current_and_read_only',register.schemaVersion===1&&txt(register.registerId)&&register.readOnlyAttested===true&&date(register.reviewedAt)&&Date.parse(register.reviewedAt)<=now&&now-Date.parse(register.reviewedAt)<=30*86400000,{registerId:register.registerId??null,reviewedAt:register.reviewedAt??null});
 add('response_plan_count_matches_source_findings',plans.length===findings.length,{sourceFindings:findings.length,responsePlans:plans.length});
 add('response_plan_manifest_is_explicit',Array.isArray(register.responsePlans),{responsePlansFieldPresent:Array.isArray(register.responsePlans)});
 const keys=findings.map(f=>String(obj(f).check??'')+':'+digest(obj(f).detail));
 add('source_findings_have_unique_stable_keys',keys.every(k=>!k.startsWith(':'))&&new Set(keys).size===keys.length,{sourceFindings:findings.length});
 add('response_plan_keys_are_unique_and_complete',plans.every(p=>txt(obj(p).findingCheck)&&hash(obj(p).findingDetailSha256))&&new Set(plans.map(p=>obj(p).findingCheck+':'+obj(p).findingDetailSha256)).size===plans.length&&keys.every(k=>plans.some(p=>obj(p).findingCheck+':'+obj(p).findingDetailSha256===k)),{plans:plans.length});
 for(const raw of plans){
  const p=obj(raw),key=String(p.findingCheck??'')+':'+String(p.findingDetailSha256??''),risk=String(p.riskLevel??'').toUpperCase();
  add('plan_'+key+'_has_independent_named_owners',txt(p.responseOwner)&&txt(p.responseLead)&&txt(p.escalationContact)&&p.responseOwner!==p.responseLead&&p.responseOwner!==p.escalationContact&&p.responseLead!==p.escalationContact,{findingCheck:p.findingCheck??null});
  add('plan_'+key+'_has_valid_risk_and_escalation_sla',['LOW','MEDIUM','HIGH','CRITICAL'].includes(risk)&&Number.isInteger(p.escalationSlaHours)&&p.escalationSlaHours>0&&p.escalationSlaHours<=168&&txt(p.escalationRoute),{findingCheck:p.findingCheck??null,riskLevel:p.riskLevel??null,sla:p.escalationSlaHours??null});
  add('plan_'+key+'_has_bounded_containment_and_recovery_steps',Array.isArray(p.containmentSteps)&&p.containmentSteps.length>0&&p.containmentSteps.every(txt)&&Array.isArray(p.recoverySteps)&&p.recoverySteps.length>0&&p.recoverySteps.every(txt),{findingCheck:p.findingCheck??null});
  add('plan_'+key+'_has_due_date_and_evidence_backed_review',date(p.targetReviewAt)&&Date.parse(p.targetReviewAt)>=now&&txt(p.reviewEvidenceRef)&&hash(p.reviewEvidenceSha256)&&txt(p.approvalRef)&&hash(p.approvalSha256),{findingCheck:p.findingCheck??null,targetReviewAt:p.targetReviewAt??null});
  add('plan_'+key+'_is_ready_without_claiming_execution',p.readinessStatus==='READY'&&p.actionsExecuted===false&&p.controlsChanged===false&&p.notificationsSent===false&&p.productionWritePerformed===false&&p.runtimeMutationPerformed===false,{findingCheck:p.findingCheck??null,status:p.readinessStatus??null});
 }
 add('audit_is_strictly_read_only',register.actionsExecuted===false&&register.controlsChanged===false&&register.notificationsSent===false&&register.productionWritePerformed===false&&register.runtimeMutationPerformed===false&&register.responsePlansMutated===false,{actionsExecuted:register.actionsExecuted??null,responsePlansMutated:register.responsePlansMutated??null});
 const pass=failures.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_SUSTAINABILITY_RESPONSE_READINESS_VERIFIED_READ_ONLY':'GOVERNANCE_SUSTAINABILITY_RESPONSE_READINESS_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:register.registerId??null,sourceFindings:findings.length,responsePlansChecked:plans.length,findings:failures,summary:{failed:failures.length},authority:{auditOnly:true,actionsExecuted:false,controlsChanged:false,notificationsSent:false,productionWritten:false,runtimeMutationAllowed:false}};
}

async function selfTest(){
 const now=Date.now(),detail={executionId:'EX1',check:'benefit_decay'},finding={check:'benefit_decay',detail},key=digest(detail);
 const source={status:'GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_RECURRENCE_MONITORING_BLOCKED',findings:[finding]};
 const plan={findingCheck:'benefit_decay',findingDetailSha256:key,responseOwner:'owner',responseLead:'lead',escalationContact:'escalation',riskLevel:'HIGH',escalationSlaHours:24,escalationRoute:'on-call -> governance lead',containmentSteps:['freeze affected rollout'],recoverySteps:['revalidate benefit metric'],targetReviewAt:new Date(now+86400000).toISOString(),reviewEvidenceRef:'review-1',reviewEvidenceSha256:'a'.repeat(64),approvalRef:'approval-1',approvalSha256:'b'.repeat(64),readinessStatus:'READY',actionsExecuted:false,controlsChanged:false,notificationsSent:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const register={schemaVersion:1,registerId:'RESP192',phase191ReportSha256:'c'.repeat(64),reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,responsePlans:[plan],actionsExecuted:false,controlsChanged:false,notificationsSent:false,productionWritePerformed:false,runtimeMutationPerformed:false,responsePlansMutated:false};
 const base={phase191Report:source,responseRegister:register,observed:{phase191ReportSha256:register.phase191ReportSha256},now};
 const good=evaluate(base),wrongHash=evaluate({...base,observed:{phase191ReportSha256:'0'.repeat(64)}}),missing=evaluate({...base,responseRegister:{...register,responsePlans:[]}}),ownerOverlap=evaluate({...base,responseRegister:{...register,responsePlans:[{...plan,responseLead:'owner'}]}}),noContainment=evaluate({...base,responseRegister:{...register,responsePlans:[{...plan,containmentSteps:[]}]}}),falseExecution=evaluate({...base,responseRegister:{...register,responsePlans:[{...plan,actionsExecuted:true}]}}),mutation=evaluate({...base,responseRegister:{...register,responsePlansMutated:true}});
 const noManifest=evaluate({...base,responseRegister:(({responsePlans,...rest})=>rest)(register)});\n const negatives=[wrongHash,missing,ownerOverlap,noContainment,falseExecution,mutation,noManifest];
 const pass=good.status==='GOVERNANCE_SUSTAINABILITY_RESPONSE_READINESS_VERIFIED_READ_ONLY'&&negatives.every(result=>result.status==='GOVERNANCE_SUSTAINABILITY_RESPONSE_READINESS_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,wrongSourceHash:wrongHash.status,missingPlan:missing.status,ownerOverlap:ownerOverlap.status,missingContainment: noContainment.status,executionClaim:falseExecution.status,registerMutation:mutation.status,missingManifest:noManifest.status},null,2));
 process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase191Report||!args.responseRegister||!args.out){console.error('Usage: node scripts/phase192-governance-sustainability-response-readiness-audit.mjs --phase191Report <phase191-report.json> --responseRegister <response-plans.json> --out <report.json>');process.exitCode=2;return;}
 const sourcePath=path.resolve(ROOT,String(args.phase191Report)),registerPath=path.resolve(ROOT,String(args.responseRegister)),outPath=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,sourcePath)||!inside(ROOT,registerPath)||!inside(ROOT,outPath))throw new Error('path_outside_repository');
 const [phase191Report,responseRegister,sourceBytes]=await Promise.all([read(sourcePath),read(registerPath),fs.readFile(sourcePath)]);
 const observed={phase191ReportSha256:crypto.createHash('sha256').update(sourceBytes).digest('hex')};
 const report=evaluate({phase191Report,responseRegister,observed});
 await fs.mkdir(path.dirname(outPath),{recursive:true});await fs.writeFile(outPath,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 process.exitCode=report.status==='GOVERNANCE_SUSTAINABILITY_RESPONSE_READINESS_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_SUSTAINABILITY_RESPONSE_READINESS_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

#!/usr/bin/env node
/** Phase148: fail-closed audit of post-release retention monitoring exceptions and escalation. Read-only. */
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
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
const validHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/i.test(value);
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
const within=(root,target)=>{const relative=path.relative(root,target);return relative!==''&&relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative);};
const readJson=async target=>JSON.parse(await fs.readFile(target,'utf8'));

export function evaluate({monitoringReport,exceptionRegister,hashes,now=Date.now()}) {
  const report=obj(monitoringReport),register=obj(exceptionRegister),exceptions=arr(register.exceptions),review=obj(register.independentEscalationReviewer),findings=[];
  const check=(name,condition,detail)=>{if(!condition)findings.push({check:name,detail});};
  check('phase147_monitoring_report_is_clean_and_hash_bound',report.status==='GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_WINDOW_VERIFIED'&&report.summary?.failed===0&&arr(report.findings).length===0&&validHash(hashes.monitoringReport)&&register.phase147MonitoringReportSha256===hashes.monitoringReport,{status:report.status??null,hashMatches:register.phase147MonitoringReportSha256===hashes.monitoringReport});
  check('exception_register_is_bound_to_same_monitoring_and_chain',nonempty(register.registerId)&&register.monitoringId===report.monitoringId&&register.closureId===report.closureId&&register.chainId===report.chainId&&register.monitoringWindowStart===report.window?.start&&register.monitoringWindowEnd===report.window?.end,{registerId:register.registerId??null,monitoringIdMatches:register.monitoringId===report.monitoringId,closureIdMatches:register.closureId===report.closureId});
  check('every_exception_has_traceable_owner_evidence_and_disposition',exceptions.every(exception=>{const e=obj(exception);return nonempty(e.exceptionId)&&nonempty(e.category)&&nonempty(e.description)&&nonempty(e.detectedAt)&&Number.isFinite(Date.parse(e.detectedAt))&&nonempty(e.ownerIdentity)&&nonempty(e.ownerRole)&&validHash(e.evidenceSha256)&&nonempty(e.evidenceRef)&&['OPEN','ESCALATED','RESOLVED'].includes(e.status)&&nonempty(e.disposition)&&Number.isFinite(Date.parse(e.lastReviewedAt))&&Date.parse(e.lastReviewedAt)<=now;})&&new Set(exceptions.map(e=>obj(e).exceptionId)).size===exceptions.length,{exceptionCount:exceptions.length});
  check('open_or_escalated_exceptions_have_distinct_escalation_records',exceptions.filter(e=>['OPEN','ESCALATED'].includes(obj(e).status)).every(e=>{const item=obj(e),escalation=obj(item.escalation);return item.status==='ESCALATED'&&nonempty(escalation.escalationId)&&nonempty(escalation.authorityIdentity)&&nonempty(escalation.authorityRole)&&escalation.authorityRole==='RETENTION_INCIDENT_ESCALATION_AUTHORITY'&&nonempty(escalation.escalatedAt)&&Number.isFinite(Date.parse(escalation.escalatedAt))&&Date.parse(escalation.escalatedAt)<=now&&validHash(escalation.evidenceSha256)&&nonempty(escalation.targetResolutionAt)&&Number.isFinite(Date.parse(escalation.targetResolutionAt))&&Date.parse(escalation.targetResolutionAt)>=Date.parse(escalation.escalatedAt);}),{unresolvedCount:exceptions.filter(e=>['OPEN','ESCALATED'].includes(obj(e).status)).length});
  check('resolved_exceptions_have_independent_resolution_proof',exceptions.filter(e=>obj(e).status==='RESOLVED').every(e=>{const resolution=obj(obj(e).resolution);return nonempty(resolution.resolutionId)&&nonempty(resolution.resolverIdentity)&&resolution.independent===true&&resolution.verified===true&&validHash(resolution.evidenceSha256)&&nonempty(resolution.resolvedAt)&&Number.isFinite(Date.parse(resolution.resolvedAt))&&Date.parse(resolution.resolvedAt)<=now&&resolution.resolverIdentity!==obj(e).ownerIdentity;}),{resolvedCount:exceptions.filter(e=>obj(e).status==='RESOLVED').length});
  check('escalation_reviewer_is_fresh_independent_and_not_exception_owner',nonempty(review.identity)&&review.role==='INDEPENDENT_RETENTION_ESCALATION_REVIEWER'&&review.independent===true&&review.verified===true&&nonempty(review.statement)&&Number.isFinite(Date.parse(review.reviewedAt))&&Date.parse(review.reviewedAt)<=now&&!exceptions.some(e=>obj(e).ownerIdentity===review.identity||obj(obj(e).escalation).authorityIdentity===review.identity||obj(obj(e).resolution).resolverIdentity===review.identity),{reviewer:review.identity??null,reviewedAt:review.reviewedAt??null});
  check('exception_audit_does_not_silently_clear_monitoring_hold',register.monitoringHoldCleared===false&&register.retentionReleaseAuthorized===false&&register.retentionRenewalExecuted===false&&register.exceptionRegisterClosed===false&&register.unresolvedExceptionsRemainVisible===true,{monitoringHoldCleared:register.monitoringHoldCleared??null,registerClosed:register.exceptionRegisterClosed??null});
  check('no_evidence_archive_policy_or_runtime_mutation',register.evidenceDeleted===false&&register.evidenceMutated===false&&register.archiveMutationPerformed===false&&register.policyChanged===false&&register.manifestMutated===false&&register.sealMutated===false&&register.executionAuthorized===false&&register.executionEnabled===false&&register.executionInvoked===false&&register.productionWritePerformed===false&&register.runtimeMutationPerformed===false,{evidenceMutated:register.evidenceMutated??null,executionInvoked:register.executionInvoked??null});
  const passed=findings.length===0;
  return {schemaVersion:1,status:passed?'GOVERNANCE_POST_RELEASE_RETENTION_EXCEPTIONS_TRACEABLE_AND_ESCALATION_AUDITED':'GOVERNANCE_POST_RELEASE_RETENTION_EXCEPTION_AUDIT_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase147MonitoringReportSha256:hashes.monitoringReport,exceptionRegisterSha256:hashes.exceptionRegister},registerId:register.registerId??null,monitoringId:report.monitoringId??null,closureId:report.closureId??null,chainId:report.chainId??null,exceptionCount:exceptions.length,unresolvedExceptionCount:exceptions.filter(e=>['OPEN','ESCALATED'].includes(obj(e).status)).length,resolvedExceptionCount:exceptions.filter(e=>obj(e).status==='RESOLVED').length,reviewerIdentity:review.identity??null,findings,summary:{failed:findings.length},authority:{exceptionTraceabilityAuditOnly:true,escalationReviewed:passed,monitoringHoldCleared:false,retentionReleaseAuthorized:false,retentionRenewalExecuted:false,exceptionRegisterClosed:false,evidenceMutationAllowed:false,archiveMutationAllowed:false,policyMutationAllowed:false,executionAuthorized:false,executionEnabled:false,executionInvoked:false,productionWriteAllowed:false,runtimeMutationAllowed:false}};
}

async function selfTest() {
  const now=Date.now(),hashes={monitoringReport:'a'.repeat(64),exceptionRegister:'b'.repeat(64)};
  const monitoringReport={status:'GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_WINDOW_VERIFIED',summary:{failed:0},findings:[],monitoringId:'monitor-147',closureId:'closure-146',chainId:'chain-129',window:{start:new Date(now-86400000).toISOString(),end:new Date(now-60000).toISOString()}};
  const exceptionRegister={registerId:'exceptions-148',phase147MonitoringReportSha256:hashes.monitoringReport,monitoringId:monitoringReport.monitoringId,closureId:monitoringReport.closureId,chainId:monitoringReport.chainId,monitoringWindowStart:monitoringReport.window.start,monitoringWindowEnd:monitoringReport.window.end,exceptions:[{exceptionId:'exception-1',category:'integrity-alert',description:'A monitored evidence item triggered an alert.',detectedAt:new Date(now-500000).toISOString(),ownerIdentity:'owner-A',ownerRole:'RETENTION_CUSTODIAN',evidenceSha256:'c'.repeat(64),evidenceRef:'evidence/alert-1.json',status:'ESCALATED',disposition:'Awaiting independent review; hold remains active.',lastReviewedAt:new Date(now-1000).toISOString(),escalation:{escalationId:'escalation-1',authorityIdentity:'authority-B',authorityRole:'RETENTION_INCIDENT_ESCALATION_AUTHORITY',escalatedAt:new Date(now-400000).toISOString(),evidenceSha256:'d'.repeat(64),targetResolutionAt:new Date(now+3600000).toISOString()}}],independentEscalationReviewer:{identity:'reviewer-C',role:'INDEPENDENT_RETENTION_ESCALATION_REVIEWER',independent:true,verified:true,statement:'I verified exception ownership, evidence lineage and escalation routing.',reviewedAt:new Date(now-500).toISOString()},monitoringHoldCleared:false,retentionReleaseAuthorized:false,retentionRenewalExecuted:false,exceptionRegisterClosed:false,unresolvedExceptionsRemainVisible:true,evidenceDeleted:false,evidenceMutated:false,archiveMutationPerformed:false,policyChanged:false,manifestMutated:false,sealMutated:false,executionAuthorized:false,executionEnabled:false,executionInvoked:false,productionWritePerformed:false,runtimeMutationPerformed:false};
  const input={monitoringReport,exceptionRegister,hashes,now},valid=evaluate(input);
  const negatives=[
    evaluate({...input,exceptionRegister:{...exceptionRegister,phase147MonitoringReportSha256:'0'.repeat(64)}}),
    evaluate({...input,exceptionRegister:{...exceptionRegister,exceptions:[{...exceptionRegister.exceptions[0],ownerIdentity:''}]}}),
    evaluate({...input,exceptionRegister:{...exceptionRegister,exceptions:[{...exceptionRegister.exceptions[0],status:'OPEN'}]}}),
    evaluate({...input,exceptionRegister:{...exceptionRegister,exceptions:[{...exceptionRegister.exceptions[0],escalation:{...exceptionRegister.exceptions[0].escalation,evidenceSha256:'bad'}}]}}),
    evaluate({...input,exceptionRegister:{...exceptionRegister,independentEscalationReviewer:{...exceptionRegister.independentEscalationReviewer,identity:'owner-A'}}}),
    evaluate({...input,exceptionRegister:{...exceptionRegister,monitoringHoldCleared:true}}),
    evaluate({...input,exceptionRegister:{...exceptionRegister,executionInvoked:true}})
  ];
  const pass=valid.status==='GOVERNANCE_POST_RELEASE_RETENTION_EXCEPTIONS_TRACEABLE_AND_ESCALATION_AUDITED'&&negatives.every(result=>result.status==='GOVERNANCE_POST_RELEASE_RETENTION_EXCEPTION_AUDIT_BLOCKED');
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:valid.status,negativeCases:negatives.map(result=>result.status)},null,2));
  process.exitCode=pass?0:1;
}

async function main() {
  if(args['self-test'])return selfTest();
  if(!args.monitoringReport||!args.exceptionRegister||!args.out){console.error('Usage: node scripts/phase148-post-release-retention-exception-escalation-audit.mjs --monitoringReport artifacts/phase147/retention-monitoring-report.json --exceptionRegister artifacts/phase148/retention-exceptions.json --out artifacts/phase148/retention-exception-audit-report.json');process.exitCode=2;return;}
  const reportPath=path.resolve(ROOT,String(args.monitoringReport)),registerPath=path.resolve(ROOT,String(args.exceptionRegister)),outputPath=path.resolve(ROOT,String(args.out));
  if(!within(ROOT,reportPath)||!within(ROOT,registerPath)||!within(ROOT,outputPath))throw new Error('input_or_output_path_outside_repository');
  const [monitoringReport,exceptionRegister]=await Promise.all([readJson(reportPath),readJson(registerPath)]);
  const hashes={monitoringReport:digest(await fs.readFile(reportPath)),exceptionRegister:digest(await fs.readFile(registerPath))};
  const result=evaluate({monitoringReport,exceptionRegister,hashes});
  await fs.mkdir(path.dirname(outputPath),{recursive:true});
  await fs.writeFile(outputPath,JSON.stringify(result,null,2)+'\\n');
  console.log(JSON.stringify(result,null,2));
  process.exitCode=result.status==='GOVERNANCE_POST_RELEASE_RETENTION_EXCEPTIONS_TRACEABLE_AND_ESCALATION_AUDITED'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_POST_RELEASE_RETENTION_EXCEPTION_AUDIT_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

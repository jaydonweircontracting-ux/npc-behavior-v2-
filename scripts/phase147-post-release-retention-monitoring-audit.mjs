#!/usr/bin/env node
/** Phase147: audit a bounded post-release retention monitoring window. Read-only; no archive or runtime mutation. */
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
const sha256=value=>typeof value==='string'&&/^[a-f0-9]{64}$/i.test(value);
const digest=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
const within=(root,target)=>{const relative=path.relative(root,target);return relative!==''&&relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative);};
const readJson=async target=>JSON.parse(await fs.readFile(target,'utf8'));

export function evaluate({closureReport,monitoring,hashes,now=Date.now()}) {
  const closure=obj(closureReport),record=obj(monitoring),reviewer=obj(record.independentMonitor),samples=arr(record.evidenceSamples),incidents=arr(record.incidents),findings=[];
  const check=(name,condition,detail)=>{if(!condition)findings.push({check:name,detail});};
  const closureStatus='GOVERNANCE_POST_RELEASE_RETENTION_EVIDENCE_PRESERVED_AND_CHAIN_CLOSED';
  check('phase146_closure_report_is_clean_and_hash_bound',closure.status===closureStatus&&closure.summary?.failed===0&&arr(closure.findings).length===0&&sha256(hashes.closureReport)&&record.phase146ClosureReportSha256===hashes.closureReport,{status:closure.status??null,hashMatches:record.phase146ClosureReportSha256===hashes.closureReport});
  check('monitoring_window_is_bounded_and_complete',nonempty(record.monitoringId)&&Number.isFinite(Date.parse(record.windowStart))&&Number.isFinite(Date.parse(record.windowEnd))&&Date.parse(record.windowStart)<=Date.parse(record.windowEnd)&&Date.parse(record.windowEnd)<=now&&now-Date.parse(record.windowStart)<=31*24*60*60*1000&&record.windowComplete===true,{monitoringId:record.monitoringId??null,windowStart:record.windowStart??null,windowEnd:record.windowEnd??null});
  check('monitoring_chain_identity_matches_phase146',record.closureId===closure.closureId&&record.applicationId===closure.applicationId&&record.decisionId===closure.decisionId&&record.chainId===closure.chainId&&record.manifestId===closure.manifestId&&record.sealSha256===closure.sealSha256,{closureIdMatches:record.closureId===closure.closureId,chainIdMatches:record.chainId===closure.chainId});
  check('all_preserved_evidence_samples_match_closed_inventory',samples.length>=4&&samples.every(sample=>{const item=obj(sample),source=arr(record.expectedEvidence).find(expected=>obj(expected).evidenceRef===item.evidenceRef);return source&&sha256(item.sha256)&&item.sha256===source.sha256&&item.present===true&&item.readable===true&&item.unchanged===true;})&&new Set(samples.map(sample=>obj(sample).evidenceRef)).size===samples.length&&samples.length===arr(record.expectedEvidence).length,{sampleCount:samples.length,expectedCount:arr(record.expectedEvidence).length});
  check('no_monitoring_incidents_or_integrity_drift',incidents.length===0&&record.integrityDrift===false&&record.missingEvidence===false&&record.hashMismatch===false&&record.retentionPolicyDrift===false&&record.accessAnomaly===false,{incidentCount:incidents.length,integrityDrift:record.integrityDrift??null});
  check('monitoring_reviewer_is_independent_and_fresh',nonempty(reviewer.identity)&&reviewer.role==='POST_RELEASE_RETENTION_MONITOR'&&reviewer.independent===true&&reviewer.verified===true&&nonempty(reviewer.statement)&&Number.isFinite(Date.parse(reviewer.reviewedAt))&&Date.parse(reviewer.reviewedAt)<=now&&![closure.finalReviewerIdentity,record.appliedByIdentity,record.witnessIdentity].includes(reviewer.identity),{reviewer:reviewer.identity??null,reviewedAt:reviewer.reviewedAt??null});
  check('monitoring_is_read_only_and_execution_remains_disabled',record.evidenceDeleted===false&&record.evidenceMutated===false&&record.archiveMutationPerformed===false&&record.manifestMutated===false&&record.sealMutated===false&&record.policyChanged===false&&record.executionAuthorized===false&&record.executionEnabled===false&&record.executionInvoked===false&&record.productionWritePerformed===false&&record.runtimeMutationPerformed===false,{evidenceMutated:record.evidenceMutated??null,executionInvoked:record.executionInvoked??null});
  const passed=findings.length===0;
  return {schemaVersion:1,status:passed?'GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_WINDOW_VERIFIED':'GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase146ClosureReportSha256:hashes.closureReport,monitoringRecordSha256:hashes.monitoring},monitoringId:record.monitoringId??null,closureId:closure.closureId??null,chainId:closure.chainId??null,window:{start:record.windowStart??null,end:record.windowEnd??null,complete:record.windowComplete===true},evidenceSamplesVerified:samples.length,incidentCount:incidents.length,monitorIdentity:reviewer.identity??null,findings,summary:{failed:findings.length},authority:{postReleaseMonitoringAuditOnly:true,monitoringVerified:passed,evidencePreserved:passed,archiveMutationAllowed:false,evidenceMutationAllowed:false,policyMutationAllowed:false,executionAuthorized:false,executionEnabled:false,executionInvoked:false,productionWriteAllowed:false,runtimeMutationAllowed:false}};
}

async function selfTest() {
  const now=Date.now(),evidence=[1,2,3,4].map(index=>({evidenceRef:'record-'+index,sha256:String(index).repeat(64)}));
  const closureReport={status:'GOVERNANCE_POST_RELEASE_RETENTION_EVIDENCE_PRESERVED_AND_CHAIN_CLOSED',summary:{failed:0},findings:[],closureId:'closure-146',applicationId:'application-145',decisionId:'decision-144',chainId:'chain-129',manifestId:'manifest-130',sealSha256:'a'.repeat(64),finalReviewerIdentity:'closer-D'};
  const hashes={closureReport:'b'.repeat(64),monitoring:'c'.repeat(64)};
  const monitoring={monitoringId:'monitor-147',phase146ClosureReportSha256:hashes.closureReport,closureId:closureReport.closureId,applicationId:closureReport.applicationId,decisionId:closureReport.decisionId,chainId:closureReport.chainId,manifestId:closureReport.manifestId,sealSha256:closureReport.sealSha256,windowStart:new Date(now-86400000).toISOString(),windowEnd:new Date(now-60000).toISOString(),windowComplete:true,expectedEvidence:evidence,evidenceSamples:evidence.map(item=>({...item,present:true,readable:true,unchanged:true})),incidents:[],integrityDrift:false,missingEvidence:false,hashMismatch:false,retentionPolicyDrift:false,accessAnomaly:false,evidenceDeleted:false,evidenceMutated:false,archiveMutationPerformed:false,manifestMutated:false,sealMutated:false,policyChanged:false,executionAuthorized:false,executionEnabled:false,executionInvoked:false,productionWritePerformed:false,runtimeMutationPerformed:false,appliedByIdentity:'authority-A',witnessIdentity:'witness-B',independentMonitor:{identity:'monitor-E',role:'POST_RELEASE_RETENTION_MONITOR',independent:true,verified:true,statement:'I independently verified the monitoring window and evidence samples.',reviewedAt:new Date(now-30000).toISOString()}};
  const input={closureReport,monitoring,hashes,now},valid=evaluate(input);
  const cases=[
    evaluate({...input,monitoring:{...monitoring,phase146ClosureReportSha256:'0'.repeat(64)}}),
    evaluate({...input,monitoring:{...monitoring,evidenceSamples:monitoring.evidenceSamples.slice(0,3)}}),
    evaluate({...input,monitoring:{...monitoring,incidents:[{type:'unexpected_access'}]}}),
    evaluate({...input,monitoring:{...monitoring,independentMonitor:{...monitoring.independentMonitor,identity:'closer-D'}}}),
    evaluate({...input,monitoring:{...monitoring,executionInvoked:true}}),
    evaluate({...input,monitoring:{...monitoring,windowComplete:false}})
  ];
  const pass=valid.status==='GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_WINDOW_VERIFIED'&&cases.every(result=>result.status==='GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_BLOCKED');
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:valid.status,negativeCases:cases.map(result=>result.status)},null,2));
  process.exitCode=pass?0:1;
}

async function main() {
  if(args['self-test'])return selfTest();
  if(!args.closureReport||!args.monitoring||!args.out){console.error('Usage: node scripts/phase147-post-release-retention-monitoring-audit.mjs --closureReport artifacts/phase146/post-release-chain-closure-report.json --monitoring artifacts/phase147/retention-monitoring.json --out artifacts/phase147/retention-monitoring-report.json');process.exitCode=2;return;}
  const closurePath=path.resolve(ROOT,String(args.closureReport)),monitoringPath=path.resolve(ROOT,String(args.monitoring)),outputPath=path.resolve(ROOT,String(args.out));
  if(!within(ROOT,closurePath)||!within(ROOT,monitoringPath)||!within(ROOT,outputPath))throw new Error('input_or_output_path_outside_repository');
  const [closureReport,monitoring]=await Promise.all([readJson(closurePath),readJson(monitoringPath)]);
  const hashes={closureReport:digest(await fs.readFile(closurePath)),monitoring:digest(await fs.readFile(monitoringPath))};
  const report=evaluate({closureReport,monitoring,hashes});
  await fs.mkdir(path.dirname(outputPath),{recursive:true});
  await fs.writeFile(outputPath,JSON.stringify(report,null,2)+'\\n');
  console.log(JSON.stringify(report,null,2));
  process.exitCode=report.status==='GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_WINDOW_VERIFIED'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_POST_RELEASE_RETENTION_MONITORING_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

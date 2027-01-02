#!/usr/bin/env node
/** Phase177: independently audit the complete assurance sign-off chain. Read-only; never grants or writes sign-off. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const REQUIRED=[
 {phase:170,status:'GOVERNANCE_CORRECTIVE_ACTION_CLOSURE_READINESS_VERIFIED_READ_ONLY'},
 {phase:171,status:'GOVERNANCE_SUSTAINED_CONTROL_MONITORING_VERIFIED_READ_ONLY'},
 {phase:172,status:'GOVERNANCE_MONITORING_INCIDENT_DRIFT_VERIFIED_READ_ONLY'},
 {phase:173,status:'GOVERNANCE_POST_INCIDENT_LEARNING_VERIFIED_READ_ONLY'},
 {phase:174,status:'GOVERNANCE_CORRECTIVE_ACTION_EFFECTIVENESS_VERIFIED_READ_ONLY'},
 {phase:175,status:'GOVERNANCE_POST_RESILIENCE_CONTROLS_REVALIDATED_READ_ONLY'},
 {phase:176,status:'GOVERNANCE_CONTINUOUS_ASSURANCE_TREND_VERIFIED_READ_ONLY'}
];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),inside=(a,b)=>{const r=path.relative(a,b);return r!==''&&!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r);},read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
function evaluate({manifest,observed,now=Date.now()}){
 const m=obj(manifest),entries=arr(m.phases),approvers=arr(m.approvers),findings=[],byPhase=new Map(entries.map(e=>[obj(e).phase,obj(e)]));
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('manifest_identity_and_version_valid',txt(m.manifestId)&&m.schemaVersion===1,{manifestId:m.manifestId??null,schemaVersion:m.schemaVersion??null});
 add('all_seven_required_phase_reports_are_present_exactly_once',entries.length===REQUIRED.length&&REQUIRED.every(r=>byPhase.has(r.phase))&&new Set(entries.map(e=>obj(e).phase)).size===entries.length,{observedPhases:entries.map(e=>obj(e).phase)});
 for(const r of REQUIRED){
  const e=obj(byPhase.get(r.phase)),o=obj(observed[String(r.phase)]),v=obj(e.museVerification);
  add('phase_'+r.phase+'_script_and_report_hashes_match',hash(e.scriptSha256)&&hash(e.reportSha256)&&e.scriptSha256===o.scriptSha256&&e.reportSha256===o.reportSha256,{phase:r.phase,scriptMatches:e.scriptSha256===o.scriptSha256,reportMatches:e.reportSha256===o.reportSha256});
  add('phase_'+r.phase+'_has_expected_success_status',e.status===r.status,{phase:r.phase,status:e.status??null,expected:r.status});
  add('phase_'+r.phase+'_muse_verification_is_current_and_passed',v.status==='PASS'&&txt(v.reviewerIdentity)&&txt(v.evidenceRef)&&hash(v.evidenceSha256)&&Number.isFinite(Date.parse(v.verifiedAt))&&Date.parse(v.verifiedAt)<=now&&now-Date.parse(v.verifiedAt)<=30*86400000,{phase:r.phase,verificationStatus:v.status??null,verifiedAt:v.verifiedAt??null});
  add('phase_'+r.phase+'_report_is_current',Number.isFinite(Date.parse(e.generatedAt))&&Date.parse(e.generatedAt)<=now&&now-Date.parse(e.generatedAt)<=30*86400000,{phase:r.phase,generatedAt:e.generatedAt??null});
  if(r.phase>170){const prev=byPhase.get(r.phase-1);add('phase_'+r.phase+'_upstream_report_link_is_contiguous',txt(e.upstreamReportSha256)&&hash(e.upstreamReportSha256)&&e.upstreamReportSha256===obj(prev).reportSha256,{phase:r.phase,upstreamMatches:e.upstreamReportSha256===obj(prev).reportSha256});}
 }
 add('independent_approval_authority_is_dual_and_separated',approvers.length>=2&&approvers.every(a=>obj(a).authorized===true&&obj(a).independent===true&&obj(a).attested===true&&txt(obj(a).identity)&&txt(obj(a).authorityBasis)&&txt(obj(a).evidenceRef)&&hash(obj(a).evidenceSha256))&&new Set(approvers.map(a=>obj(a).identity)).size===approvers.length&&REQUIRED.every(r=>approvers.every(a=>a.identity!==obj(obj(byPhase.get(r.phase)).museVerification).reviewerIdentity)),{approverCount:approvers.length});
 add('signoff_is_not_already_granted_or_mutated_by_this_audit',m.signoffGranted===false&&m.signoffWritten===false&&m.governanceStateMutated===false&&m.notificationsSent===false&&m.executionInvoked===false&&m.productionWritePerformed===false&&m.runtimeMutationPerformed===false,{signoffGranted:m.signoffGranted??null,signoffWritten:m.signoffWritten??null});
 add('manifest_review_is_recent_and_read_only',Number.isFinite(Date.parse(m.reviewedAt))&&Date.parse(m.reviewedAt)<=now&&now-Date.parse(m.reviewedAt)<=30*86400000&&m.readOnlyAttested===true,{reviewedAt:m.reviewedAt??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_VERIFIED_READ_ONLY':'GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_BLOCKED',generatedAt:new Date(now).toISOString(),manifestId:m.manifestId??null,phasesChecked:REQUIRED.map(r=>r.phase),findings,summary:{failed:findings.length},authority:{auditOnly:true,signoffGranted:false,signoffWritten:false,governanceStateMutated:false,notificationsSent:false,executionInvoked:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),entries=REQUIRED.map((r,i)=>({phase:r.phase,status:r.status,scriptSha256:String(i+1).repeat(64),reportSha256:String(i+2).repeat(64),generatedAt:new Date(now-60000).toISOString(),...(i?{upstreamReportSha256:String(i+1).repeat(64)}:{}),museVerification:{status:'PASS',reviewerIdentity:'muse-'+r.phase,verifiedAt:new Date(now-60000).toISOString(),evidenceRef:'muse-proof-'+r.phase,evidenceSha256:'a'.repeat(64)}})),observed=Object.fromEntries(entries.map(e=>[String(e.phase),{scriptSha256:e.scriptSha256,reportSha256:e.reportSha256}])),manifest={schemaVersion:1,manifestId:'ASSURANCE-SIGNOFF-177',phases:entries,approvers:[{identity:'approver-a',authorized:true,independent:true,attested:true,authorityBasis:'delegated governance authority',evidenceRef:'approval-a',evidenceSha256:'b'.repeat(64)},{identity:'approver-b',authorized:true,independent:true,attested:true,authorityBasis:'independent assurance authority',evidenceRef:'approval-b',evidenceSha256:'c'.repeat(64)}],reviewedAt:new Date(now-60000).toISOString(),readOnlyAttested:true,signoffGranted:false,signoffWritten:false,governanceStateMutated:false,notificationsSent:false,executionInvoked:false,productionWritePerformed:false,runtimeMutationPerformed:false};
 const good=evaluate({manifest,observed,now}),wrongHash=evaluate({manifest:{...manifest,phases:entries.map((e,i)=>i===3?{...e,reportSha256:'0'.repeat(64)}:e)},observed,now}),missing=evaluate({manifest:{...manifest,phases:entries.filter(e=>e.phase!==174)},observed,now}),failed=evaluate({manifest:{...manifest,phases:entries.map(e=>e.phase===172?{...e,status:'GOVERNANCE_MONITORING_INCIDENT_DRIFT_BLOCKED'}:e)},observed,now}),stale=evaluate({manifest:{...manifest,phases:entries.map(e=>e.phase===175?{...e,generatedAt:new Date(now-31*86400000).toISOString()}:e)},observed,now}),overlap=evaluate({manifest:{...manifest,approvers:[{...manifest.approvers[0],identity:'muse-170'},manifest.approvers[1]]},observed,now}),mutation=evaluate({manifest:{...manifest,signoffWritten:true},observed,now}),cases=[wrongHash,missing,failed,stale,overlap,mutation],pass=good.status==='GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_VERIFIED_READ_ONLY'&&cases.every(x=>x.status==='GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,wrongUpstreamHash:wrongHash.status,missingPhaseReport:missing.status,nonSuccessUpstream:failed.status,staleEvidence:stale.status,reviewerOverlap:overlap.status,attemptedMutation:mutation.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.manifest||!args.out){console.error('Usage: node scripts/phase177-independent-assurance-signoff-integrity-audit.mjs --manifest <json> --out <json>');process.exitCode=2;return;}
 const mp=path.resolve(ROOT,String(args.manifest)),manifest=await read(mp);if(!inside(ROOT,mp))throw new Error('manifest_path_outside_repository');
 const observed={};for(const e of arr(manifest.phases)){const v=obj(e);for(const k of ['scriptPath','reportPath']){if(!txt(v[k]))continue;const p=path.resolve(ROOT,v[k]);if(!inside(ROOT,p))throw new Error('evidence_path_outside_repository:'+v[k]);const b=await fs.readFile(p);(observed[String(v.phase)]??={})[k==='scriptPath'?'scriptSha256':'reportSha256']=sha(b);}}
 const report=evaluate({manifest,observed}),out=path.resolve(ROOT,String(args.out));if(!inside(ROOT,out))throw new Error('output_path_outside_repository');await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_VERIFIED_READ_ONLY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_ASSURANCE_SIGNOFF_CHAIN_INTEGRITY_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

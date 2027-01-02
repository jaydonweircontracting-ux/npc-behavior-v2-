#!/usr/bin/env node
/** Phase112: independently hash retained source artifact bytes against the Phase111 manifest. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.resolve(ROOT,v),inside=(base,target)=>{const rel=path.relative(base,target);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
async function evaluate({retentionReport,retentionManifest,plan,hashes,now=Date.now()}){
 const r=obj(retentionReport),m=obj(retentionManifest),p=obj(plan),samples=arr(p.samples),findings=[],manifestItems=arr(m.artifacts),byId=new Map(manifestItems.map(x=>[x?.artifactId,x]));
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('phase111_retention_audit_clean_and_plan_hash_bound',r.status==='GOVERNANCE_EVIDENCE_RETENTION_MANIFEST_ACCEPTED'&&hash(hashes.report)&&hash(hashes.manifest)&&p.phase111ReportSha256===hashes.report&&p.retentionManifestSha256===hashes.manifest&&r.policyId===m.policyId&&r.artifactCount===manifestItems.length&&r.summary?.failed===0&&arr(r.findings).length===0,{reportStatus:r.status??null,reportHashMatches:p.phase111ReportSha256===hashes.report,manifestHashMatches:p.retentionManifestSha256===hashes.manifest});
 const ids=new Set(),paths=new Set();let sampleOk=samples.length===manifestItems.length&&samples.length>0;
 const results=[];
 for(const [i,sample] of samples.entries()){
  const x=obj(sample),item=byId.get(x.artifactId),artifactPath=text(x.artifactPath)?file(x.artifactPath):'';
  let actualHash=null,actualSize=null,error=null;
  if(!text(x.artifactId)||ids.has(x.artifactId)||!item||!text(x.artifactPath)||paths.has(x.artifactPath)){sampleOk=false;error='invalid_or_duplicate_sample_reference';}
  if(text(x.artifactId))ids.add(x.artifactId);if(text(x.artifactPath))paths.add(x.artifactPath);
  if(!error&&!inside(ROOT,artifactPath)){sampleOk=false;error='artifact_path_outside_repository_root';}
  if(!error){try{const bytes=await fs.readFile(artifactPath);actualHash=sha(bytes);actualSize=bytes.length;}catch(e){sampleOk=false;error='artifact_read_failed:'+String(e?.code||e?.message||e);}}
  const matches=!error&&actualHash===item.sha256&&actualSize===item.sizeBytes;
  if(!matches){sampleOk=false;if(!error)error='artifact_bytes_hash_or_size_mismatch';}
  results.push({artifactId:x.artifactId??null,artifactPath:x.artifactPath??null,expectedSha256:item?.sha256??null,actualSha256:actualHash,expectedSizeBytes:item?.sizeBytes??null,actualSizeBytes:actualSize,verified:matches,error});
 }
 add('all_manifest_artifacts_verified_from_actual_bytes',sampleOk&&ids.size===manifestItems.length&&new Set(samples.map(x=>x?.artifactId)).size===samples.length&&results.every(x=>x.verified),{manifestArtifactCount:manifestItems.length,sampledCount:samples.length,verifiedCount:results.filter(x=>x.verified).length});
 add('sampling_plan_is_complete_and_read_only',p.planId&&p.samplingMode==='FULL_MANIFEST'&&p.sampledAt&&Date.parse(p.sampledAt)<=now&&p.readOnly===true&&p.archiveMutationRequested===false&&p.productionWriteRequested===false&&p.runtimeMutationRequested===false,{planId:p.planId??null,samplingMode:p.samplingMode??null,readOnly:p.readOnly??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_VERIFIED':'GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase111RetentionReportSha256:hashes.report,retentionManifestSha256:hashes.manifest,verificationPlanSha256:hashes.plan},planId:p.planId??null,policyId:m.policyId??null,artifactCount:manifestItems.length,verifiedArtifactCount:results.filter(x=>x.verified).length,artifacts:results,findings,summary:{failed:findings.length},authority:{artifactByteVerificationAuditOnly:true,recoveryExecutionAuthorized:false,recoveryExecutedByVerifier:false,executionEnabled:false,executionInvoked:false,archiveMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),h={report:'a'.repeat(64),manifest:'b'.repeat(64),plan:'c'.repeat(64)},artifactBytes=await fs.readFile(fileURLToPath(import.meta.url)),artifactPath=path.relative(ROOT,fileURLToPath(import.meta.url)),manifest={policyId:'policy-1',artifacts:[{artifactId:'a1',sha256:sha(artifactBytes),sizeBytes:artifactBytes.length}]},retentionReport={status:'GOVERNANCE_EVIDENCE_RETENTION_MANIFEST_ACCEPTED',policyId:'policy-1',artifactCount:1,findings:[],summary:{failed:0}},plan={planId:'plan-1',phase111ReportSha256:h.report,retentionManifestSha256:h.manifest,samplingMode:'FULL_MANIFEST',sampledAt:new Date(now-1000).toISOString(),readOnly:true,archiveMutationRequested:false,productionWriteRequested:false,runtimeMutationRequested:false,samples:[{artifactId:'a1',artifactPath}]};
 const input={retentionReport,retentionManifest:manifest,plan,hashes:h,now},good=await evaluate(input),wrongHash=await evaluate({...input,plan:{...plan,retentionManifestSha256:'0'.repeat(64)}}),missing=await evaluate({...input,plan:{...plan,samples:[]}}),unsafe=await evaluate({...input,plan:{...plan,runtimeMutationRequested:true}}),badItem=await evaluate({...input,retentionManifest:{...manifest,artifacts:[{...manifest.artifacts[0],sha256:'0'.repeat(64)}]}});
 const pass=good.status==='GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_VERIFIED'&&[wrongHash,missing,unsafe,badItem].every(x=>x.status==='GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,wrongManifestHash:wrongHash.status,incompleteSampling:missing.status,mutationRequested:unsafe.status,artifactHashMismatch:badItem.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.retentionReport||!args.manifest||!args.plan||!args.out){console.error('Usage: node scripts/phase112-governance-artifact-byte-audit.mjs --retentionReport artifacts/phase111/retention-audit-report.json --manifest artifacts/phase111/retention-manifest.json --plan artifacts/phase112/byte-verification-plan.json --out artifacts/phase112/byte-verification-report.json');process.exitCode=2;return;}
 const paths={report:file(String(args.retentionReport)),manifest:file(String(args.manifest)),plan:file(String(args.plan))},[retentionReport,retentionManifest,plan]=await Promise.all([read(paths.report),read(paths.manifest),read(paths.plan)]),hashes={report:sha(await fs.readFile(paths.report)),manifest:sha(await fs.readFile(paths.manifest)),plan:sha(await fs.readFile(paths.plan))},report=await evaluate({retentionReport,retentionManifest,plan,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_VERIFIED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

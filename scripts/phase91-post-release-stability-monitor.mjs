#!/usr/bin/env node
/** Phase91: evaluate supplied post-release stability evidence. No live monitoring or deployment actions. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase90,observations,phase90Sha256,observationsSha256,now=Date.now()}){
 const p=obj(phase90),release=obj(p.release),rows=arr(obj(observations).observations),required=['immediate','short','extended'],found=new Set(),seen=new Set(),findings=[];let prior=Date.parse(release.completedAt??'');
 const target={commit:release.targetCommitSha,runtime:release.targetRuntimeSha256,build:release.targetBuildId};
 const sourceOk=p.status==='RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED'&&hash(phase90Sha256)&&hash(observationsSha256)&&text(release.releaseId)&&text(release.recoveryId)&&text(target.commit)&&hash(target.runtime)&&text(target.build)&&p.authority?.runtimeMutationAllowed===false&&arr(p.findings).length===0&&Object.values(obj(p.checks)).length>0&&Object.values(obj(p.checks)).every(x=>x?.pass===true);
 if(!sourceOk)findings.push({check:'phase90_release_source_valid',status:p.status??null,sourceHashesValid:hash(phase90Sha256)&&hash(observationsSha256),targetComplete:text(target.commit)&&hash(target.runtime)&&text(target.build)});
 for(let i=0;i<rows.length;i++){
  const r=obj(rows[i]),ts=Date.parse(r.observedAt),id=r.observationId,served=obj(r.servedIdentity),smokes=arr(r.smokeTests);
  const checks={id:text(id)&&!seen.has(id),time:Number.isFinite(ts)&&ts>=prior&&ts<=now,window:required.includes(r.window),fresh:Number.isFinite(Number(r.maxAgeMinutes))&&Number(r.maxAgeMinutes)>0&&Number.isFinite(ts)&&now-ts<=Number(r.maxAgeMinutes)*60000,releaseBinding:r.releaseId===release.releaseId&&r.recoveryId===release.recoveryId,environment:r.environment==='production',identity:served.verified===true&&served.commitSha===target.commit&&served.runtimeSha256===target.runtime&&served.buildId===target.build,health:r.endpointAvailable===true&&r.pageErrors===0&&r.unhandledRejections===0&&r.crashes===0,smoke:smokes.length>=3&&smokes.every(s=>s?.passed===true&&hash(s.evidenceSha256)),provenance:hash(r.probeBundleSha256)&&hash(r.servedArtifactSha256)&&hash(r.monitoringEvidenceSha256)};
  if(!Object.values(checks).every(Boolean))findings.push({index:i,observationId:id??null,checks});
  if(Number.isFinite(ts))prior=ts;if(text(id))seen.add(id);if(required.includes(r.window))found.add(r.window);
 }
 const missing=required.filter(x=>!found.has(x));if(missing.length)findings.push({check:'required_release_windows_present',missing});
 if(rows.length!==3)findings.push({check:'exactly_three_release_observations',count:rows.length});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'POST_RELEASE_STABILITY_CONFIRMED':'POST_RELEASE_STABILITY_NOT_CONFIRMED',generatedAt:new Date(now).toISOString(),phase90ReportSha256:phase90Sha256,observationsSha256,release:{releaseId:release.releaseId??null,recoveryId:release.recoveryId??null,targetCommitSha:target.commit??null,targetRuntimeSha256:target.runtime??null,targetBuildId:target.build??null},observationCount:rows.length,requiredWindows:required,observedWindows:[...found],findings,summary:{passedObservations:rows.filter((r,i)=>!findings.some(f=>f.index===i)).length,failedObservations:findings.filter(f=>Number.isInteger(f.index)).length,missingWindows:missing,failed:findings.length},authority:{evidenceEvaluationOnly:true,liveMonitoringPerformed:false,notificationsSent:false,releaseExecuted:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),phase90={status:'RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED',authority:{runtimeMutationAllowed:false},findings:[],checks:{all:{pass:true}},release:{releaseId:'rel-1',recoveryId:'rec-1',targetCommitSha:'commit-1',targetRuntimeSha256:'a'.repeat(64),targetBuildId:'build-1',completedAt:new Date(now-240000).toISOString()}};
 const observations={observations:['immediate','short','extended'].map((window,i)=>({observationId:'obs-'+i,window,observedAt:new Date(now-(3-i)*60000).toISOString(),maxAgeMinutes:15,releaseId:'rel-1',recoveryId:'rec-1',environment:'production',servedIdentity:{verified:true,commitSha:'commit-1',runtimeSha256:'a'.repeat(64),buildId:'build-1'},endpointAvailable:true,pageErrors:0,unhandledRejections:0,crashes:0,smokeTests:[1,2,3].map(n=>({passed:true,evidenceSha256:String(n).repeat(64)})),probeBundleSha256:'b'.repeat(64),servedArtifactSha256:'c'.repeat(64),monitoringEvidenceSha256:'d'.repeat(64)}))};
 const input={phase90,observations,phase90Sha256:'e'.repeat(64),observationsSha256:'f'.repeat(64),now},good=evaluate(input),drift=evaluate({...input,observations:{observations:observations.observations.map((r,i)=>i===1?{...r,servedIdentity:{...r.servedIdentity,buildId:'drift'}}:r)}}),stale=evaluate({...input,observations:{observations:observations.observations.map((r,i)=>i===0?{...r,observedAt:new Date(now-3600000).toISOString()}:r)}}),missing=evaluate({...input,observations:{observations:observations.observations.slice(0,2)}});
 const pass=good.status==='POST_RELEASE_STABILITY_CONFIRMED'&&[drift,stale,missing].every(x=>x.status==='POST_RELEASE_STABILITY_NOT_CONFIRMED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',stable:good.status,identityDrift:drift.status,staleObservation:stale.status,missingWindow:missing.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase90||!args.observations||!args.out){console.error('Usage: node scripts/phase91-post-release-stability-monitor.mjs --phase90 artifacts/phase90/release-verification.json --observations artifacts/phase91/release-stability-observations.json --out artifacts/phase91/release-stability-report.json');process.exitCode=2;return;}
 const a=file(String(args.phase90)),b=file(String(args.observations)),[phase90,observations]=await Promise.all([read(a),read(b)]);
 const report=evaluate({phase90,observations,phase90Sha256:sha(await fs.readFile(a)),observationsSha256:sha(await fs.readFile(b))}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='POST_RELEASE_STABILITY_CONFIRMED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'POST_RELEASE_STABILITY_NOT_CONFIRMED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

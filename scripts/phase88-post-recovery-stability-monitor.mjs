#!/usr/bin/env node
/** Phase88: evaluate a supplied post-recovery stability campaign. No live probes or runtime actions. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase87,observations,bundleSha,now=Date.now()}){
 const p=obj(phase87),expected=obj(p.recovery),rows=arr(obj(observations).observations),findings=[],seen=new Set();let prior=-Infinity;
 const requiredWindows=['immediate','short','extended'],found=new Set();
 const targetComplete=text(expected.rollbackTargetCommitSha)&&hash(expected.rollbackTargetRuntimeSha256)&&text(expected.rollbackTargetBuildId);
 for(let i=0;i<rows.length;i++){
  const r=obj(rows[i]),ts=Date.parse(r.observedAt),id=r.observationId,identity=obj(r.servedIdentity),smokes=arr(r.smokeTests);
  const checks={id:text(id)&&!seen.has(id),time:Number.isFinite(ts)&&ts>=prior&&ts<=now,window:requiredWindows.includes(r.window),fresh:Number.isFinite(Number(r.maxAgeMinutes))&&Number(r.maxAgeMinutes)>0&&Number.isFinite(ts)&&now-ts<=Number(r.maxAgeMinutes)*60000,identity:targetComplete&&identity.verified===true&&identity.commitSha===expected.rollbackTargetCommitSha&&identity.runtimeSha256===expected.rollbackTargetRuntimeSha256&&identity.buildId===expected.rollbackTargetBuildId,health:r.endpointAvailable===true&&r.pageErrors===0&&r.unhandledRejections===0&&r.crashes===0,smoke:smokes.length>=3&&smokes.every(s=>s?.passed===true&&hash(s.evidenceSha256)),provenance:hash(r.probeBundleSha256)&&hash(r.servedArtifactSha256)&&hash(r.monitoringEvidenceSha256)};
  if(!Object.values(checks).every(Boolean))findings.push({index:i,observationId:id??null,checks});
  if(Number.isFinite(ts))prior=ts;if(text(id))seen.add(id);if(requiredWindows.includes(r.window))found.add(r.window);
 }
 const missing=requiredWindows.filter(x=>!found.has(x));if(missing.length)findings.push({check:'required_windows_present',missing});
 if(p.status!=='RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED'||!hash(bundleSha)||!targetComplete)findings.push({check:'phase87_source_valid',status:p.status??null,bundleShaValid:hash(bundleSha),rollbackTargetComplete:targetComplete});
 if(rows.length!==3)findings.push({check:'exactly_three_observations',count:rows.length});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'POST_RECOVERY_STABILITY_CONFIRMED':'POST_RECOVERY_STABILITY_NOT_CONFIRMED',generatedAt:new Date(now).toISOString(),phase87ReportSha256:bundleSha,observationCount:rows.length,requiredWindows,observedWindows:[...found],findings,summary:{passedObservations:rows.filter((r,i)=>!findings.some(f=>f.index===i)).length,failedObservations:findings.filter(f=>Number.isInteger(f.index)).length,missingWindows:missing},authority:{evidenceEvaluationOnly:true,liveProbesExecuted:false,notificationsSent:false,recoveryExecuted:false,rollbackPerformed:false,deploymentPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),identity={commitSha:'old',runtimeSha256:'a'.repeat(64),buildId:'old-build',verified:true};
 const observations={observations:['immediate','short','extended'].map((window,i)=>({observationId:'o'+i,window,observedAt:new Date(now-(3-i)*60000).toISOString(),maxAgeMinutes:60,servedIdentity:identity,endpointAvailable:true,pageErrors:0,unhandledRejections:0,crashes:0,smokeTests:[1,2,3].map(n=>({passed:true,evidenceSha256:String(n).repeat(64)})),probeBundleSha256:'b'.repeat(64),servedArtifactSha256:'c'.repeat(64),monitoringEvidenceSha256:'d'.repeat(64)}))};
 const phase87={status:'RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED',recovery:{rollbackTargetCommitSha:'old',rollbackTargetRuntimeSha256:'a'.repeat(64),rollbackTargetBuildId:'old-build'}};
 const input={phase87,observations,bundleSha:'e'.repeat(64),now};
 const good=evaluate(input),drift=evaluate({...input,observations:{observations:observations.observations.map((x,i)=>i===1?{...x,servedIdentity:{...identity,buildId:'drift'}}:x)}}),stale=evaluate({...input,observations:{observations:observations.observations.map((x,i)=>i===0?{...x,observedAt:new Date(now-7200000).toISOString()}:x)}}),missing=evaluate({...input,observations:{observations:observations.observations.slice(0,2)}});
 const pass=good.status==='POST_RECOVERY_STABILITY_CONFIRMED'&&[drift,stale,missing].every(x=>x.status==='POST_RECOVERY_STABILITY_NOT_CONFIRMED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',stable:good.status,identityDrift:drift.status,staleObservation:stale.status,missingWindow:missing.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase87||!args.observations||!args.out){console.error('Usage: node scripts/phase88-post-recovery-stability-monitor.mjs --phase87 artifacts/phase87/recovery-verification.json --observations artifacts/phase88/stability-observations.json --out artifacts/phase88/stability-report.json');process.exitCode=2;return;}
 const a=file(String(args.phase87)),b=file(String(args.observations)),[phase87,observations]=await Promise.all([read(a),read(b)]);
 const report=evaluate({phase87,observations,bundleSha:sha(await fs.readFile(a))}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='POST_RECOVERY_STABILITY_CONFIRMED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'POST_RECOVERY_STABILITY_NOT_CONFIRMED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

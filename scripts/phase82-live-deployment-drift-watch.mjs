#!/usr/bin/env node
/** Phase82: compare fresh live probes with a Phase81-audited deployment identity. Read-only; never deploys or rolls back. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
const validDate=v=>Number.isFinite(Date.parse(v));
function evaluate({audit,probes,auditSha,probesSha,now=Date.now(),maxAgeMs=15*60*1000,maxFutureSkewMs=60*1000}){
 const a=obj(audit),d=obj(a.deployment),identity={commitSha:d.servedCommitSha,runtimeSha256:d.servedRuntimeSha256,buildId:d.servedBuildId};
 const checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass:Boolean(pass),detail};if(!pass)findings.push({check:name,detail});};
 add('phase81_audit_accepted',a.status==='DEPLOYMENT_RECEIPT_AUDITED'&&obj(a.authority).deploymentEvidenceAuditOnly===true&&obj(a.authority).runtimeMutationAllowed===false,{status:a.status??null});
 add('baseline_identity_complete',text(identity.commitSha)&&hash(identity.runtimeSha256)&&text(identity.buildId),identity);
 add('phase81_source_provenance',hash(obj(a.sourceHashes).phase80DecisionSha256)&&hash(obj(a.sourceHashes).authorizationSha256)&&hash(obj(a.sourceHashes).deploymentReceiptSha256),a.sourceHashes??null);
 const list=arr(probes),observed=list.map(p=>obj(p));
 add('probe_set_nonempty',observed.length>0,{count:observed.length});
 const seen=new Set();
 for(let i=0;i<observed.length;i++){
  const p=observed[i],label=text(p.probeId)?p.probeId:String(i+1),prefix='probe_'+label+'_';
  add(prefix+'unique_id',!seen.has(label),{probeId:label});seen.add(label);
  const ts=Date.parse(p.observedAt),age=now-ts;
  add(prefix+'timestamp_fresh',validDate(p.observedAt)&&age<=maxAgeMs&&age>=-maxFutureSkewMs,{observedAt:p.observedAt??null,ageMs:Number.isFinite(age)?age:null,maxAgeMs,maxFutureSkewMs});
  add(prefix+'endpoint_available',p.endpointAvailable===true&&Number.isFinite(p.httpStatus)&&p.httpStatus>=200&&p.httpStatus<400,{endpointAvailable:p.endpointAvailable??false,httpStatus:p.httpStatus??null});
  add(prefix+'identity_matches',p.servedCommitSha===identity.commitSha&&p.servedRuntimeSha256===identity.runtimeSha256&&p.servedBuildId===identity.buildId&&p.identityVerified===true,{servedCommitSha:p.servedCommitSha??null,servedRuntimeSha256:p.servedRuntimeSha256??null,servedBuildId:p.servedBuildId??null,identityVerified:p.identityVerified??false});
  add(prefix+'browser_health',arr(p.pageErrors).length===0&&arr(p.unhandledRejections).length===0&&p.crashed!==true,{pageErrors:arr(p.pageErrors),unhandledRejections:arr(p.unhandledRejections),crashed:p.crashed??false});
  add(prefix+'smoke_health',p.smokePassed===true&&hash(p.smokeEvidenceSha256),{smokePassed:p.smokePassed??false,smokeEvidenceSha256:p.smokeEvidenceSha256??null});
  add(prefix+'rollback_readiness',p.rollbackAvailable===true&&text(p.rollbackCommitSha)&&hash(p.rollbackArtifactSha256),{rollbackAvailable:p.rollbackAvailable??false,rollbackCommitSha:p.rollbackCommitSha??null,rollbackArtifactSha256:p.rollbackArtifactSha256??null});
  add(prefix+'probe_provenance',text(p.source)&&hash(p.rawEvidenceSha256),{source:p.source??null,rawEvidenceSha256:p.rawEvidenceSha256??null});
 }
 const sorted=observed.map(p=>Date.parse(p.observedAt)).filter(Number.isFinite).sort((x,y)=>x-y);
 add('observation_window_ordered',sorted.length===observed.length&&sorted.every((v,i)=>i===0||v>=sorted[i-1]),{timestamps:observed.map(p=>p.observedAt??null)});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'LIVE_DEPLOYMENT_IDENTITY_STABLE':'LIVE_DEPLOYMENT_DRIFT_DETECTED',generatedAt:new Date(now).toISOString(),baseline:identity,sourceHashes:{phase81AuditSha256:auditSha,probeBundleSha256:probesSha},probeCount:observed.length,checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{readOnly:true,liveProbePerformedByAuditor:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false},interpretation:pass?'Every supplied fresh probe agrees with the Phase81-audited served identity and reports endpoint, browser, smoke and rollback health. This report does not independently contact the live endpoint.':'At least one baseline, freshness, endpoint, identity, health, rollback or evidence check failed. Treat the deployment as drifted or unverified; investigate evidence and follow the separately authorized incident/rollback process.'};
}
async function selfTest(){
 const now=Date.now(),audit={status:'DEPLOYMENT_RECEIPT_AUDITED',authority:{deploymentEvidenceAuditOnly:true,runtimeMutationAllowed:false},deployment:{servedCommitSha:'abc123',servedRuntimeSha256:'a'.repeat(64),servedBuildId:'build-82'},sourceHashes:{phase80DecisionSha256:'b'.repeat(64),authorizationSha256:'c'.repeat(64),deploymentReceiptSha256:'d'.repeat(64)}};
 const probe={probeId:'edge-a',observedAt:new Date(now-30000).toISOString(),endpointAvailable:true,httpStatus:200,servedCommitSha:'abc123',servedRuntimeSha256:'a'.repeat(64),servedBuildId:'build-82',identityVerified:true,pageErrors:[],unhandledRejections:[],crashed:false,smokePassed:true,smokeEvidenceSha256:'e'.repeat(64),rollbackAvailable:true,rollbackCommitSha:'rollback-1',rollbackArtifactSha256:'f'.repeat(64),source:'synthetic-self-test',rawEvidenceSha256:'1'.repeat(64)};
 const input={audit,probes:[probe],auditSha:'2'.repeat(64),probesSha:'3'.repeat(64),now};
 const good=evaluate(input),drift=evaluate({...input,probes:[{...probe,servedBuildId:'old'}]}),stale=evaluate({...input,probes:[{...probe,observedAt:new Date(now-60*60*1000).toISOString()}]}),offline=evaluate({...input,probes:[{...probe,endpointAvailable:false,httpStatus:503}]}),missingRollback=evaluate({...input,probes:[{...probe,rollbackAvailable:false}]});
 const pass=good.status==='LIVE_DEPLOYMENT_IDENTITY_STABLE'&&[drift,stale,offline,missingRollback].every(x=>x.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',stable:good.status,identityDrift:drift.status,staleProbe:stale.status,endpointFailure:offline.status,rollbackUnavailable:missingRollback.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase81-audit','probes','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase82-live-deployment-drift-watch.mjs --phase81-audit artifacts/phase81/deployment-audit.json --probes artifacts/phase82/live-probes.json --out artifacts/phase82/drift-watch.json [--max-age-minutes 15]');process.exitCode=2;return;}
 const auditPath=file(String(args['phase81-audit'])),probePath=file(String(args.probes)),out=file(String(args.out));
 const [audit,probeBundle]=await Promise.all([read(auditPath),read(probePath)]);
 const probes=Array.isArray(probeBundle)?probeBundle:arr(obj(probeBundle).probes);
 const maxAge=args['max-age-minutes']===undefined?15:Number(args['max-age-minutes']);
 if(!Number.isFinite(maxAge)||maxAge<=0)throw new Error('--max-age-minutes must be a positive number');
 const report=evaluate({audit,probes,auditSha:sha(await fs.readFile(auditPath)),probesSha:sha(await fs.readFile(probePath)),maxAgeMs:maxAge*60000});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='LIVE_DEPLOYMENT_IDENTITY_STABLE'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'LIVE_DEPLOYMENT_DRIFT_DETECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

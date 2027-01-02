#!/usr/bin/env node
/** Phase83: verify Phase82 report evidence and build a chronological drift incident ledger. Read-only. */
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
function evaluate(bundle,bundleSha){
 const entries=arr(obj(bundle).reports),findings=[],seen=new Set(),events=[],baselineKeys=new Set();
 let previous=-Infinity,consecutiveDrift=0,maxConsecutiveDrift=0;
 for(let i=0;i<entries.length;i++){
  const e=obj(entries[i]),r=obj(e.report),id=text(e.reportId)?e.reportId:String(i+1),ts=Date.parse(e.observedAt);
  const statusValid=['LIVE_DEPLOYMENT_IDENTITY_STABLE','LIVE_DEPLOYMENT_DRIFT_DETECTED'].includes(r.status);
  const identity=obj(r.baseline),identityValid=text(identity.commitSha)&&hash(identity.runtimeSha256)&&text(identity.buildId);
  const sourceHashes=obj(r.sourceHashes),sourcesValid=hash(sourceHashes.phase81AuditSha256)&&hash(sourceHashes.probeBundleSha256);
  const reportBytes=Buffer.from(JSON.stringify(r,null,2)+'\\n');
  const reportHashMatches=hash(e.reportSha256)&&sha(reportBytes)===e.reportSha256;
  const valid=text(e.source)&&hash(e.reportSha256)&&reportHashMatches&&Number.isFinite(ts)&&ts>=previous&&!seen.has(id)&&statusValid&&obj(r.authority).readOnly===true&&identityValid&&sourcesValid;
  const reasons=[];
  if(!text(e.source))reasons.push('missing source');
  if(!hash(e.reportSha256)||!reportHashMatches)reasons.push('report SHA-256 does not match canonical Phase82 report bytes');
  if(!Number.isFinite(ts)||ts<previous)reasons.push('invalid or unordered timestamp');
  if(seen.has(id))reasons.push('duplicate report ID');
  if(!statusValid||obj(r.authority).readOnly!==true)reasons.push('unrecognized Phase82 status or missing read-only marker');
  if(!identityValid||!sourcesValid)reasons.push('missing/invalid baseline identity or source hashes');
  if(!valid)findings.push({index:i,reportId:id,reason:reasons.join('; ')});
  if(Number.isFinite(ts))previous=ts;
  seen.add(id);
  const baselineKey=identityValid?[identity.commitSha,identity.runtimeSha256,identity.buildId].join('|'):null;
  if(baselineKey)baselineKeys.add(baselineKey);
  if(r.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED'){consecutiveDrift++;maxConsecutiveDrift=Math.max(maxConsecutiveDrift,consecutiveDrift);}
  else if(r.status==='LIVE_DEPLOYMENT_IDENTITY_STABLE')consecutiveDrift=0;
  events.push({reportId:id,observedAt:e.observedAt??null,severity:r.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED'?'CRITICAL':'INFO',status:r.status??null,baseline:identityValid?identity:null,source:e.source??null,reportSha256:e.reportSha256??null,failedChecks:arr(r.findings).map(x=>({check:x.check??null,detail:x.detail??null}))});
 }
 if(entries.length===0)findings.push({reason:'no Phase82 reports supplied'});
 if(baselineKeys.size>1)findings.push({reason:'Phase82 reports disagree on the audited deployment baseline'});
 const hasDrift=events.some(e=>e.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED'),invalid=findings.length>0;
 const status=invalid?'INCIDENT_EVIDENCE_INCOMPLETE':hasDrift?'DRIFT_INCIDENT_RECORDED':'NO_DRIFT_INCIDENT_OBSERVED';
 return{schemaVersion:2,status,generatedAt:new Date().toISOString(),sourceBundleSha256:bundleSha,reportCount:entries.length,events,findings,summary:{driftReports:events.filter(e=>e.severity==='CRITICAL').length,maxConsecutiveDrift,distinctBaselineIdentities:baselineKeys.size,invalidEntries:findings.length},escalation:{level:invalid?'EVIDENCE_GAP':hasDrift?'HUMAN_INVESTIGATION_REQUIRED':'ROUTINE_MONITORING',requiresHumanReview:invalid||hasDrift,automatedNotificationSent:false,rollbackAuthorized:false},authority:{readOnly:true,notificationsSent:false,incidentTicketCreated:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=new Date().toISOString(),baseline={commitSha:'abc123',runtimeSha256:'a'.repeat(64),buildId:'build-1'};
 const base={schemaVersion:1,status:'LIVE_DEPLOYMENT_IDENTITY_STABLE',baseline,sourceHashes:{phase81AuditSha256:'b'.repeat(64),probeBundleSha256:'c'.repeat(64)},authority:{readOnly:true},findings:[]};
 const drift={...base,status:'LIVE_DEPLOYMENT_DRIFT_DETECTED',findings:[{check:'identity',detail:'mismatch'}]};
 const entry=(id,report)=>({reportId:id,observedAt:now,source:'synthetic',reportSha256:sha(Buffer.from(JSON.stringify(report,null,2)+'\\n')),report});
 const good=evaluate({reports:[entry('r1',base)]},'d'.repeat(64));
 const incident=evaluate({reports:[entry('r1',drift)]},'d'.repeat(64));
 const tampered=entry('r1',base);tampered.reportSha256='e'.repeat(64);
 const badHash=evaluate({reports:[tampered]},'d'.repeat(64));
 const duplicate=evaluate({reports:[entry('r1',base),entry('r1',base)]},'d'.repeat(64));
 const other={...base,baseline:{...baseline,buildId:'other'}};
 const split=evaluate({reports:[entry('r1',base),{...entry('r2',other),observedAt:new Date(Date.now()+1000).toISOString()}]},'d'.repeat(64));
 const pass=good.status==='NO_DRIFT_INCIDENT_OBSERVED'&&incident.status==='DRIFT_INCIDENT_RECORDED'&&badHash.status==='INCIDENT_EVIDENCE_INCOMPLETE'&&duplicate.status==='INCIDENT_EVIDENCE_INCOMPLETE'&&split.status==='INCIDENT_EVIDENCE_INCOMPLETE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',stable:good.status,drift:incident.status,hashTamper:badHash.status,duplicate:duplicate.status,baselineMismatch:split.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.reports||!args.out){console.error('Usage: node scripts/phase83-drift-incident-evidence-ledger.mjs --reports artifacts/phase83/phase82-report-bundle.json --out artifacts/phase83/incident-ledger.json');process.exitCode=2;return;}
 const input=file(String(args.reports)),out=file(String(args.out)),bundle=await read(input),report=evaluate(bundle,sha(await fs.readFile(input)));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='INCIDENT_EVIDENCE_INCOMPLETE'?2:0;
}
main().catch(e=>{console.error(JSON.stringify({status:'INCIDENT_EVIDENCE_INCOMPLETE',error:String(e?.stack||e)},null,2));process.exitCode=2;});

#!/usr/bin/env node
/** Phase83: build an evidence-backed drift incident ledger from Phase82 reports. Read-only; no alerts or rollback. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v)),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate(bundle,bundleSha){
 const entries=arr(obj(bundle).reports),findings=[],seen=new Set(),events=[];
 let previous=-Infinity,consecutiveDrift=0,maxConsecutiveDrift=0;
 for(let i=0;i<entries.length;i++){
  const e=obj(entries[i]),r=obj(e.report),id=text(e.reportId)?e.reportId:String(i+1),ts=Date.parse(e.observedAt);
  const valid= text(e.source)&&hash(e.reportSha256)&&Number.isFinite(ts)&&ts>=previous&&!seen.has(id)&&['LIVE_DEPLOYMENT_IDENTITY_STABLE','LIVE_DEPLOYMENT_DRIFT_DETECTED'].includes(r.status)&&obj(r.authority).readOnly===true;
  if(!valid)findings.push({index:i,reportId:id,reason:'invalid, duplicate, unordered or unproven Phase82 report'});
  if(Number.isFinite(ts))previous=ts;
  seen.add(id);
  if(r.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED'){consecutiveDrift++;maxConsecutiveDrift=Math.max(maxConsecutiveDrift,consecutiveDrift);}
  else if(r.status==='LIVE_DEPLOYMENT_IDENTITY_STABLE')consecutiveDrift=0;
  const severity=r.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED'?'CRITICAL':'INFO';
  events.push({reportId:id,observedAt:e.observedAt??null,severity,status:r.status??null,source:e.source??null,reportSha256:e.reportSha256??null,failedChecks:arr(r.findings).map(x=>({check:x.check??null,detail:x.detail??null}))});
 }
 if(entries.length===0)findings.push({reason:'no Phase82 reports supplied'});
 const hasDrift=events.some(e=>e.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED');
 const invalid=findings.length>0;
 const status=invalid?'INCIDENT_EVIDENCE_INCOMPLETE':hasDrift?'DRIFT_INCIDENT_RECORDED':'NO_DRIFT_INCIDENT_OBSERVED';
 return{schemaVersion:1,status,generatedAt:new Date().toISOString(),sourceBundleSha256:bundleSha,reportCount:entries.length,events,findings,summary:{driftReports:events.filter(e=>e.severity==='CRITICAL').length,maxConsecutiveDrift,invalidEntries:findings.length},escalation:{level:invalid?'EVIDENCE_GAP':hasDrift?'HUMAN_INVESTIGATION_REQUIRED':'ROUTINE_MONITORING',requiresHumanReview:invalid||hasDrift,automatedNotificationSent:false,rollbackAuthorized:false},authority:{readOnly:true,notificationsSent:false,incidentTicketCreated:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const base={source:'synthetic',observedAt:new Date().toISOString(),reportSha256:'a'.repeat(64)};
 const stable={status:'LIVE_DEPLOYMENT_IDENTITY_STABLE',authority:{readOnly:true},findings:[]};
 const drift={status:'LIVE_DEPLOYMENT_DRIFT_DETECTED',authority:{readOnly:true},findings:[{check:'probe_identity_matches',detail:'build mismatch'}]};
 const good=evaluate({reports:[{...base,reportId:'r1',report:stable}]},'b'.repeat(64));
 const incident=evaluate({reports:[{...base,reportId:'r1',report:drift}]},'b'.repeat(64));
 const gap=evaluate({reports:[{...base,reportId:'r1',report:drift},{...base,reportId:'r1',report:stable}]},'b'.repeat(64));
 const pass=good.status==='NO_DRIFT_INCIDENT_OBSERVED'&&incident.status==='DRIFT_INCIDENT_RECORDED'&&gap.status==='INCIDENT_EVIDENCE_INCOMPLETE';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',stable:good.status,drift:incident.status,invalidEvidence:gap.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.reports||!args.out){console.error('Usage: node scripts/phase83-drift-incident-evidence-ledger.mjs --reports artifacts/phase83/phase82-report-bundle.json --out artifacts/phase83/incident-ledger.json');process.exitCode=2;return;}
 const input=file(String(args.reports)),out=file(String(args.out)),bundle=await read(input),report=evaluate(bundle,sha(await fs.readFile(input)));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='INCIDENT_EVIDENCE_INCOMPLETE'?2:0;
}
main().catch(e=>{console.error(JSON.stringify({status:'INCIDENT_EVIDENCE_INCOMPLETE',error:String(e?.stack||e)},null,2));process.exitCode=2;});

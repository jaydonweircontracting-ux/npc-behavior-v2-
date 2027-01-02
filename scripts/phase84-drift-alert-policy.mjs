#!/usr/bin/env node
/** Phase84: derive a deduplicated, human-review alert plan from Phase83 evidence. Does not send alerts. */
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
function evaluate({ledger,ledgerSha,history,now=Date.now(),cooldownMs=30*60*1000}){
 const l=obj(ledger),events=arr(l.events),h=arr(obj(history).deliveries),findings=[];
 const allowed=['NO_DRIFT_INCIDENT_OBSERVED','DRIFT_INCIDENT_RECORDED','INCIDENT_EVIDENCE_INCOMPLETE'];
 const valid=l.schemaVersion===2&&allowed.includes(l.status)&&obj(l.authority).readOnly===true&&hash(l.sourceBundleSha256)&&hash(ledgerSha)&&events.length===Number(l.reportCount);
 if(!valid)findings.push('Phase83 ledger status, schema, authority, provenance or event count is invalid');
 const baselineKeys=new Set(events.filter(e=>obj(e.baseline).commitSha).map(e=>[e.baseline.commitSha,e.baseline.runtimeSha256,e.baseline.buildId].join('|')));
 if(baselineKeys.size>1)findings.push('Ledger events contain conflicting deployment baselines');
 const drift=events.filter(e=>e.status==='LIVE_DEPLOYMENT_DRIFT_DETECTED'),incomplete=l.status==='INCIDENT_EVIDENCE_INCOMPLETE';
 const severity=incomplete?'HIGH':drift.length?'CRITICAL':'INFO';
 const actionable=incomplete||drift.length>0;
 const fingerprint=sha(Buffer.from(JSON.stringify({status:incomplete?'EVIDENCE_GAP':'DEPLOYMENT_DRIFT',baseline:[...baselineKeys].sort(),reports:events.filter(e=>e.severity==='CRITICAL'||incomplete).map(e=>({id:e.reportId,checks:arr(e.failedChecks).map(c=>c.check).sort()})).sort((a,b)=>String(a.id).localeCompare(String(b.id)))})));
 const matching=h.filter(x=>x.fingerprint===fingerprint&&x.sent===true&&Number.isFinite(Date.parse(x.sentAt)));
 const latest=matching.map(x=>Date.parse(x.sentAt)).sort((a,b)=>b-a)[0];
 const age=Number.isFinite(latest)?now-latest:null;
 const suppressed=actionable&&age!==null&&age>=0&&age<cooldownMs;
 const status=findings.length?'ALERT_POLICY_INPUT_REJECTED':!actionable?'NO_ALERT_REQUIRED':suppressed?'ALERT_SUPPRESSED_DEDUPLICATED':'ALERT_PLAN_READY';
 const plan=actionable&&findings.length===0?{fingerprint,severity,title:incomplete?'Deployment monitoring evidence incomplete':'Live deployment drift detected',requiresHumanReview:true,delivery:suppressed?'SUPPRESSED_COOLDOWN':'PREPARED_NOT_SENT',dedupe:{cooldownMs,lastSentAt:latest?new Date(latest).toISOString():null,ageMs:age},triggeringReportIds:(incomplete?events:drift).map(e=>e.reportId),failedChecks:[...new Set((incomplete?arr(l.findings):drift.flatMap(e=>arr(e.failedChecks))).map(x=>typeof x==='string'?x:x.check??'unspecified'))].sort(),recommendedAction:'Notify the designated human on-call/owner, verify current serving identity and health independently, and use the separately authorized incident response procedure.'}:null;
 return{schemaVersion:1,status,generatedAt:new Date(now).toISOString(),source:{phase83LedgerSha256:ledgerSha},policy:{criticalDrift:'prepare immediate human alert',evidenceGap:'prepare high-priority human alert',stable:'no alert',dedupeCooldownMs:cooldownMs},alertPlan:plan,findings,summary:{reports:events.length,driftReports:drift.length,actionable,alertPrepared:Boolean(plan)&&!suppressed,deduplicated:suppressed},authority:{policyEvaluationOnly:true,notificationSent:false,incidentTicketCreated:false,rollbackAuthorized:false,deploymentPerformed:false,rollbackPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const baseEvent={reportId:'r1',severity:'CRITICAL',status:'LIVE_DEPLOYMENT_DRIFT_DETECTED',baseline:{commitSha:'abc',runtimeSha256:'a'.repeat(64),buildId:'build'},failedChecks:[{check:'identity'}]};
 const ledger={schemaVersion:2,status:'DRIFT_INCIDENT_RECORDED',sourceBundleSha256:'b'.repeat(64),reportCount:1,events:[baseEvent],authority:{readOnly:true},findings:[]};
 const input={ledger,ledgerSha:'c'.repeat(64),history:{deliveries:[]},now:Date.now()};
 const fresh=evaluate(input),cooldown=evaluate({...input,history:{deliveries:[{fingerprint:fresh.alertPlan.fingerprint,sent:true,sentAt:new Date(input.now-60000).toISOString()}]}}),stable=evaluate({...input,ledger:{...ledger,status:'NO_DRIFT_INCIDENT_OBSERVED',events:[{...baseEvent,severity:'INFO',status:'LIVE_DEPLOYMENT_IDENTITY_STABLE'}]}}),bad=evaluate({...input,ledger:{...ledger,authority:{readOnly:false}}});
 const pass=fresh.status==='ALERT_PLAN_READY'&&cooldown.status==='ALERT_SUPPRESSED_DEDUPLICATED'&&stable.status==='NO_ALERT_REQUIRED'&&bad.status==='ALERT_POLICY_INPUT_REJECTED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',drift:fresh.status,deduplicated:cooldown.status,stable:stable.status,invalidLedger:bad.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.ledger||!args.out){console.error('Usage: node scripts/phase84-drift-alert-policy.mjs --ledger artifacts/phase83/incident-ledger.json --out artifacts/phase84/alert-plan.json [--delivery-history artifacts/phase84/delivery-history.json]');process.exitCode=2;return;}
 const input=file(String(args.ledger)),out=file(String(args.out)),ledger=await read(input),history=args['delivery-history']?await read(file(String(args['delivery-history']))):{deliveries:[]};
 const cooldown=args['cooldown-minutes']===undefined?30:Number(args['cooldown-minutes']);
 if(!Number.isFinite(cooldown)||cooldown<0)throw new Error('--cooldown-minutes must be zero or greater');
 const report=evaluate({ledger,ledgerSha:sha(await fs.readFile(input)),history,cooldownMs:cooldown*60000});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='ALERT_POLICY_INPUT_REJECTED'?2:0;
}
main().catch(e=>{console.error(JSON.stringify({status:'ALERT_POLICY_INPUT_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

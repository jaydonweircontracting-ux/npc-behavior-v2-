#!/usr/bin/env node
/** Phase232 — Governance Assurance Policy Exception Monitoring and Compensating-Control Effectiveness Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({exceptions,controls,monitoring,policy,now=new Date().toISOString()}){
 const errors=[],issues=[];for(const [n,x] of Object.entries({exceptions,controls,monitoring,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))errors.push('NOW_INVALID');const t=Date.parse(now),exMap=new Map(),controlMap=new Map(),monitorMap=new Map();
 for(const e of arr(exceptions?.items)){if(!e.exceptionId||exMap.has(e.exceptionId))issues.push('EXCEPTION_ID_MISSING_OR_DUPLICATE');else exMap.set(e.exceptionId,e);}
 for(const c of arr(controls?.items)){if(!c.controlId||controlMap.has(c.controlId))issues.push('COMPENSATING_CONTROL_ID_MISSING_OR_DUPLICATE');else controlMap.set(c.controlId,c);}
 for(const m of arr(monitoring?.items)){const list=monitorMap.get(m.exceptionId)||[];list.push(m);monitorMap.set(m.exceptionId,list);}
 for(const e of exMap.values()){
  const local=[],id=e.exceptionId;
  if(!['ACTIVE','REVOKED','EXPIRED','CLOSED'].includes(e.status))local.push('EXCEPTION_STATUS_INVALID');
  if(!e.policyRef||!sha(e.policyDigest)||!e.approvalRef||!sha(e.approvalDigest))local.push('EXCEPTION_POLICY_OR_APPROVAL_EVIDENCE_MISSING');
  if(!date(e.expiresAt))local.push('EXCEPTION_EXPIRY_INVALID');
  if(e.status==='ACTIVE'&&Date.parse(e.expiresAt)<=t)local.push('ACTIVE_EXCEPTION_EXPIRED');
  const assigned=arr(e.compensatingControlIds);if(!assigned.length)local.push('COMPENSATING_CONTROL_NOT_ASSIGNED');
  for(const cid of assigned){const c=controlMap.get(cid);if(!c){local.push('COMPENSATING_CONTROL_UNKNOWN:'+cid);continue;}
   if(c.exceptionId!==id)local.push('CONTROL_EXCEPTION_LINK_MISMATCH:'+cid);
   if(c.status!=='ACTIVE')local.push('COMPENSATING_CONTROL_NOT_ACTIVE:'+cid);
   if(!c.ownerId||!c.controlObjective||!c.testMethod)local.push('COMPENSATING_CONTROL_DEFINITION_INCOMPLETE:'+cid);
   if(!c.baselineRef||!sha(c.baselineDigest))local.push('COMPENSATING_CONTROL_BASELINE_MISSING:'+cid);
   if(!Number.isInteger(c.maxMonitoringGapDays)||c.maxMonitoringGapDays<1)local.push('MONITORING_FREQUENCY_POLICY_MISSING:'+cid);
   const logs=(monitorMap.get(id)||[]).filter(m=>m.controlId===cid);
   if(!logs.length)local.push('COMPENSATING_CONTROL_MONITORING_MISSING:'+cid);
   for(const m of logs){
    if(!m.monitoringId||!m.monitorId||!date(m.performedAt)||Date.parse(m.performedAt)>t)local.push('MONITORING_RECORD_INVALID:'+cid);
    if(m.result!=='PASS'&&m.result!=='FAIL'&&m.result!=='NOT_TESTED')local.push('MONITORING_RESULT_INVALID:'+cid);
    if(!m.evidenceRef||!sha(m.evidenceDigest)||m.baselineDigest!==c.baselineDigest)local.push('MONITORING_EVIDENCE_OR_BASELINE_MISMATCH:'+cid);
    if(m.monitorId===c.ownerId)local.push('MONITOR_NOT_INDEPENDENT_OF_CONTROL_OWNER:'+cid);
    if(date(m.performedAt)&&t-Date.parse(m.performedAt)>c.maxMonitoringGapDays*86400000)local.push('MONITORING_OVERDUE:'+cid);
    if(m.result!=='PASS')local.push('COMPENSATING_CONTROL_EFFECTIVENESS_NOT_PASSED:'+cid);
    if(m.remediationRequired===true&&(!m.remediationRef||!sha(m.remediationDigest)))local.push('MONITORING_REMEDIATION_EVIDENCE_MISSING:'+cid);
   }
  }
  if(e.status==='ACTIVE'&&e.riskAcceptanceRef&&(!e.riskAcceptanceDigest||!sha(e.riskAcceptanceDigest)))local.push('RISK_ACCEPTANCE_DIGEST_INVALID');
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const id of controlMap.keys())if(![...exMap.values()].some(e=>arr(e.compensatingControlIds).includes(id)))issues.push('ORPHAN_COMPENSATING_CONTROL:'+id);
 for(const id of monitorMap.keys())if(!exMap.has(id))issues.push('ORPHAN_MONITORING_RECORD:'+id);
 return {phase:232,decision:errors.length||issues.length?'GOVERNANCE_EXCEPTION_MONITORING_BLOCKED':'GOVERNANCE_EXCEPTION_MONITORING_VERIFIED',readOnly:true,mutationPerformed:false,exceptionCount:exMap.size,compensatingControlCount:controlMap.size,monitoringCount:arr(monitoring?.items).length,registerErrors:errors,issues};
}
function selfTest(){
 const base={exceptions:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'X1',status:'ACTIVE',policyRef:'policy/1',policyDigest:'a'.repeat(40),approvalRef:'approval/1',approvalDigest:'b'.repeat(40),expiresAt:'2027-02-01T00:00:00Z',compensatingControlIds:['C1']}]},controls:{schemaVersion:1,missingCount:0,mutated:false,items:[{controlId:'C1',exceptionId:'X1',status:'ACTIVE',ownerId:'owner',controlObjective:'Reduce residual risk',testMethod:'Quarterly sample',baselineRef:'baseline/1',baselineDigest:'c'.repeat(40),maxMonitoringGapDays:30}]},monitoring:{schemaVersion:1,missingCount:0,mutated:false,items:[{monitoringId:'M1',exceptionId:'X1',controlId:'C1',monitorId:'independent',performedAt:'2027-01-02T00:00:00Z',result:'PASS',evidenceRef:'test/1',evidenceDigest:'d'.repeat(40),baselineDigest:'c'.repeat(40)}]},policy:{schemaVersion:1,missingCount:0,mutated:false},now:'2027-01-03T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_EXCEPTION_MONITORING_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['expired-active-waiver',x=>{x.exceptions.items[0].expiresAt='2027-01-02T00:00:00Z'},'ACTIVE_EXCEPTION_EXPIRED'],['failed-control-test',x=>{x.monitoring.items[0].result='FAIL'},'COMPENSATING_CONTROL_EFFECTIVENESS_NOT_PASSED'],['stale-monitoring',x=>{x.controls.items[0].maxMonitoringGapDays=1},'MONITORING_OVERDUE'],['baseline-drift',x=>{x.monitoring.items[0].baselineDigest='e'.repeat(40)},'MONITORING_EVIDENCE_OR_BASELINE_MISMATCH']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:232,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['exceptions','controls','monitoring','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase232-governance-exception-monitoring-effectiveness-audit.mjs --self-test | --check --exceptions FILE --controls FILE --monitoring FILE --policy FILE [--now ISO] [--out FILE]\n');

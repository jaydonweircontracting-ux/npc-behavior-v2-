#!/usr/bin/env node
/** Phase229 — Governance Assurance Exception Waiver and Expiry Control Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({exceptions,approvals,policy,now=new Date().toISOString()}){
 const errors=[],issues=[];for(const [n,x] of Object.entries({exceptions,approvals,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))errors.push('NOW_INVALID');const current=Date.parse(now),seen=new Set(),approvalMap=new Map();
 for(const a of arr(approvals?.items)){if(!a.exceptionId||approvalMap.has(a.exceptionId))issues.push('APPROVAL_ID_MISSING_OR_DUPLICATE');else approvalMap.set(a.exceptionId,a);}
 for(const e of arr(exceptions?.items)){
  const local=[],id=e.exceptionId;if(!id||seen.has(id))local.push('EXCEPTION_ID_MISSING_OR_DUPLICATE');seen.add(id);
  if(!e.controlId||!e.requirementId||!e.reason||!e.riskStatement) local.push('EXCEPTION_SCOPE_OR_RISK_MISSING');
  if(!['LOW','MEDIUM','HIGH','CRITICAL'].includes(e.severity))local.push('EXCEPTION_SEVERITY_INVALID');
  if(!e.requestorId||!date(e.requestedAt)||!e.evidenceRef||!sha(e.evidenceDigest))local.push('EXCEPTION_REQUEST_EVIDENCE_INVALID');
  if(!date(e.expiresAt)||Date.parse(e.expiresAt)<=current)local.push('EXCEPTION_EXPIRED_OR_INVALID');
  const max=policy?.maxDaysBySeverity?.[e.severity];if(!Number.isInteger(max)||max<1)local.push('EXCEPTION_POLICY_MISSING');else if(date(e.requestedAt)&&date(e.expiresAt)&&(Date.parse(e.expiresAt)-Date.parse(e.requestedAt))/86400000>max)local.push('EXCEPTION_EXCEEDS_MAXIMUM_DURATION');
  const a=approvalMap.get(id);if(!a)local.push('INDEPENDENT_APPROVAL_MISSING');else{
   if(!a.approverId||a.approverId===e.requestorId||a.approverId===e.controlOwnerId)local.push('APPROVER_NOT_INDEPENDENT');
   if(!date(a.approvedAt)||Date.parse(a.approvedAt)<Date.parse(e.requestedAt)||Date.parse(a.approvedAt)>=Date.parse(e.expiresAt))local.push('APPROVAL_TIME_INVALID');
   if(a.decision!=='APPROVE'||!a.approvalRef||!sha(a.approvalDigest))local.push('APPROVAL_DECISION_OR_EVIDENCE_INVALID');
   if(a.scopeDigest!==e.evidenceDigest)local.push('APPROVAL_SCOPE_DIGEST_MISMATCH');
  }
  if(e.status==='ACTIVE'&&e.revokedAt)local.push('ACTIVE_EXCEPTION_HAS_REVOCATION');
  if(e.status==='REVOKED'&&(!date(e.revokedAt)||!e.revocationRef||!sha(e.revocationDigest)))local.push('REVOCATION_EVIDENCE_INVALID');
  if(!['REQUESTED','ACTIVE','REVOKED','EXPIRED'].includes(e.status))local.push('EXCEPTION_STATUS_INVALID');
  if(e.status==='ACTIVE'&&Date.parse(e.expiresAt)<=current)local.push('ACTIVE_EXCEPTION_PAST_EXPIRY');
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const id of approvalMap.keys())if(!seen.has(id))issues.push('ORPHAN_EXCEPTION_APPROVAL:'+id);
 return {phase:229,decision:errors.length||issues.length?'GOVERNANCE_EXCEPTION_WAIVER_CONTROL_BLOCKED':'GOVERNANCE_EXCEPTION_WAIVER_CONTROL_VERIFIED',readOnly:true,mutationPerformed:false,exceptionCount:seen.size,approvalCount:approvalMap.size,registerErrors:errors,issues};
}
function selfTest(){
 const base={exceptions:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'X1',controlId:'CTRL1',requirementId:'REQ1',reason:'Temporary compensating control',riskStatement:'Residual exposure documented',severity:'MEDIUM',requestorId:'owner',controlOwnerId:'control-owner',requestedAt:'2027-01-01T00:00:00Z',expiresAt:'2027-01-20T00:00:00Z',evidenceRef:'exception/e1',evidenceDigest:'a'.repeat(40),status:'ACTIVE'}]},approvals:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'X1',approverId:'independent',approvedAt:'2027-01-02T00:00:00Z',decision:'APPROVE',approvalRef:'approval/a1',approvalDigest:'b'.repeat(40),scopeDigest:'a'.repeat(40)}]},policy:{schemaVersion:1,missingCount:0,mutated:false,maxDaysBySeverity:{MEDIUM:30}},now:'2027-01-03T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_EXCEPTION_WAIVER_CONTROL_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['requestor-approves',x=>{x.approvals.items[0].approverId='owner'},'APPROVER_NOT_INDEPENDENT'],['expired',x=>{x.exceptions.items[0].expiresAt='2027-01-02T00:00:00Z'},'EXCEPTION_EXPIRED_OR_INVALID'],['scope-mismatch',x=>{x.approvals.items[0].scopeDigest='c'.repeat(40)},'APPROVAL_SCOPE_DIGEST_MISMATCH'],['overlong-waiver',x=>{x.exceptions.items[0].expiresAt='2027-03-01T00:00:00Z'},'EXCEPTION_EXCEEDS_MAXIMUM_DURATION']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:229,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['exceptions','approvals','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase229-governance-exception-waiver-expiry-audit.mjs --self-test | --check --exceptions FILE --approvals FILE --policy FILE [--now ISO] [--out FILE]\n');

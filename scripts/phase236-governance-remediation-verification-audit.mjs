#!/usr/bin/env node
/** Phase236 — Governance Finding Remediation Verification and Recurrence Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const digest=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({findings,remediations,tests,policy,now=new Date().toISOString()}){
 const registerErrors=[],issues=[],fMap=new Map(),rMap=new Map(),tMap=new Map();
 for(const [n,v] of Object.entries({findings,remediations,tests,policy}))if(!v||v.schemaVersion!==1||v.missingCount!==0||v.mutated!==false)registerErrors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))registerErrors.push('NOW_INVALID');const nowMs=Date.parse(now);
 for(const f of arr(findings?.items)){if(!f.findingId||fMap.has(f.findingId))issues.push('FINDING_ID_MISSING_OR_DUPLICATE');else fMap.set(f.findingId,f);}
 for(const r of arr(remediations?.items)){if(!r.remediationId||rMap.has(r.remediationId))issues.push('REMEDIATION_ID_MISSING_OR_DUPLICATE');else rMap.set(r.remediationId,r);}
 for(const t of arr(tests?.items)){if(!t.testId||tMap.has(t.testId))issues.push('TEST_ID_MISSING_OR_DUPLICATE');else tMap.set(t.testId,t);}
 const maxAge=Number.isInteger(policy?.maxVerificationAgeDays)&&policy.maxVerificationAgeDays>0?policy.maxVerificationAgeDays:30;
 for(const f of fMap.values()){
  const local=[],id=f.findingId;
  if(!f.controlId||!f.severity||!f.rootCause||!date(f.openedAt)||!['OPEN','REMEDIATED','CLOSED'].includes(f.status))local.push('FINDING_METADATA_INVALID');
  const related=arr(remediations?.items).filter(r=>r.findingId===id);
  if(f.status!=='OPEN'&&related.length!==1)local.push('REMEDIATED_FINDING_REQUIRES_ONE_REMEDIATION');
  const r=related[0];
  if(r){
   if(!r.actionRef||!digest(r.actionDigest)||!r.ownerId||!date(r.completedAt)||Date.parse(r.completedAt)>nowMs)local.push('REMEDIATION_EVIDENCE_INVALID');
   if(f.status==='OPEN')local.push('OPEN_FINDING_HAS_REMEDIATION_RECORD');
   const checks=arr(tests?.items).filter(t=>t.remediationId===r.remediationId);
   if(f.status!=='OPEN'&&checks.length!==1)local.push('REMEDIATION_REQUIRES_ONE_VERIFICATION_TEST');
   const test=checks[0];
   if(test){
    if(test.result!=='PASS'||!test.verifierId||test.verifierId===r.ownerId||!test.testRef||!digest(test.testDigest)||!date(test.testedAt)||Date.parse(test.testedAt)>nowMs)local.push('REMEDIATION_VERIFICATION_INVALID');
    if(date(test.testedAt)&&date(r.completedAt)&&Date.parse(test.testedAt)<Date.parse(r.completedAt))local.push('VERIFICATION_PRECEDES_REMEDIATION');
    if(date(test.testedAt)&&(nowMs-Date.parse(test.testedAt))/86400000>maxAge)local.push('REMEDIATION_VERIFICATION_STALE');
   }
   if(f.status==='CLOSED'&&(!f.closureRef||!digest(f.closureDigest)||!date(f.closedAt)||Date.parse(f.closedAt)>nowMs))local.push('FINDING_CLOSURE_EVIDENCE_INVALID');
   if(f.status==='REMEDIATED'&&f.closedAt)local.push('REMEDIATED_FINDING_HAS_CLOSED_TIMESTAMP');
  }
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const r of rMap.values())if(!fMap.has(r.findingId))issues.push('ORPHAN_REMEDIATION:'+r.remediationId);
 for(const t of tMap.values())if(!rMap.has(t.remediationId))issues.push('ORPHAN_VERIFICATION_TEST:'+t.testId);
 const recurrences=new Map();for(const f of fMap.values()){const key=f.controlId+'|'+f.rootCause;recurrences.set(key,(recurrences.get(key)||0)+1);}
 for(const [key,count] of recurrences)if(count>(policy?.maxSameRootCauseFindings??3))issues.push('ROOT_CAUSE_RECURRENCE_THRESHOLD_EXCEEDED:'+key+':'+count);
 return {phase:236,decision:registerErrors.length||issues.length?'GOVERNANCE_REMEDIATION_VERIFICATION_BLOCKED':'GOVERNANCE_REMEDIATION_VERIFICATION_VERIFIED_READ_ONLY',readOnly:true,mutationPerformed:false,findingCount:fMap.size,remediationCount:rMap.size,verificationTestCount:tMap.size,rootCauseRecurrence:Object.fromEntries(recurrences),registerErrors,issues};
}
function selfTest(){
 const base={findings:{schemaVersion:1,missingCount:0,mutated:false,items:[{findingId:'F1',controlId:'C1',severity:'HIGH',rootCause:'Expired review',openedAt:'2027-01-01T00:00:00Z',status:'CLOSED',closureRef:'close/F1',closureDigest:'a'.repeat(40),closedAt:'2027-01-03T00:00:00Z'}]},remediations:{schemaVersion:1,missingCount:0,mutated:false,items:[{remediationId:'R1',findingId:'F1',actionRef:'action/F1',actionDigest:'b'.repeat(40),ownerId:'P1',completedAt:'2027-01-02T00:00:00Z'}]},tests:{schemaVersion:1,missingCount:0,mutated:false,items:[{testId:'T1',remediationId:'R1',result:'PASS',verifierId:'P2',testRef:'test/F1',testDigest:'c'.repeat(40),testedAt:'2027-01-03T00:00:00Z'}]},policy:{schemaVersion:1,missingCount:0,mutated:false,maxVerificationAgeDays:30,maxSameRootCauseFindings:3},now:'2027-01-04T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_REMEDIATION_VERIFICATION_VERIFIED_READ_ONLY')throw Error('VALID_CASE_FAILED');
 const cases=[['owner-self-verifies',x=>{x.tests.items[0].verifierId='P1'},'REMEDIATION_VERIFICATION_INVALID'],['missing-test',x=>{x.tests.items=[]},'REMEDIATION_REQUIRES_ONE_VERIFICATION_TEST'],['stale-test',x=>{x.tests.items[0].testedAt='2026-11-01T00:00:00Z'},'REMEDIATION_VERIFICATION_STALE'],['orphan-remediation',x=>{x.remediations.items[0].findingId='F404'},'ORPHAN_REMEDIATION']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:236,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['findings','remediations','tests','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase236-governance-remediation-verification-audit.mjs --self-test | --check --findings FILE --remediations FILE --tests FILE --policy FILE [--now ISO] [--out FILE]\n');

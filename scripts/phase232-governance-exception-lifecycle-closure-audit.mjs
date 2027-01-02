#!/usr/bin/env node
/** Phase232 — Governance Control Exception Lifecycle and Closure Evidence Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const digest=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const validDate=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({exceptions,approvals,closures,policy,now=new Date().toISOString()}){
 const registerErrors=[],issues=[];
 for(const [name,r] of Object.entries({exceptions,approvals,closures,policy}))if(!r||r.schemaVersion!==1||r.missingCount!==0||r.mutated!==false)registerErrors.push(name+':REGISTER_INTEGRITY_INVALID');
 if(!validDate(now))registerErrors.push('NOW_INVALID');
 const nowMs=Date.parse(now), exMap=new Map(), apMap=new Map(), clMap=new Map(), ids=new Set();
 for(const e of arr(exceptions?.items)){if(!e.exceptionId||exMap.has(e.exceptionId))issues.push('EXCEPTION_ID_MISSING_OR_DUPLICATE');else exMap.set(e.exceptionId,e);}
 for(const a of arr(approvals?.items)){if(!a.approvalId||apMap.has(a.approvalId))issues.push('APPROVAL_ID_MISSING_OR_DUPLICATE');else apMap.set(a.approvalId,a);}
 for(const c of arr(closures?.items)){if(!c.closureId||clMap.has(c.closureId))issues.push('CLOSURE_ID_MISSING_OR_DUPLICATE');else clMap.set(c.closureId,c);}
 const maxDays=Number.isInteger(policy?.maxExceptionDays)&&policy.maxExceptionDays>0?policy.maxExceptionDays:90;
 for(const e of exMap.values()){
  const local=[],id=e.exceptionId;ids.add(id);
  if(!e.controlId||!e.ownerId||!e.controlOwnerId||!e.riskLevel||!e.rationale||!e.compensatingControl||!validDate(e.openedAt)||!validDate(e.dueAt)||!digest(e.evidenceDigest))local.push('EXCEPTION_RECORD_INVALID');
  if(validDate(e.openedAt)&&validDate(e.dueAt)){
   const age=(Date.parse(e.dueAt)-Date.parse(e.openedAt))/86400000;
   if(age<0||age>maxDays)local.push('EXCEPTION_DUE_WINDOW_INVALID');
   if(e.status!=='CLOSED'&&Date.parse(e.dueAt)<nowMs)local.push('EXCEPTION_OVERDUE');
  }
  const related=arr(approvals?.items).filter(a=>a.exceptionId===id);
  if(related.length!==1)local.push('EXACTLY_ONE_APPROVAL_REQUIRED');
  const a=related[0];
  if(a){
   if(a.status!=='APPROVED'||!a.approverId||a.approverId===e.ownerId||a.approverId===e.controlOwnerId||!validDate(a.approvedAt)||!digest(a.decisionDigest)||a.evidenceDigest!==e.evidenceDigest)local.push('APPROVAL_INVALID_OR_NOT_INDEPENDENT');
   if(validDate(a.approvedAt)&&validDate(e.openedAt)&&Date.parse(a.approvedAt)<Date.parse(e.openedAt))local.push('APPROVAL_PRECEDES_EXCEPTION');
   if(validDate(a.approvedAt)&&Date.parse(a.approvedAt)>nowMs)local.push('APPROVAL_FROM_FUTURE');
  }
  const relatedClosures=arr(closures?.items).filter(c=>c.exceptionId===id);
  if(e.status==='CLOSED'){
   if(relatedClosures.length!==1)local.push('CLOSED_EXCEPTION_REQUIRES_ONE_CLOSURE');
   const c=relatedClosures[0];
   if(c&&(!c.closureEvidenceRef||!digest(c.closureEvidenceDigest)||!validDate(c.closedAt)||!c.verifiedBy||c.verifiedBy===e.ownerId||c.verifiedBy===a?.approverId||c.controlRestored!==true||c.residualRiskAccepted!==false||c.evidenceDigest!==e.evidenceDigest))local.push('CLOSURE_EVIDENCE_INVALID_OR_NOT_INDEPENDENT');
   if(c&&validDate(c.closedAt)&&validDate(now)&&Date.parse(c.closedAt)>nowMs)local.push('CLOSURE_FROM_FUTURE');
  }else if(e.status==='OPEN'||e.status==='IN_PROGRESS'){
   if(relatedClosures.length)local.push('ACTIVE_EXCEPTION_HAS_CLOSURE_RECORD');
  }else local.push('EXCEPTION_STATUS_INVALID');
  issues.push(...local.map(x=>id+':'+x));
 }
 for(const a of apMap.values())if(!exMap.has(a.exceptionId))issues.push('ORPHAN_APPROVAL:'+a.approvalId);
 for(const c of clMap.values())if(!exMap.has(c.exceptionId))issues.push('ORPHAN_CLOSURE:'+c.closureId);
 return {phase:232,decision:registerErrors.length||issues.length?'GOVERNANCE_EXCEPTION_LIFECYCLE_BLOCKED':'GOVERNANCE_EXCEPTION_LIFECYCLE_VERIFIED_READ_ONLY',readOnly:true,mutationPerformed:false,exceptionCount:exMap.size,approvalCount:apMap.size,closureCount:clMap.size,registerErrors,issues};
}
function selfTest(){
 const base={exceptions:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'EX-1',controlId:'CTRL-1',ownerId:'P1',controlOwnerId:'P2',riskLevel:'MEDIUM',rationale:'Temporary compensating process',compensatingControl:'Daily independent review',openedAt:'2027-01-01T00:00:00Z',dueAt:'2027-02-01T00:00:00Z',evidenceDigest:'a'.repeat(40),status:'CLOSED'}]},approvals:{schemaVersion:1,missingCount:0,mutated:false,items:[{approvalId:'AP-1',exceptionId:'EX-1',approverId:'P3',status:'APPROVED',approvedAt:'2027-01-01T01:00:00Z',decisionDigest:'b'.repeat(40),evidenceDigest:'a'.repeat(40)}]},closures:{schemaVersion:1,missingCount:0,mutated:false,items:[{closureId:'CL-1',exceptionId:'EX-1',closureEvidenceRef:'evidence/close-1',closureEvidenceDigest:'c'.repeat(40),closedAt:'2027-01-02T00:00:00Z',verifiedBy:'P4',controlRestored:true,residualRiskAccepted:false,evidenceDigest:'a'.repeat(40)}]},policy:{schemaVersion:1,missingCount:0,mutated:false,maxExceptionDays:90},now:'2027-01-03T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_EXCEPTION_LIFECYCLE_VERIFIED_READ_ONLY')throw Error('VALID_CASE_FAILED');
 const cases=[['missing-approval',x=>{x.approvals.items=[]},'EXACTLY_ONE_APPROVAL_REQUIRED'],['self-approval',x=>{x.approvals.items[0].approverId='P1'},'APPROVAL_INVALID_OR_NOT_INDEPENDENT'],['missing-closure-evidence',x=>{x.closures.items[0].closureEvidenceDigest='bad'},'CLOSURE_EVIDENCE_INVALID'],['orphan-closure',x=>{x.closures.items[0].exceptionId='EX-404'},'ORPHAN_CLOSURE'],['overdue-open-exception',x=>{x.exceptions.items[0].status='OPEN';x.exceptions.items[0].dueAt='2027-01-02T00:00:00Z';x.closures.items=[]},'EXCEPTION_OVERDUE'],['register-mutated',x=>{x.exceptions.mutated=true},'REGISTER_INTEGRITY_INVALID']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected))&&!out.registerErrors.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:232,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['exceptions','approvals','closures','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase232-governance-exception-lifecycle-closure-audit.mjs --self-test | --check --exceptions FILE --approvals FILE --closures FILE --policy FILE [--now ISO] [--out FILE]\n');

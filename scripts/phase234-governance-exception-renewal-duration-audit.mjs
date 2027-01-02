#!/usr/bin/env node
/** Phase234 — Exception renewal, recurrence and cumulative duration audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({exceptions,renewals,policy,now=new Date().toISOString()}){
 const errors=[],issues=[];
 for(const [n,x] of Object.entries({exceptions,renewals,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))errors.push('NOW_INVALID');const t=Date.parse(now),byId=new Map(),renewalById=new Map(),history=new Map(),counts=new Map();
 for(const e of arr(exceptions?.items)){if(!e.exceptionId||byId.has(e.exceptionId))issues.push('EXCEPTION_ID_MISSING_OR_DUPLICATE');else byId.set(e.exceptionId,e);}
 for(const r of arr(renewals?.items)){if(!r.renewalId||renewalById.has(r.renewalId))issues.push('RENEWAL_ID_MISSING_OR_DUPLICATE');else renewalById.set(r.renewalId,r);}
 const limits=['maxRenewals','maxCumulativeDays','maxSingleTermDays','maxRenewalGapDays'];for(const k of limits)if(!Number.isInteger(policy?.[k])||policy[k]<0)errors.push('POLICY_'+k.toUpperCase()+'_INVALID');
 for(const e of byId.values()){
  const q=[],id=e.exceptionId;
  if(!['ACTIVE','REVOKED','EXPIRED','CLOSED'].includes(e.status))q.push('EXCEPTION_STATUS_INVALID');
  if(!date(e.startedAt)||!date(e.expiresAt)||Date.parse(e.expiresAt)<=Date.parse(e.startedAt))q.push('EXCEPTION_TERM_INVALID');
  if(e.status==='ACTIVE'&&date(e.expiresAt)&&Date.parse(e.expiresAt)<=t)q.push('ACTIVE_EXCEPTION_EXPIRED');
  if(!e.policyRef||!sha(e.policyDigest)||!e.approvalRef||!sha(e.approvalDigest))q.push('EXCEPTION_GOVERNANCE_EVIDENCE_MISSING');
  if(!e.renewalChainId||!Number.isInteger(e.termDays)||e.termDays<1)q.push('RENEWAL_CHAIN_OR_TERM_MISSING');
  if(e.renewalChainId){const a=history.get(e.renewalChainId)||[];a.push(e);history.set(e.renewalChainId,a);}
  issues.push(...q.map(v=>id+':'+v));
 }
 for(const r of renewalById.values()){
  const q=[],a=byId.get(r.priorExceptionId),b=byId.get(r.newExceptionId);
  if(!a||!b)q.push('RENEWAL_EXCEPTION_LINK_UNKNOWN');
  if(a&&b&&a.renewalChainId!==b.renewalChainId)q.push('RENEWAL_CHAIN_MISMATCH');
  if(!r.approvedBy||!r.approvalRef||!sha(r.approvalDigest))q.push('RENEWAL_APPROVAL_EVIDENCE_MISSING');
  if(!date(r.approvedAt)||Date.parse(r.approvedAt)>t||!date(r.reviewedAt)||Date.parse(r.reviewedAt)>t)q.push('RENEWAL_APPROVAL_OR_REVIEW_TIMESTAMP_INVALID');
  if(!r.rationale||!r.currentRiskAssessmentRef||!sha(r.currentRiskAssessmentDigest))q.push('RENEWAL_RATIONALE_OR_RISK_REASSESSMENT_MISSING');
  if(r.independentReviewerId&&r.independentReviewerId===r.approvedBy)q.push('RENEWAL_REVIEWER_NOT_INDEPENDENT');
  if(a&&b){if(b.startedAt!==a.expiresAt)q.push('RENEWAL_TERM_GAP_OR_OVERLAP');if(!['EXPIRED','CLOSED','REVOKED'].includes(a.status))q.push('PRIOR_EXCEPTION_NOT_TERMINATED');counts.set(a.renewalChainId,(counts.get(a.renewalChainId)||0)+1);if(a.exceptionId===b.exceptionId)q.push('RENEWAL_SELF_LINK');}
  issues.push(...q.map(v=>r.renewalId+':'+v));
 }
 for(const [chain,items] of history){
  items.sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt));
  const days=items.reduce((n,e)=>n+(Number.isInteger(e.termDays)?e.termDays:0),0),renewalsN=Math.max(0,items.length-1);
  if(renewalsN>policy.maxRenewals)issues.push(chain+':MAX_RENEWALS_EXCEEDED');
  if(days>policy.maxCumulativeDays)issues.push(chain+':MAX_CUMULATIVE_DURATION_EXCEEDED');
  for(const e of items)if(e.termDays>policy.maxSingleTermDays)issues.push(e.exceptionId+':MAX_SINGLE_TERM_EXCEEDED');
  for(let i=1;i<items.length;i++){const gap=Date.parse(items[i].startedAt)-Date.parse(items[i-1].expiresAt);if(gap<0)issues.push(chain+':RENEWAL_OVERLAP');if(gap>policy.maxRenewalGapDays*86400000)issues.push(chain+':RENEWAL_GAP_EXCEEDED');}
  if((counts.get(chain)||0)!==renewalsN)issues.push(chain+':RENEWAL_REGISTER_COUNT_MISMATCH');
 }
 for(const r of renewalById.values())if(!byId.has(r.priorExceptionId)||!byId.has(r.newExceptionId))issues.push('ORPHAN_RENEWAL_RECORD:'+r.renewalId);
 return {phase:234,decision:errors.length||issues.length?'GOVERNANCE_EXCEPTION_RENEWAL_BLOCKED':'GOVERNANCE_EXCEPTION_RENEWAL_VERIFIED',readOnly:true,mutationPerformed:false,exceptionCount:byId.size,renewalCount:renewalById.size,renewalChains:history.size,registerErrors:errors,issues};
}
function selfTest(){
 const x={exceptions:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'E1',status:'EXPIRED',startedAt:'2027-01-01T00:00:00Z',expiresAt:'2027-01-03T00:00:00Z',termDays:2,renewalChainId:'C1',policyRef:'p',policyDigest:'a'.repeat(40),approvalRef:'a1',approvalDigest:'b'.repeat(40)},{exceptionId:'E2',status:'ACTIVE',startedAt:'2027-01-03T00:00:00Z',expiresAt:'2027-01-05T00:00:00Z',termDays:2,renewalChainId:'C1',policyRef:'p',policyDigest:'a'.repeat(40),approvalRef:'a2',approvalDigest:'c'.repeat(40)}]},renewals:{schemaVersion:1,missingCount:0,mutated:false,items:[{renewalId:'R1',priorExceptionId:'E1',newExceptionId:'E2',approvedBy:'approver',approvalRef:'r',approvalDigest:'d'.repeat(40),approvedAt:'2027-01-02T00:00:00Z',reviewedAt:'2027-01-02T00:00:00Z',rationale:'Reviewed residual risk',currentRiskAssessmentRef:'risk',currentRiskAssessmentDigest:'e'.repeat(40),independentReviewerId:'reviewer'}]},policy:{schemaVersion:1,missingCount:0,mutated:false,maxRenewals:3,maxCumulativeDays:10,maxSingleTermDays:5,maxRenewalGapDays:1},now:'2027-01-04T00:00:00Z'};
 if(evaluate(x).decision!=='GOVERNANCE_EXCEPTION_RENEWAL_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['renewal-cap',z=>{z.policy.maxRenewals=0},'MAX_RENEWALS_EXCEEDED'],['duration-cap',z=>{z.policy.maxCumulativeDays=3},'MAX_CUMULATIVE_DURATION_EXCEEDED'],['risk-review',z=>{z.renewals.items[0].currentRiskAssessmentDigest='bad'},'RENEWAL_RATIONALE_OR_RISK_REASSESSMENT_MISSING'],['overlap',z=>{z.exceptions.items[1].startedAt='2027-01-02T00:00:00Z'},'RENEWAL_TERM_GAP_OR_OVERLAP']];
 const negativeCases=[];for(const [name,fn,expected] of cases){const z=structuredClone(x);fn(z);if(!evaluate(z).issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negativeCases.push({name,blocked:true});}
 return {phase:234,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];},input={};for(const n of ['exceptions','renewals','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()}),dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase234-governance-exception-renewal-duration-audit.mjs --self-test | --check --exceptions FILE --renewals FILE --policy FILE [--now ISO] [--out FILE]\n');

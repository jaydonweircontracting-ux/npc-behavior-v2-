#!/usr/bin/env node
/** Phase235 — Governance Assurance Exception Revocation, Closure and Residual-Access Verification. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({exceptions,actions,access,policy,now=new Date().toISOString()}){
 const errors=[],issues=[];for(const [n,x] of Object.entries({exceptions,actions,access,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))errors.push('NOW_INVALID');const t=Date.parse(now),byId=new Map(),actionIds=new Set(),accessByException=new Map();
 for(const e of arr(exceptions?.items)){if(!e.exceptionId||byId.has(e.exceptionId))issues.push('EXCEPTION_ID_MISSING_OR_DUPLICATE');else byId.set(e.exceptionId,e);}
 for(const a of arr(actions?.items)){
  const q=[];if(!a.actionId||actionIds.has(a.actionId))q.push('ACTION_ID_MISSING_OR_DUPLICATE');actionIds.add(a.actionId);
  const e=byId.get(a.exceptionId);if(!e)q.push('ACTION_EXCEPTION_LINK_UNKNOWN');
  if(!['REVOKE','CLOSE','EXPIRE'].includes(a.action))q.push('ACTION_TYPE_INVALID');
  if(!date(a.performedAt)||Date.parse(a.performedAt)>t)q.push('ACTION_TIMESTAMP_INVALID');
  if(!a.authorizedBy||!a.authorizationRef||!sha(a.authorizationDigest))q.push('ACTION_AUTHORIZATION_EVIDENCE_MISSING');
  if(!a.reason||!a.completionEvidenceRef||!sha(a.completionEvidenceDigest))q.push('ACTION_REASON_OR_COMPLETION_EVIDENCE_MISSING');
  if(a.independentVerifierId&&a.independentVerifierId===a.authorizedBy)q.push('ACTION_VERIFIER_NOT_INDEPENDENT');
  if(e&&a.action==='REVOKE'&&e.status!=='REVOKED')q.push('REVOCATION_STATUS_NOT_REFLECTED');
  if(e&&a.action==='CLOSE'&&e.status!=='CLOSED')q.push('CLOSURE_STATUS_NOT_REFLECTED');
  if(e&&a.action==='EXPIRE'&&e.status!=='EXPIRED')q.push('EXPIRY_STATUS_NOT_REFLECTED');
  issues.push(...q.map(v=>a.actionId+':'+v));
 }
 for(const x of arr(access?.items)){const q=[];if(!byId.has(x.exceptionId))q.push('ACCESS_EXCEPTION_LINK_UNKNOWN');if(!x.resourceId||!x.principalId)q.push('ACCESS_RESOURCE_OR_PRINCIPAL_MISSING');if(!['ACTIVE','REVOKED'].includes(x.status))q.push('ACCESS_STATUS_INVALID');if(!date(x.checkedAt)||Date.parse(x.checkedAt)>t)q.push('ACCESS_CHECK_TIMESTAMP_INVALID');if(x.status==='ACTIVE')q.push('RESIDUAL_ACCESS_STILL_ACTIVE');if(x.status==='REVOKED'&&(!x.revocationEvidenceRef||!sha(x.revocationEvidenceDigest)))q.push('ACCESS_REVOCATION_EVIDENCE_MISSING');const list=accessByException.get(x.exceptionId)||[];list.push(x);accessByException.set(x.exceptionId,list);issues.push(...q.map(v=>x.exceptionId+':'+v));}
 for(const e of byId.values())if(['REVOKED','CLOSED','EXPIRED'].includes(e.status)){
  if(!date(e.endedAt)||Date.parse(e.endedAt)>t)issues.push(e.exceptionId+':TERMINAL_EXCEPTION_END_TIMESTAMP_INVALID');
  if(!e.terminalEvidenceRef||!sha(e.terminalEvidenceDigest))issues.push(e.exceptionId+':TERMINAL_EXCEPTION_EVIDENCE_MISSING');
  const list=accessByException.get(e.exceptionId)||[];if(!list.length)issues.push(e.exceptionId+':ACCESS_REVOCATION_ATTESTATION_MISSING');
  if(list.some(x=>x.status!=='REVOKED'))issues.push(e.exceptionId+':ACCESS_NOT_FULLY_REVOKED');
  if(policy?.requireActionForTerminal===true&&!arr(actions?.items).some(a=>a.exceptionId===e.exceptionId))issues.push(e.exceptionId+':TERMINAL_ACTION_RECORD_MISSING');
 }
 for(const a of arr(actions?.items))if(!byId.has(a.exceptionId))issues.push('ORPHAN_TERMINAL_ACTION:'+a.actionId);
 return {phase:235,decision:errors.length||issues.length?'GOVERNANCE_EXCEPTION_TERMINATION_BLOCKED':'GOVERNANCE_EXCEPTION_TERMINATION_VERIFIED',readOnly:true,mutationPerformed:false,exceptionCount:byId.size,actionCount:actionIds.size,accessAttestationCount:arr(access?.items).length,registerErrors:errors,issues};
}
function selfTest(){
 const base={exceptions:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'X1',status:'REVOKED',endedAt:'2027-01-02T00:00:00Z',terminalEvidenceRef:'close/1',terminalEvidenceDigest:'a'.repeat(40)}]},actions:{schemaVersion:1,missingCount:0,mutated:false,items:[{actionId:'A1',exceptionId:'X1',action:'REVOKE',performedAt:'2027-01-02T00:00:00Z',authorizedBy:'approver',authorizationRef:'auth/1',authorizationDigest:'b'.repeat(40),reason:'Risk decision withdrawn',completionEvidenceRef:'complete/1',completionEvidenceDigest:'c'.repeat(40),independentVerifierId:'verifier'}]},access:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'X1',resourceId:'resource',principalId:'principal',status:'REVOKED',checkedAt:'2027-01-03T00:00:00Z',revocationEvidenceRef:'access/1',revocationEvidenceDigest:'d'.repeat(40)}]},policy:{schemaVersion:1,missingCount:0,mutated:false,requireActionForTerminal:true},now:'2027-01-04T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_EXCEPTION_TERMINATION_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['active-access',x=>{x.access.items[0].status='ACTIVE'},'RESIDUAL_ACCESS_STILL_ACTIVE'],['missing-terminal-proof',x=>{x.exceptions.items[0].terminalEvidenceDigest='bad'},'TERMINAL_EXCEPTION_EVIDENCE_MISSING'],['unknown-exception',x=>{x.actions.items[0].exceptionId='UNKNOWN'},'ACTION_EXCEPTION_LINK_UNKNOWN'],['missing-access-attestation',x=>{x.access.items=[]},'ACCESS_REVOCATION_ATTESTATION_MISSING']];
 const negativeCases=[];for(const [name,fn,expected] of cases){const x=structuredClone(base);fn(x);if(!evaluate(x).issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negativeCases.push({name,blocked:true});}
 return {phase:235,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];},input={};for(const n of ['exceptions','actions','access','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()}),dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase235-governance-exception-termination-access-audit.mjs --self-test | --check --exceptions FILE --actions FILE --access FILE --policy FILE [--now ISO] [--out FILE]\n');

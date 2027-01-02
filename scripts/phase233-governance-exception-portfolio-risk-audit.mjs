#!/usr/bin/env node
/** Phase233 — Governance Assurance Exception Portfolio Risk Aggregation and Concentration Audit. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arr=x=>Array.isArray(x)?x:[];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40,64}$/i.test(x);
const date=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x));
const read=p=>{const f=path.resolve(ROOT,p);if(!f.startsWith(ROOT+path.sep))throw Error('PATH_OUTSIDE_REPOSITORY');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function evaluate({exceptions,risks,owners,policy,now=new Date().toISOString()}){
 const errors=[],issues=[];for(const [n,x] of Object.entries({exceptions,risks,owners,policy}))if(!x||x.schemaVersion!==1||x.missingCount!==0||x.mutated!==false)errors.push(n+':REGISTER_INTEGRITY_INVALID');
 if(!date(now))errors.push('NOW_INVALID');const t=Date.parse(now),riskMap=new Map(),ownerMap=new Map(),exceptionIds=new Set();
 for(const r of arr(risks?.items)){if(!r.riskId||riskMap.has(r.riskId))issues.push('RISK_ID_MISSING_OR_DUPLICATE');else riskMap.set(r.riskId,r);}
 for(const o of arr(owners?.items)){if(!o.ownerId||ownerMap.has(o.ownerId))issues.push('OWNER_ID_MISSING_OR_DUPLICATE');else ownerMap.set(o.ownerId,o);}
 const totals=new Map(),ownerTotals=new Map(),riskTotals=new Map();
 for(const e of arr(exceptions?.items)){
  const local=[],id=e.exceptionId;if(!id||exceptionIds.has(id))local.push('EXCEPTION_ID_MISSING_OR_DUPLICATE');exceptionIds.add(id);
  if(e.status!=='ACTIVE')continue;
  if(!date(e.expiresAt)||Date.parse(e.expiresAt)<=t)local.push('ACTIVE_EXCEPTION_EXPIRED_OR_INVALID');
  if(!e.riskId||!riskMap.has(e.riskId))local.push('RISK_REGISTER_LINK_MISSING');
  if(!e.ownerId||!ownerMap.has(e.ownerId))local.push('ACCOUNTABLE_OWNER_MISSING');
  if(!Number.isFinite(e.residualExposure)||e.residualExposure<0)local.push('RESIDUAL_EXPOSURE_INVALID');
  if(!date(e.startedAt)||Date.parse(e.startedAt)>t)local.push('EXCEPTION_START_INVALID');
  if(!e.approvalRef||!sha(e.approvalDigest))local.push('ACTIVE_EXCEPTION_APPROVAL_EVIDENCE_MISSING');
  if(e.riskId){riskTotals.set(e.riskId,(riskTotals.get(e.riskId)||0)+(Number.isFinite(e.residualExposure)?e.residualExposure:0));}
  if(e.ownerId){ownerTotals.set(e.ownerId,(ownerTotals.get(e.ownerId)||0)+(Number.isFinite(e.residualExposure)?e.residualExposure:0));}
  totals.set(e.exceptionId,e.residualExposure);
  issues.push(...local.map(x=>id+':'+x));
 }
 const maxPortfolio=policy?.maxPortfolioExposure,maxOwner=policy?.maxOwnerExposure,maxRisk=policy?.maxRiskExposure;
 if(!Number.isFinite(maxPortfolio)||maxPortfolio<0)errors.push('POLICY_MAX_PORTFOLIO_EXPOSURE_INVALID');
 else{const total=[...totals.values()].reduce((a,b)=>a+b,0);if(total>maxPortfolio)issues.push('PORTFOLIO_EXPOSURE_LIMIT_EXCEEDED:'+total);}
 if(!Number.isFinite(maxOwner)||maxOwner<0)errors.push('POLICY_MAX_OWNER_EXPOSURE_INVALID');
 else for(const [id,total] of ownerTotals)if(total>maxOwner)issues.push('OWNER_EXPOSURE_CONCENTRATION_EXCEEDED:'+id+':'+total);
 if(!Number.isFinite(maxRisk)||maxRisk<0)errors.push('POLICY_MAX_RISK_EXPOSURE_INVALID');
 else for(const [id,total] of riskTotals)if(total>maxRisk)issues.push('RISK_EXPOSURE_CONCENTRATION_EXCEEDED:'+id+':'+total);
 for(const e of arr(exceptions?.items))if(e.status==='ACTIVE'&&e.riskId&&riskMap.has(e.riskId)){const r=riskMap.get(e.riskId);if(!r.riskStatement||!r.riskTier||!r.riskOwnerId)issues.push(e.exceptionId+':RISK_RECORD_INCOMPLETE');}
 return {phase:233,decision:errors.length||issues.length?'GOVERNANCE_EXCEPTION_PORTFOLIO_RISK_BLOCKED':'GOVERNANCE_EXCEPTION_PORTFOLIO_RISK_VERIFIED',readOnly:true,mutationPerformed:false,activeExceptionCount:totals.size,portfolioExposure:[...totals.values()].reduce((a,b)=>a+b,0),riskConcentration:Object.fromEntries(riskTotals),ownerConcentration:Object.fromEntries(ownerTotals),registerErrors:errors,issues};
}
function selfTest(){
 const base={exceptions:{schemaVersion:1,missingCount:0,mutated:false,items:[{exceptionId:'X1',status:'ACTIVE',expiresAt:'2027-02-01T00:00:00Z',riskId:'R1',ownerId:'O1',residualExposure:40,startedAt:'2027-01-01T00:00:00Z',approvalRef:'approval/1',approvalDigest:'a'.repeat(40)},{exceptionId:'X2',status:'ACTIVE',expiresAt:'2027-02-01T00:00:00Z',riskId:'R2',ownerId:'O2',residualExposure:30,startedAt:'2027-01-01T00:00:00Z',approvalRef:'approval/2',approvalDigest:'b'.repeat(40)}]},risks:{schemaVersion:1,missingCount:0,mutated:false,items:[{riskId:'R1',riskStatement:'Access risk',riskTier:'HIGH',riskOwnerId:'O1'},{riskId:'R2',riskStatement:'Integrity risk',riskTier:'MEDIUM',riskOwnerId:'O2'}]},owners:{schemaVersion:1,missingCount:0,mutated:false,items:[{ownerId:'O1'},{ownerId:'O2'}]},policy:{schemaVersion:1,missingCount:0,mutated:false,maxPortfolioExposure:100,maxOwnerExposure:60,maxRiskExposure:60},now:'2027-01-03T00:00:00Z'};
 if(evaluate(base).decision!=='GOVERNANCE_EXCEPTION_PORTFOLIO_RISK_VERIFIED')throw Error('VALID_CASE_FAILED');
 const cases=[['portfolio-cap',x=>{x.policy.maxPortfolioExposure=50},'PORTFOLIO_EXPOSURE_LIMIT_EXCEEDED'],['owner-concentration',x=>{x.exceptions.items[1].ownerId='O1'},'OWNER_EXPOSURE_CONCENTRATION_EXCEEDED'],['missing-risk',x=>{x.exceptions.items[0].riskId='UNKNOWN'},'RISK_REGISTER_LINK_MISSING'],['expired-active',x=>{x.exceptions.items[0].expiresAt='2027-01-02T00:00:00Z'},'ACTIVE_EXCEPTION_EXPIRED_OR_INVALID']];
 const negatives=[];for(const [name,mutate,expected] of cases){const x=structuredClone(base);mutate(x);const out=evaluate(x);if(!out.issues.some(v=>v.includes(expected)))throw Error('NEGATIVE_NOT_BLOCKED:'+name);negatives.push({name,blocked:true});}
 return {phase:233,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if(process.argv.includes('--self-test'))process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
else if(process.argv.includes('--check')){const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1];};const input={};for(const n of ['exceptions','risks','owners','policy']){const p=arg(n);if(!p)throw Error('MISSING_ARGUMENT:--'+n);input[n]=read(p);}const out=evaluate({...input,now:arg('now')||new Date().toISOString()});const dest=arg('out');if(dest){const f=path.resolve(ROOT,dest);if(!f.startsWith(ROOT+path.sep))throw Error('OUTPUT_PATH_OUTSIDE_REPOSITORY');fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');}process.stdout.write(JSON.stringify(out,null,2)+'\n');}
else process.stdout.write('Usage: node scripts/phase233-governance-exception-portfolio-risk-audit.mjs --self-test | --check --exceptions FILE --risks FILE --owners FILE --policy FILE [--now ISO] [--out FILE]\n');

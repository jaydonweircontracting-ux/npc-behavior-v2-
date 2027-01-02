#!/usr/bin/env node
import fsSync from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_EVIDENCE_RETENTION_CHAIN_OF_CUSTODY_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_EVIDENCE_RETENTION_CHAIN_OF_CUSTODY_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({evidence,events,policy,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [n,x] of [['evidence',evidence],['events',events],['policy',policy]])if(!obj(x)||x.schemaVersion!==1||!Array.isArray(x.items))add('INVALID_'+n.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(!Number.isFinite(now))add('INVALID_AUDIT_TIME','Audit time must be finite.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const s=new Set();for(const x of items){if(!obj(x)||!str(x[key])||s.has(x[key]))add('INVALID_OR_DUPLICATE_ID',label+': '+String(x?.[key]));else s.add(x[key]);}return s;};
 const eids=unique(evidence.items,'evidenceId','evidence'),xids=unique(events.items,'eventId','event'),pids=unique(policy.items,'policyId','policy');
 const em=new Map(evidence.items.filter(obj).map(x=>[x.evidenceId,x]));
 if(!evidence.items.length||!policy.items.length)add('EMPTY_EVIDENCE_OR_POLICY_SET','Evidence and policy registers must be populated.');
 for(const p of policy.items){if(!obj(p)||!pids.has(p.policyId))continue;if(!str(p.classification)||!Number.isFinite(p.retentionDays)||p.retentionDays<1||!sha(p.policyDigest)||p.enforced!==true)add('INVALID_RETENTION_POLICY',p.policyId);}
 const ordered=events.items.filter(obj).slice().sort((a,b)=>String(a.occurredAt).localeCompare(String(b.occurredAt)));
 const lastByEvidence=new Map();
 for(const x of ordered){if(!xids.has(x.eventId))continue;const e=em.get(x.evidenceId);if(!e){add('ORPHAN_CUSTODY_EVENT',x.eventId);continue;}
  if(!str(x.actor)||!str(x.action)||!str(x.location)||!str(x.occurredAt)||!Number.isFinite(Date.parse(x.occurredAt))||Date.parse(x.occurredAt)>now)add('INVALID_CUSTODY_EVENT',x.eventId);
  if(!str(x.integrityDigest)||!sha(x.integrityDigest)||!str(x.eventDigest)||!sha(x.eventDigest))add('CUSTODY_EVENT_DIGEST_INVALID',x.eventId);
  const prior=lastByEvidence.get(x.evidenceId);if(prior&&(!str(x.previousEventDigest)||x.previousEventDigest!==prior.eventDigest))add('CUSTODY_CHAIN_BROKEN',x.eventId);
  if(!prior&&x.previousEventDigest!==null&&x.previousEventDigest!==undefined)add('CUSTODY_CHAIN_ROOT_INVALID',x.eventId);
  if(x.action==='TRANSFER'&&(!str(x.fromCustodian)||!str(x.toCustodian)||x.fromCustodian===x.toCustodian||x.acknowledgedBy!==x.toCustodian||!str(x.acknowledgedAt)||!Number.isFinite(Date.parse(x.acknowledgedAt))||Date.parse(x.acknowledgedAt)<Date.parse(x.occurredAt)))add('CUSTODY_TRANSFER_NOT_ACKNOWLEDGED',x.eventId);
  lastByEvidence.set(x.evidenceId,x);
 }
 for(const e of evidence.items){if(!obj(e)||!eids.has(e.evidenceId))continue;const p=policy.items.find(x=>obj(x)&&x.policyId===e.policyId);
  if(!str(e.sourceRef)||!sha(e.contentDigest)||!str(e.createdAt)||!Number.isFinite(Date.parse(e.createdAt))||Date.parse(e.createdAt)>now)add('EVIDENCE_ORIGIN_OR_DIGEST_INVALID',e.evidenceId);
  if(!p)add('RETENTION_POLICY_MISSING',e.evidenceId);
  else{const age=(now-Date.parse(e.createdAt))/86400000;if(age>p.retentionDays&&e.disposition!=='DISPOSED')add('RETENTION_PERIOD_EXCEEDED',e.evidenceId);if(age<=p.retentionDays&&e.disposition==='DISPOSED')add('PREMATURE_EVIDENCE_DISPOSAL',e.evidenceId);}
  if(e.immutableVerified!==true||!str(e.immutabilityRef)||!sha(e.immutabilityDigest))add('IMMUTABILITY_NOT_VERIFIED',e.evidenceId);
  if(!lastByEvidence.has(e.evidenceId))add('CUSTODY_HISTORY_MISSING',e.evidenceId);
  if(e.disposition==='DISPOSED'&&(!str(e.disposedBy)||!str(e.disposalAuthorization)||!sha(e.disposalDigest)))add('DISPOSAL_AUTHORIZATION_INCOMPLETE',e.evidenceId);
 }
 for(const x of events.items)if(obj(x)&&!eids.has(x.evidenceId))add('ORPHAN_CUSTODY_EVENT',x.eventId);
 if(evidence.missingCount!==0||events.missingCount!==0||policy.missingCount!==0||evidence.mutated!==false||events.mutated!==false||policy.mutated!==false)add('INVENTORY_COMPLETENESS_OR_READ_ONLY_ATTESTATION_FAILED','Missing counts must be zero and every register explicitly read-only.');
 return {status:errors.length?FAIL:PASS,errors,summary:{evidenceRecords:eids.size,custodyEvents:xids.size,retentionPolicies:pids.size,readOnly:true,auditTime:new Date(now).toISOString()}};
}
function selfTest(){
 const now=Date.parse('2027-01-01T12:00:00Z'),base={evidence:{schemaVersion:1,missingCount:0,mutated:false,items:[{evidenceId:'E1',policyId:'P1',sourceRef:'vault/E1',contentDigest:'a'.repeat(64),createdAt:'2026-12-31T10:00:00Z',immutableVerified:true,immutabilityRef:'lock/E1',immutabilityDigest:'b'.repeat(64),disposition:'RETAINED'}]},events:{schemaVersion:1,missingCount:0,mutated:false,items:[{eventId:'X1',evidenceId:'E1',actor:'custodian-1',action:'INGEST',location:'vault-a',occurredAt:'2026-12-31T10:00:00Z',integrityDigest:'c'.repeat(64),eventDigest:'d'.repeat(64),previousEventDigest:null}]},policy:{schemaVersion:1,missingCount:0,mutated:false,items:[{policyId:'P1',classification:'CONTROLLED',retentionDays:365,policyDigest:'e'.repeat(64),enforced:true}]}};
 const cases=[['valid',x=>x.status===PASS,base],['missing policy',x=>x.errors.some(e=>e.code==='RETENTION_POLICY_MISSING'),{...base,evidence:{...base.evidence,items:base.evidence.items.map(e=>({...e,policyId:'UNKNOWN'}))}}],['broken chain',x=>x.errors.some(e=>e.code==='CUSTODY_CHAIN_BROKEN'),{...base,events:{...base.events,items:[...base.events.items,{...base.events.items[0],eventId:'X2',occurredAt:'2027-01-01T11:00:00Z',previousEventDigest:'f'.repeat(64)}]}}],['bad content digest',x=>x.errors.some(e=>e.code==='EVIDENCE_ORIGIN_OR_DIGEST_INVALID'),{...base,evidence:{...base.evidence,items:base.evidence.items.map(e=>({...e,contentDigest:'bad'}))}}],['missing immutability',x=>x.errors.some(e=>e.code==='IMMUTABILITY_NOT_VERIFIED'),{...base,evidence:{...base.evidence,items:base.evidence.items.map(e=>({...e,immutableVerified:false}))}}],['unacknowledged transfer',x=>x.errors.some(e=>e.code==='CUSTODY_TRANSFER_NOT_ACKNOWLEDGED'),{...base,events:{...base.events,items:[...base.events.items,{eventId:'X2',evidenceId:'E1',actor:'custodian-2',action:'TRANSFER',location:'vault-b',occurredAt:'2027-01-01T11:00:00Z',integrityDigest:'f'.repeat(64),eventDigest:'1'.repeat(64),previousEventDigest:'d'.repeat(64),fromCustodian:'custodian-1',toCustodian:'custodian-2',acknowledgedBy:'custodian-1',acknowledgedAt:'2027-01-01T11:01:00Z'}]}}]];
 let failed=0;for(const [name,check,input] of cases){const ok=check(evaluate({...input,now}));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\\n');if(!ok)failed++;}process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\\n':'SELF_TEST_PASS\\n');return failed?1:0;
}
const args=process.argv.slice(2),arg=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const ep=arg('evidence'),xp=arg('events'),pp=arg('policy'),out=arg('out');if(!ep||!xp||!pp||!out){process.stderr.write('Usage: --evidence <json> --events <json> --policy <json> --out <report.json>\\n');process.exitCode=2;}else try{for(const p of [ep,xp,pp,out])if(!inside(p))throw Error('Path escapes repository');const report=evaluate({evidence:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,ep),'utf8')),events:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,xp),'utf8')),policy:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,pp),'utf8'))});fsSync.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\\n');process.stdout.write(report.status+'\\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\\n');process.exitCode=2;}}

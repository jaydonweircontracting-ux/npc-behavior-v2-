#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_CONTROL_DRIFT_REVALIDATION_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_CONTROL_DRIFT_REVALIDATION_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({controls,observations,policy,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [n,x] of [['controls',controls],['observations',observations]])if(!obj(x)||x.schemaVersion!==1||!Array.isArray(x.items))add('INVALID_'+n.toUpperCase(),'Expected schemaVersion 1 and items array.');\n if(!obj(policy)||policy.schemaVersion!==1)add('INVALID_POLICY','Expected policy schemaVersion 1; policy items are optional and may be empty.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const set=new Set();for(const x of items){if(!obj(x)||!str(x[key])||set.has(x[key]))add('INVALID_OR_DUPLICATE_ID',label+': '+String(x?.[key]));else set.add(x[key]);}return set;};
 const cids=unique(controls.items,'controlId','control'),oids=unique(observations.items,'observationId','observation');
 const cm=new Map(controls.items.filter(obj).map(x=>[x.controlId,x])),om=new Map(observations.items.filter(obj).map(x=>[x.controlId,x]));
 if(!controls.items.length||!observations.items.length)add('EMPTY_EVIDENCE_SET','Both control and observation registers must be populated.');
 for(const c of controls.items){if(!obj(c)||!cids.has(c.controlId))continue;
  if(!str(c.owner)||!str(c.configurationRef)||!sha(c.configurationDigest)||!Number.isFinite(c.revalidationIntervalDays)||c.revalidationIntervalDays<=0)add('INCOMPLETE_CONTROL_BASELINE',c.controlId);
  if(c.status!=='ACTIVE'&&c.status!=='RETIRED')add('INVALID_CONTROL_STATUS',c.controlId);
 }
 for(const o of observations.items){if(!obj(o)||!oids.has(o.observationId))continue;
  const c=cm.get(o.controlId);if(!c)add('UNKNOWN_CONTROL_REFERENCE',o.observationId);
  if(!date(o.observedAt)||!date(o.lastValidatedAt)||date(o.lastValidatedAt)&&Date.parse(o.lastValidatedAt)>now)add('INVALID_VALIDATION_TIMESTAMP',o.observationId);
  if(!sha(o.observedConfigurationDigest)||!sha(o.evidenceDigest)||!str(o.evidenceRef))add('INVALID_OBSERVATION_EVIDENCE',o.observationId);
  if(c&&o.observedConfigurationDigest!==c.configurationDigest&&o.driftDetected!==true)add('UNDECLARED_CONFIGURATION_DRIFT',o.observationId);
  if(o.driftDetected===true){
   if(o.deviationAuthorized!==true||!str(o.deviationAuthority)||!date(o.deviationExpiresAt)||Date.parse(o.deviationExpiresAt)<now)add('UNAUTHORIZED_OR_EXPIRED_DEVIATION',o.observationId);
   if(o.restored!==true||!sha(o.restorationDigest)||!str(o.restorationEvidence)||o.independentRestorationVerified!==true||!str(o.restorationVerifier)||o.restorationVerifier===c?.owner)add('RESTORATION_NOT_INDEPENDENTLY_VERIFIED',o.observationId);
  }
  if(c&&date(o.lastValidatedAt)&&(now-Date.parse(o.lastValidatedAt))/86400000>c.revalidationIntervalDays)add('CONTROL_REVALIDATION_OVERDUE',o.observationId);
  if(o.independentValidation!==true||!str(o.validator)||o.validator===c?.owner)add('VALIDATION_NOT_INDEPENDENT',o.observationId);
  if(o.validationPassed!==true)add('CONTROL_REVALIDATION_FAILED',o.observationId);
 }
 for(const id of cids)if(!om.has(id))add('MISSING_CONTROL_OBSERVATION',id);
 if(controls.missingCount!==0||observations.missingCount!==0||policy.missingCount!==0)add('INVENTORY_COMPLETENESS_NOT_PROVEN','All missingCount values must be numeric zero.');
 if(policy.mutated!==false||controls.mutated!==false||observations.mutated!==false)add('AUDIT_INPUT_MUTATION_REPORTED','Read-only attestations must be explicit.');
 return {status:errors.length?FAIL:PASS,errors,summary:{controls:cids.size,observations:oids.size,readOnly:true}};
}
function selfTest(){
 const now=Date.now(),base={controls:{schemaVersion:1,missingCount:0,mutated:false,items:[{controlId:'C1',owner:'control-owner',configurationRef:'baseline/C1.json',configurationDigest:'a'.repeat(64),revalidationIntervalDays:30,status:'ACTIVE'}]},observations:{schemaVersion:1,missingCount:0,mutated:false,items:[{observationId:'O1',controlId:'C1',observedAt:new Date(now).toISOString(),lastValidatedAt:new Date(now-86400000).toISOString(),observedConfigurationDigest:'a'.repeat(64),evidenceDigest:'b'.repeat(64),evidenceRef:'evidence/O1.json',driftDetected:false,independentValidation:true,validator:'auditor',validationPassed:true}]},policy:{schemaVersion:1,missingCount:0,mutated:false},now};
 const cases=[
 ['valid',x=>x.status===PASS,base],
 ['digest malformed',x=>x.errors.some(e=>e.code==='INVALID_OBSERVATION_EVIDENCE'),{...base,observations:{...base.observations,items:base.observations.items.map(o=>({...o,evidenceDigest:'not-a-sha'}))}}],
 ['drift undeclared',x=>x.errors.some(e=>e.code==='UNDECLARED_CONFIGURATION_DRIFT'),{...base,observations:{...base.observations,items:base.observations.items.map(o=>({...o,observedConfigurationDigest:'c'.repeat(64)}))}}],
 ['overdue validation',x=>x.errors.some(e=>e.code==='CONTROL_REVALIDATION_OVERDUE'),{...base,observations:{...base.observations,items:base.observations.items.map(o=>({...o,lastValidatedAt:new Date(now-40*86400000).toISOString()}))}}],
 ['owner self-validation',x=>x.errors.some(e=>e.code==='VALIDATION_NOT_INDEPENDENT'),{...base,observations:{...base.observations,items:base.observations.items.map(o=>({...o,validator:'control-owner'}))}}],
 ['unauthorized deviation',x=>x.errors.some(e=>e.code==='UNAUTHORIZED_OR_EXPIRED_DEVIATION'),{...base,observations:{...base.observations,items:base.observations.items.map(o=>({...o,observedConfigurationDigest:'c'.repeat(64),driftDetected:true,deviationAuthorized:false}))}}],
 ['unverified restoration',x=>x.errors.some(e=>e.code==='RESTORATION_NOT_INDEPENDENTLY_VERIFIED'),{...base,observations:{...base.observations,items:base.observations.items.map(o=>({...o,observedConfigurationDigest:'c'.repeat(64),driftDetected:true,deviationAuthorized:true,deviationAuthority:'risk-owner',deviationExpiresAt:new Date(now+60000).toISOString(),restored:true,restorationDigest:'d'.repeat(64),restorationEvidence:'restore proof',independentRestorationVerified:false}))}}],
 ['missing observation',x=>x.errors.some(e=>e.code==='MISSING_CONTROL_OBSERVATION'),{...base,observations:{...base.observations,items:[]}}]
 ];
 let failed=0;for(const [n,check,input]of cases){const ok=check(evaluate(input));process.stdout.write((ok?'PASS ':'FAIL ')+n+'\n');if(!ok)failed++;}
 process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\n':'SELF_TEST_PASS\n');return failed?1:0;
}
function read(p){if(!inside(p))throw Error('Path escapes repository: '+p);return JSON.parse(requireRead(p));}
function requireRead(p){return fsSync.readFileSync(path.resolve(ROOT,p),'utf8');}
import fsSync from 'node:fs';
const a=process.argv.slice(2),v=k=>{const i=a.indexOf('--'+k);return i<0?null:a[i+1];};
if(a.includes('--self-test'))process.exitCode=selfTest();
else{const cp=v('controls'),op=v('observations'),pp=v('policy'),out=v('out');if(!cp||!op||!pp||!out){process.stderr.write('Usage: --controls <json> --observations <json> --policy <json> --out <report.json>\n');process.exitCode=2;}else try{const report=evaluate({controls:read(cp),observations:read(op),policy:read(pp)});if(!inside(out))throw Error('Output path escapes repository');fsSync.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\n');process.stdout.write(report.status+'\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\n');process.exitCode=2;}}

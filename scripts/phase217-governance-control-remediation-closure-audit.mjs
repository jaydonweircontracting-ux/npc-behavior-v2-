#!/usr/bin/env node
/**
 * Phase217 — Governance Control Remediation and Closure Verification Audit
 * Read-only evidence auditor. No remediation or production mutation is performed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_CONTROL_REMEDIATION_CLOSURE_VERIFIED_READ_ONLY';
const FAIL='GOVERNANCE_CONTROL_REMEDIATION_CLOSURE_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({findings,plans,verification}) {
 const errors=[], add=(code,detail)=>errors.push({code,detail});
 for(const [name,v] of [['findings',findings],['plans',plans],['verification',verification]]) if(!obj(v)||v.schemaVersion!==1||!Array.isArray(v.items)) add('INVALID_'+name.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(errors.length)return {status:FAIL,errors};
 const ids=(items,key,label)=>{const s=new Set();for(const x of items){if(!obj(x)||!str(x[key])||s.has(x[key]))add('INVALID_OR_DUPLICATE_ID',label+': '+String(x?.[key]));else s.add(x[key]);}return s;};
 const fids=ids(findings.items,'findingId','finding'), pids=ids(plans.items,'planId','plan'), vids=ids(verification.items,'verificationId','verification');
 if(!findings.items.length||!plans.items.length||!verification.items.length)add('EMPTY_EVIDENCE_SET','All registers must be populated.');
 const fm=new Map(findings.items.filter(obj).map(x=>[x.findingId,x]));
 const pm=new Map(plans.items.filter(obj).map(x=>[x.findingId,x]));
 const vm=new Map(verification.items.filter(obj).map(x=>[x.findingId,x]));
 for(const f of findings.items){if(!obj(f)||!fids.has(f.findingId))continue;
  if(!str(f.controlId)||!str(f.severity)||!str(f.description)||!str(f.owner)||!date(f.openedAt))add('INCOMPLETE_FINDING',f.findingId);
  if(f.status!=='OPEN'&&f.status!=='REMEDIATION_IN_PROGRESS'&&f.status!=='READY_FOR_VERIFICATION'&&f.status!=='CLOSED')add('INVALID_FINDING_STATUS',f.findingId);
 }
 for(const [id,p] of pm){
  if(!fids.has(id))add('ORPHAN_REMEDIATION_PLAN',id);
  if(!pids.has(p.planId))continue;
  if(!str(p.remediationOwner)||!str(p.rootCause)||!str(p.correctiveAction)||!str(p.preventiveAction)||!date(p.dueAt))add('INCOMPLETE_REMEDIATION_PLAN',id);
  if(p.remediationOwner===fm.get(id)?.owner)add('FINDING_OWNER_SELF_REMEDIATION_REVIEW',id);
  if(!sha(p.planDigest))add('INVALID_PLAN_DIGEST',id);
  const f=fm.get(id);if(f&&date(p.dueAt)&&date(f.openedAt)&&Date.parse(p.dueAt)<Date.parse(f.openedAt))add('INVALID_REMEDIATION_DUE_DATE',id);
 }
 for(const id of fids)if(!pm.has(id))add('MISSING_REMEDIATION_PLAN',id);
 for(const [id,v] of vm){
  if(!fids.has(id))add('ORPHAN_VERIFICATION',id);
  if(!vids.has(v.verificationId))continue;
  const p=pm.get(id),f=fm.get(id);
  if(!p)add('VERIFICATION_WITHOUT_PLAN',id);
  if(!str(v.verifier)||v.verifier===p?.remediationOwner||v.verifier===f?.owner)add('VERIFICATION_NOT_INDEPENDENT',id);
  if(v.passed!==true||!str(v.testEvidence)||!sha(v.evidenceDigest))add('REMEDIATION_NOT_PROVEN_EFFECTIVE',id);
  if(!date(v.verifiedAt)||!date(v.closedAt)||date(v.verifiedAt)&&date(v.closedAt)&&Date.parse(v.closedAt)<Date.parse(v.verifiedAt))add('INVALID_VERIFICATION_CHRONOLOGY',id);
  if(v.regressionTested!==true||!str(v.regressionEvidence))add('REGRESSION_COVERAGE_MISSING',id);
  if(v.residualRiskDisposition!=='ACCEPTED'&&v.residualRiskDisposition!=='NONE')add('RESIDUAL_RISK_UNRESOLVED',id);
  if(v.residualRiskDisposition==='ACCEPTED'&&!str(v.riskAuthority))add('RESIDUAL_RISK_AUTHORITY_MISSING',id);
  if(f&&f.status!=='CLOSED')add('FINDING_NOT_CLOSED_AFTER_VERIFICATION',id);
 }
 for(const id of fids)if(!vm.has(id)&&fm.get(id)?.status==='CLOSED')add('CLOSED_WITHOUT_INDEPENDENT_VERIFICATION',id);
 if(findings.missingCount!==0||plans.missingCount!==0||verification.missingCount!==0)add('INVENTORY_COMPLETENESS_NOT_PROVEN','Each missingCount must be numeric zero.');
 return {status:errors.length?FAIL:PASS,errors,summary:{findings:fids.size,plans:pids.size,verifications:vids.size,readOnly:true}};
}
function selfTest(){
 const b={findings:{schemaVersion:1,missingCount:0,items:[{findingId:'F1',controlId:'C1',severity:'HIGH',description:'control failure',owner:'control-owner',openedAt:'2026-01-01T00:00:00Z',status:'CLOSED'}]},plans:{schemaVersion:1,missingCount:0,items:[{planId:'P1',findingId:'F1',remediationOwner:'fix-owner',rootCause:'cause',correctiveAction:'correct',preventiveAction:'prevent',dueAt:'2026-01-02T00:00:00Z',planDigest:'a'.repeat(64)}]},verification:{schemaVersion:1,missingCount:0,items:[{verificationId:'V1',findingId:'F1',verifier:'independent-auditor',passed:true,testEvidence:'test evidence',evidenceDigest:'b'.repeat(64),verifiedAt:'2026-01-02T01:00:00Z',closedAt:'2026-01-02T02:00:00Z',regressionTested:true,regressionEvidence:'regression proof',residualRiskDisposition:'NONE'}]}};
 const cases=[
  ['valid',x=>x.status===PASS,b],
  ['missing plan',x=>x.errors.some(e=>e.code==='MISSING_REMEDIATION_PLAN'),{...b,plans:{...b.plans,items:[]}}],
  ['bad plan digest',x=>x.errors.some(e=>e.code==='INVALID_PLAN_DIGEST'),{...b,plans:{...b.plans,items:b.plans.items.map(p=>({...p,planDigest:'not-a-sha'}))}}],
  ['owner self-verification',x=>x.errors.some(e=>e.code==='VERIFICATION_NOT_INDEPENDENT'),{...b,verification:{...b.verification,items:b.verification.items.map(v=>({...v,verifier:'fix-owner'}))}}],
  ['failed effectiveness',x=>x.errors.some(e=>e.code==='REMEDIATION_NOT_PROVEN_EFFECTIVE'),{...b,verification:{...b.verification,items:b.verification.items.map(v=>({...v,passed:false}))}}],
  ['missing regression',x=>x.errors.some(e=>e.code==='REGRESSION_COVERAGE_MISSING'),{...b,verification:{...b.verification,items:b.verification.items.map(v=>({...v,regressionTested:false}))}}],
  ['closed without verification',x=>x.errors.some(e=>e.code==='CLOSED_WITHOUT_INDEPENDENT_VERIFICATION'),{...b,verification:{...b.verification,items:[]}}]
 ];
 let n=0;for(const [name,check,input] of cases){const ok=check(evaluate(input));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\n');if(!ok)n++;}
 process.stdout.write(n?'SELF_TEST_FAILED '+n+'\n':'SELF_TEST_PASS\n');return n?1:0;
}
function read(p){if(!inside(p))throw Error('Path escapes repository: '+p);return JSON.parse(fs.readFileSync(path.resolve(ROOT,p),'utf8'));}
const a=process.argv.slice(2);
if(a.includes('--self-test'))process.exitCode=selfTest();
else{const val=k=>{const i=a.indexOf('--'+k);return i<0?null:a[i+1];};const fp=val('findings'),pp=val('plans'),vp=val('verification'),op=val('out');
 if(!fp||!pp||!vp||!op){process.stderr.write('Usage: --findings <json> --plans <json> --verification <json> --out <report.json>\n');process.exitCode=2;}
 else try{const report=evaluate({findings:read(fp),plans:read(pp),verification:read(vp)});if(!inside(op))throw Error('Output path escapes repository.');fs.writeFileSync(path.resolve(ROOT,op),JSON.stringify(report,null,2)+'\n');process.stdout.write(report.status+'\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\n');process.exitCode=2;}
}

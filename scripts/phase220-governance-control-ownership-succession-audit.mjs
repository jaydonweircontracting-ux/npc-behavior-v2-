#!/usr/bin/env node
import fsSync from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_CONTROL_SUCCESSION_CONTINUITY_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_CONTROL_SUCCESSION_CONTINUITY_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({controls,people,transitions,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [n,x] of [['controls',controls],['people',people],['transitions',transitions]])if(!obj(x)||x.schemaVersion!==1||!Array.isArray(x.items))add('INVALID_'+n.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(!Number.isFinite(now))add('INVALID_AUDIT_TIME','Audit time must be finite.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const s=new Set();for(const x of items){if(!obj(x)||!str(x[key])||s.has(x[key]))add('INVALID_OR_DUPLICATE_ID',label+': '+String(x?.[key]));else s.add(x[key]);}return s;};
 const cids=unique(controls.items,'controlId','control'),pids=unique(people.items,'personId','person'),tids=unique(transitions.items,'transitionId','transition');
 const pm=new Map(people.items.filter(obj).map(x=>[x.personId,x]));
 const tm=new Map(transitions.items.filter(obj).map(x=>[x.controlId,x]));
 if(!controls.items.length||!people.items.length)add('EMPTY_REGISTER','Control and people registers must be populated.');
 for(const p of people.items){if(!obj(p)||!pids.has(p.personId))continue;if(!str(p.name)||p.active!==true||!Array.isArray(p.authorities)||!p.authorities.every(str))add('INVALID_SUCCESSOR_PROFILE',p.personId);}
 for(const c of controls.items){if(!obj(c)||!cids.has(c.controlId))continue;
  if(!str(c.name)||!str(c.currentOwnerId)||!str(c.requiredAuthority)||!sha(c.controlDigest))add('INCOMPLETE_CONTROL_OWNERSHIP',c.controlId);
  const current=pm.get(c.currentOwnerId);if(!current||current.active!==true||!Array.isArray(current.authorities)||!current.authorities.includes(c.requiredAuthority))add('CURRENT_OWNER_NOT_AUTHORIZED',c.controlId);
  if(c.successionRequired!==true)add('SUCCESSION_REQUIREMENT_NOT_EXPLICIT',c.controlId);
  const t=tm.get(c.controlId);if(!t){add('SUCCESSION_PLAN_MISSING',c.controlId);continue;}
  if(t.controlId!==c.controlId||t.outgoingOwnerId!==c.currentOwnerId)add('SUCCESSION_OWNER_CHAIN_MISMATCH',c.controlId);
  const incoming=pm.get(t.incomingOwnerId);
  if(!incoming||incoming.active!==true||!Array.isArray(incoming.authorities)||!incoming.authorities.includes(c.requiredAuthority))add('SUCCESSOR_NOT_ACTIVE_AND_AUTHORIZED',c.controlId);
  if(t.incomingOwnerId===t.outgoingOwnerId)add('SUCCESSION_OWNER_NOT_CHANGED',c.controlId);
  if(!str(t.authorizedBy)||t.authorizedBy===t.outgoingOwnerId||t.authorizedBy===t.incomingOwnerId||!str(t.authorizationRef)||!sha(t.authorizationDigest))add('SUCCESSION_AUTHORIZATION_NOT_INDEPENDENT',c.controlId);
  const start=Date.parse(t.effectiveAt),expiry=Date.parse(t.authorizationExpiresAt);
  if(!Number.isFinite(start)||!Number.isFinite(expiry)||expiry<now||start>expiry)add('SUCCESSION_AUTHORIZATION_INVALID_OR_EXPIRED',c.controlId);
  if(t.handoverCompleted!==true||!str(t.handoverRef)||!sha(t.handoverDigest)||!str(t.acceptedAt)||!Number.isFinite(Date.parse(t.acceptedAt))||Date.parse(t.acceptedAt)<start)add('HANDOVER_EVIDENCE_INCOMPLETE',c.controlId);
  if(t.continuityVerified!==true||!str(t.continuityReviewer)||t.continuityReviewer===t.incomingOwnerId||t.continuityReviewer===t.outgoingOwnerId||!str(t.continuityEvidenceRef)||!sha(t.continuityDigest))add('INDEPENDENT_CONTINUITY_VERIFICATION_FAILED',c.controlId);
  if(t.gapCovered!==true||!str(t.interimOwnerId)||!pm.has(t.interimOwnerId)||pm.get(t.interimOwnerId)?.active!==true)add('OWNERSHIP_GAP_NOT_COVERED',c.controlId);
  if(t.rollbackOrEscalationReady!==true||!str(t.escalationRoute))add('SUCCESSION_FAILURE_FALLBACK_MISSING',c.controlId);
 }
 for(const t of transitions.items)if(obj(t)&&!cids.has(t.controlId))add('ORPHAN_SUCCESSION_RECORD',t.controlId);
 if(controls.missingCount!==0||people.missingCount!==0||transitions.missingCount!==0||controls.mutated!==false||people.mutated!==false||transitions.mutated!==false)add('INVENTORY_COMPLETENESS_OR_READ_ONLY_ATTESTATION_FAILED','Missing counts must be zero and every register explicitly read-only.');
 return {status:errors.length?FAIL:PASS,errors,summary:{controls:cids.size,people:pids.size,transitions:tids.size,readOnly:true,auditTime:new Date(now).toISOString()}};
}
function selfTest(){
 const now=Date.parse('2027-01-01T12:00:00Z'),base={controls:{schemaVersion:1,missingCount:0,mutated:false,items:[{controlId:'C1',name:'release approval',currentOwnerId:'P1',requiredAuthority:'approve-release',successionRequired:true,controlDigest:'a'.repeat(64)}]},people:{schemaVersion:1,missingCount:0,mutated:false,items:[{personId:'P1',name:'owner',active:true,authorities:['approve-release']},{personId:'P2',name:'successor',active:true,authorities:['approve-release']},{personId:'P3',name:'interim',active:true,authorities:['approve-release']},{personId:'P4',name:'reviewer',active:true,authorities:[]}]},transitions:{schemaVersion:1,missingCount:0,mutated:false,items:[{transitionId:'T1',controlId:'C1',outgoingOwnerId:'P1',incomingOwnerId:'P2',authorizedBy:'P4',authorizationRef:'auth/T1',authorizationDigest:'b'.repeat(64),effectiveAt:'2027-01-01T10:00:00Z',authorizationExpiresAt:'2027-01-02T10:00:00Z',handoverCompleted:true,handoverRef:'handover/T1',handoverDigest:'c'.repeat(64),acceptedAt:'2027-01-01T11:00:00Z',continuityVerified:true,continuityReviewer:'P4',continuityEvidenceRef:'review/T1',continuityDigest:'d'.repeat(64),gapCovered:true,interimOwnerId:'P3',rollbackOrEscalationReady:true,escalationRoute:'governance-oncall'}]}};
 const cases=[['valid',x=>x.status===PASS,base],['missing succession',x=>x.errors.some(e=>e.code==='SUCCESSION_PLAN_MISSING'),{...base,transitions:{...base.transitions,items:[]}}],['unauthorized successor',x=>x.errors.some(e=>e.code==='SUCCESSOR_NOT_ACTIVE_AND_AUTHORIZED'),{...base,people:{...base.people,items:base.people.items.map(p=>p.personId==='P2'?{...p,authorities:[]}:p)}}],['expired authorization',x=>x.errors.some(e=>e.code==='SUCCESSION_AUTHORIZATION_INVALID_OR_EXPIRED'),{...base,transitions:{...base.transitions,items:base.transitions.items.map(t=>({...t,authorizationExpiresAt:'2026-12-31T00:00:00Z'}))}}],['self approval',x=>x.errors.some(e=>e.code==='SUCCESSION_AUTHORIZATION_NOT_INDEPENDENT'),{...base,transitions:{...base.transitions,items:base.transitions.items.map(t=>({...t,authorizedBy:'P1'}))}}],['handover digest invalid',x=>x.errors.some(e=>e.code==='HANDOVER_EVIDENCE_INCOMPLETE'),{...base,transitions:{...base.transitions,items:base.transitions.items.map(t=>({...t,handoverDigest:'bad'}))}}],['uncovered gap',x=>x.errors.some(e=>e.code==='OWNERSHIP_GAP_NOT_COVERED'),{...base,transitions:{...base.transitions,items:base.transitions.items.map(t=>({...t,gapCovered:false}))}}]];
 let failed=0;for(const [name,check,input] of cases){const ok=check(evaluate({...input,now}));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\\n');if(!ok)failed++;}process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\\n':'SELF_TEST_PASS\\n');return failed?1:0;
}
const args=process.argv.slice(2),arg=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const cp=arg('controls'),pp=arg('people'),tp=arg('transitions'),out=arg('out');if(!cp||!pp||!tp||!out){process.stderr.write('Usage: --controls <json> --people <json> --transitions <json> --out <report.json>\\n');process.exitCode=2;}else try{for(const p of [cp,pp,tp,out])if(!inside(p))throw Error('Path escapes repository');const report=evaluate({controls:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,cp),'utf8')),people:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,pp),'utf8')),transitions:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,tp),'utf8'))});fsSync.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\\n');process.stdout.write(report.status+'\\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\\n');process.exitCode=2;}}

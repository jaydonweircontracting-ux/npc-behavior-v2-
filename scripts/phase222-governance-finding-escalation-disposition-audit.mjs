#!/usr/bin/env node
import fsSync from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const PASS='GOVERNANCE_FINDING_ESCALATION_DISPOSITION_VERIFIED_READ_ONLY',FAIL='GOVERNANCE_FINDING_ESCALATION_DISPOSITION_BLOCKED';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string'&&v.trim().length>0,sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const inside=p=>{const q=path.resolve(ROOT,p);return q===ROOT||q.startsWith(ROOT+path.sep);};
export function evaluate({findings,severityPolicy,actions,now=Date.now()}){
 const errors=[],add=(code,detail)=>errors.push({code,detail});
 for(const [n,x] of [['findings',findings],['severityPolicy',severityPolicy],['actions',actions]])if(!obj(x)||x.schemaVersion!==1||!Array.isArray(x.items))add('INVALID_'+n.toUpperCase(),'Expected schemaVersion 1 and items array.');
 if(!Number.isFinite(now))add('INVALID_AUDIT_TIME','Audit time must be finite.');
 if(errors.length)return {status:FAIL,errors};
 const unique=(items,key,label)=>{const s=new Set();for(const x of items){if(!obj(x)||!str(x[key])||s.has(x[key]))add('INVALID_OR_DUPLICATE_ID',label+': '+String(x?.[key]));else s.add(x[key]);}return s;};
 const fids=unique(findings.items,'findingId','finding'),pids=unique(severityPolicy.items,'severity','severity'),aids=unique(actions.items,'actionId','action');
 const policies=new Map(severityPolicy.items.filter(obj).map(x=>[x.severity,x])),actionMap=new Map(actions.items.filter(obj).map(x=>[x.findingId,x]));
 if(!findings.items.length||!severityPolicy.items.length)add('EMPTY_FINDINGS_OR_SEVERITY_POLICY','Finding and severity policy registers must be populated.');
 for(const p of severityPolicy.items){if(!obj(p)||!pids.has(p.severity))continue;if(!Number.isFinite(p.acknowledgementHours)||p.acknowledgementHours<=0||!Number.isFinite(p.dispositionHours)||p.dispositionHours<=0||!str(p.escalationRoute)||!sha(p.policyDigest))add('INVALID_SEVERITY_POLICY',p.severity);}
 for(const f of findings.items){if(!obj(f)||!fids.has(f.findingId))continue;
  const p=policies.get(f.severity);
  if(!str(f.title)||!str(f.ownerId)||!str(f.sourceRef)||!sha(f.evidenceDigest)||!date(f.detectedAt)||Date.parse(f.detectedAt)>now)add('INCOMPLETE_FINDING_RECORD',f.findingId);
  if(!p)add('SEVERITY_POLICY_MISSING',f.findingId);
  const dueAck=Date.parse(f.detectedAt)+(p?.acknowledgementHours??0)*3600000,dueDisposition=Date.parse(f.detectedAt)+(p?.dispositionHours??0)*3600000;
  if(!date(f.acknowledgedAt)||Date.parse(f.acknowledgedAt)<Date.parse(f.detectedAt))add('FINDING_ACKNOWLEDGEMENT_MISSING_OR_INVALID',f.findingId);
  else if(Date.parse(f.acknowledgedAt)>dueAck)add('FINDING_ACKNOWLEDGEMENT_OVERDUE',f.findingId);
  if(now>dueAck&&(!date(f.acknowledgedAt)||Date.parse(f.acknowledgedAt)>dueAck)&&f.escalated!==true)add('ACKNOWLEDGEMENT_ESCALATION_MISSING',f.findingId);
  const a=actionMap.get(f.findingId);
  if(!a){add('FINDING_DISPOSITION_MISSING',f.findingId);continue;}
  if(a.findingId!==f.findingId||!str(a.disposition)||!['REMEDIATE','ACCEPT_RISK','FALSE_POSITIVE','DUPLICATE'].includes(a.disposition))add('INVALID_FINDING_DISPOSITION',f.findingId);
  if(!str(a.assessedBy)||a.assessedBy===f.ownerId||!str(a.approvedBy)||a.approvedBy===f.ownerId||a.approvedBy===a.assessedBy||!str(a.independentApprovalRef)||!sha(a.approvalDigest))add('DISPOSITION_NOT_INDEPENDENT',f.findingId);
  if(!date(a.dispositionAt)||Date.parse(a.dispositionAt)<Date.parse(f.detectedAt)||Date.parse(a.dispositionAt)>now)add('DISPOSITION_TIMESTAMP_INVALID',f.findingId);
  if(now>dueDisposition&&(!date(a.dispositionAt)||Date.parse(a.dispositionAt)>dueDisposition)&&a.escalated!==true)add('OVERDUE_DISPOSITION_ESCALATION_MISSING',f.findingId);
  if(a.disposition==='REMEDIATE'&&(a.closed!==true||!str(a.remediationRef)||!sha(a.remediationDigest)||a.effectivenessVerified!==true||!str(a.verifier)||a.verifier===f.ownerId||a.verifier===a.assessedBy||!str(a.verificationRef)||!sha(a.verificationDigest)))add('REMEDIATION_CLOSURE_NOT_INDEPENDENTLY_PROVEN',f.findingId);
  if(a.disposition==='ACCEPT_RISK'&&(!str(a.riskOwner)||a.riskOwner===f.ownerId||!str(a.riskAcceptanceRef)||!sha(a.riskAcceptanceDigest)||!date(a.riskAcceptanceExpiresAt)||Date.parse(a.riskAcceptanceExpiresAt)<now))add('RISK_ACCEPTANCE_INVALID_OR_EXPIRED',f.findingId);
  if(a.disposition==='FALSE_POSITIVE'&&(!str(a.falsePositiveRationale)||!str(a.falsePositiveReviewer)||a.falsePositiveReviewer===f.ownerId||!str(a.falsePositiveEvidenceRef)||!sha(a.falsePositiveDigest)))add('FALSE_POSITIVE_NOT_INDEPENDENTLY_SUPPORTED',f.findingId);
 }
 for(const a of actions.items)if(obj(a)&&!fids.has(a.findingId))add('ORPHAN_FINDING_ACTION',a.actionId);
 if(findings.missingCount!==0||severityPolicy.missingCount!==0||actions.missingCount!==0||findings.mutated!==false||severityPolicy.mutated!==false||actions.mutated!==false)add('INVENTORY_COMPLETENESS_OR_READ_ONLY_ATTESTATION_FAILED','Missing counts must be zero and all registers explicitly read-only.');
 return {status:errors.length?FAIL:PASS,errors,summary:{findings:fids.size,severityPolicies:pids.size,actions:aids.size,readOnly:true,auditTime:new Date(now).toISOString()}};
}
function selfTest(){
 const now=Date.parse('2027-01-01T12:00:00Z'),base={findings:{schemaVersion:1,missingCount:0,mutated:false,items:[{findingId:'F1',title:'control gap',severity:'HIGH',ownerId:'owner-1',sourceRef:'audit/F1',evidenceDigest:'a'.repeat(64),detectedAt:'2027-01-01T08:00:00Z',acknowledgedAt:'2027-01-01T08:30:00Z',escalated:false}]},severityPolicy:{schemaVersion:1,missingCount:0,mutated:false,items:[{severity:'HIGH',acknowledgementHours:2,dispositionHours:2,escalationRoute:'governance-director',policyDigest:'b'.repeat(64)}]},actions:{schemaVersion:1,missingCount:0,mutated:false,items:[{actionId:'A1',findingId:'F1',disposition:'REMEDIATE',assessedBy:'assessor',approvedBy:'approver',independentApprovalRef:'approval/F1',approvalDigest:'c'.repeat(64),dispositionAt:'2027-01-01T09:00:00Z',closed:true,remediationRef:'fix/F1',remediationDigest:'d'.repeat(64),effectivenessVerified:true,verifier:'reviewer',verificationRef:'verify/F1',verificationDigest:'e'.repeat(64)}]}};
 const cases=[['valid',x=>x.status===PASS,base],['missing severity policy',x=>x.errors.some(e=>e.code==='SEVERITY_POLICY_MISSING'),{...base,findings:{...base.findings,items:base.findings.items.map(f=>({...f,severity:'UNKNOWN'}))}}],['owner self approval',x=>x.errors.some(e=>e.code==='DISPOSITION_NOT_INDEPENDENT'),{...base,actions:{...base.actions,items:base.actions.items.map(a=>({...a,approvedBy:'owner-1'}))}}],['late un-escalated acknowledgement',x=>x.errors.some(e=>e.code==='FINDING_ACKNOWLEDGEMENT_OVERDUE'),{...base,findings:{...base.findings,items:base.findings.items.map(f=>({...f,acknowledgedAt:'2027-01-01T11:00:00Z'}))}}],['missing overdue escalation',x=>x.errors.some(e=>e.code==='OVERDUE_DISPOSITION_ESCALATION_MISSING'),{...base,actions:{...base.actions,items:base.actions.items.map(a=>({...a,dispositionAt:'2027-01-01T11:00:00Z',escalated:false}))}}],['unverified closure',x=>x.errors.some(e=>e.code==='REMEDIATION_CLOSURE_NOT_INDEPENDENTLY_PROVEN'),{...base,actions:{...base.actions,items:base.actions.items.map(a=>({...a,effectivenessVerified:false}))}}],['expired risk acceptance',x=>x.errors.some(e=>e.code==='RISK_ACCEPTANCE_INVALID_OR_EXPIRED'),{...base,actions:{...base.actions,items:base.actions.items.map(a=>({...a,disposition:'ACCEPT_RISK',riskOwner:'risk-owner',riskAcceptanceRef:'risk/F1',riskAcceptanceDigest:'f'.repeat(64),riskAcceptanceExpiresAt:'2026-12-31T00:00:00Z'}))}}]];
 let failed=0;for(const [name,check,input]of cases){const ok=check(evaluate({...input,now}));process.stdout.write((ok?'PASS ':'FAIL ')+name+'\\n');if(!ok)failed++;}process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\\n':'SELF_TEST_PASS\\n');return failed?1:0;
}
const args=process.argv.slice(2),arg=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
if(args.includes('--self-test'))process.exitCode=selfTest();
else{const fp=arg('findings'),pp=arg('severity-policy'),ap=arg('actions'),out=arg('out');if(!fp||!pp||!ap||!out){process.stderr.write('Usage: --findings <json> --severity-policy <json> --actions <json> --out <report.json>\\n');process.exitCode=2;}else try{for(const p of [fp,pp,ap,out])if(!inside(p))throw Error('Path escapes repository');const report=evaluate({findings:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,fp),'utf8')),severityPolicy:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,pp),'utf8')),actions:JSON.parse(fsSync.readFileSync(path.resolve(ROOT,ap),'utf8'))});fsSync.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\\n');process.stdout.write(report.status+'\\n');process.exitCode=report.status===PASS?0:1;}catch(e){process.stderr.write(e.message+'\\n');process.exitCode=2;}}

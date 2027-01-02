#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2);
const args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const txt=v=>typeof v==='string'&&v.trim().length>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const statusAuthoritySafe=p=>{const a=obj(p.authority);return a.auditOnly===true&&a.runtimeMutationAllowed===false&&a.productionWritten===false&&a.notificationsSent===false;};
export function evaluate({integrityRegister,observedReports={},now=Date.now()}){
 const r=obj(integrityRegister),reports=arr(r.reports),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('integrity_register_is_current_and_read_only',r.schemaVersion===1&&txt(r.registerId)&&r.readOnlyAttested===true&&Number.isFinite(Date.parse(r.reviewedAt))&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000,{registerId:r.registerId??null,reviewedAt:r.reviewedAt??null});
 add('report_manifest_contains_unique_phase_ids',reports.length>=2&&reports.every(x=>Number.isInteger(obj(x).phase)&&obj(x).phase>=1&&txt(obj(x).reportRef)&&txt(obj(x).expectedStatus)&&txt(obj(x).countField)&&Number.isInteger(obj(x).expectedCount)&&obj(x).expectedCount>=0)&&new Set(reports.map(x=>obj(x).phase)).size===reports.length,{reports:reports.length});
 const ordered=[...reports].sort((a,b)=>obj(a).phase-obj(b).phase);
 add('phase_sequence_is_contiguous',ordered.every((x,i)=>i===0||obj(x).phase===obj(ordered[i-1]).phase+1),{phases:ordered.map(x=>obj(x).phase)});
 for(const raw of ordered){
  const x=obj(raw),key=String(x.phase),p=obj(observedReports[key]);
  add('phase_'+key+'_report_digest_matches',sha(x.reportSha256)&&sha(p.sha256)&&x.reportSha256===p.sha256,{phase:x.phase,registered:x.reportSha256??null,observed:p.sha256??null});
  add('phase_'+key+'_status_and_findings_match_contract',p.status===x.expectedStatus&&Array.isArray(p.findings)&&p.findings.length===0,{phase:x.phase,expected:x.expectedStatus,actual:p.status??null,findings:arr(p.findings).length});
  add('phase_'+key+'_count_reconciles',Number.isInteger(p[x.countField])&&p[x.countField]===x.expectedCount,{phase:x.phase,countField:x.countField,expected:x.expectedCount,actual:p[x.countField]??null});
  add('phase_'+key+'_authority_is_read_only',statusAuthoritySafe(p),{phase:x.phase,authority:obj(p.authority)});
 }
 add('adjacent_phase_digest_links_are_exact',ordered.every((x,i)=>i===0||(obj(x).predecessorPhase===obj(ordered[i-1]).phase&&obj(x).predecessorReportSha256===obj(ordered[i-1]).reportSha256)),{phases:ordered.map(x=>({phase:obj(x).phase,predecessorPhase:obj(x).predecessorPhase??null}))});
 add('register_attests_no_cross_phase_mutation',r.crossPhaseMutation===false&&r.runtimeMutation===false&&r.productionWrite===false&&r.notificationsSent===false&&r.recordsChanged===false,{crossPhaseMutation:r.crossPhaseMutation??null,runtimeMutation:r.runtimeMutation??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_CROSS_PHASE_INTEGRITY_VERIFIED_READ_ONLY':'GOVERNANCE_CROSS_PHASE_INTEGRITY_BLOCKED',generatedAt:new Date(now).toISOString(),registerId:r.registerId??null,phasesChecked:reports.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,runtimeMutationAllowed:false,productionWritten:false,notificationsSent:false,recordsMutated:false}};
}
async function selfTest(){
 const now=Date.now(),statuses={192:'GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY',193:'GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_VERIFIED_READ_ONLY'};
 const reports=[{phase:192,reportRef:'phase192.json',reportSha256:'a'.repeat(64),expectedStatus:statuses[192],countField:'closureItemsChecked',expectedCount:2},{phase:193,reportRef:'phase193.json',reportSha256:'b'.repeat(64),expectedStatus:statuses[193],countField:'lessonsChecked',expectedCount:2,predecessorPhase:192,predecessorReportSha256:'a'.repeat(64)}];
 const observedReports={'192':{sha256:'a'.repeat(64),status:statuses[192],findings:[],closureItemsChecked:2,authority:{auditOnly:true,runtimeMutationAllowed:false,productionWritten:false,notificationsSent:false}},'193':{sha256:'b'.repeat(64),status:statuses[193],findings:[],lessonsChecked:2,authority:{auditOnly:true,runtimeMutationAllowed:false,productionWritten:false,notificationsSent:false}}};
 const r={schemaVersion:1,registerId:'INTEGRITY-194',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,reports,crossPhaseMutation:false,runtimeMutation:false,productionWrite:false,notificationsSent:false,recordsChanged:false};
 const base={integrityRegister:r,observedReports,now},good=evaluate(base);
 const bad=[
  evaluate({...base,observedReports:{...observedReports,'193':{...observedReports['193'],sha256:'0'.repeat(64)}}}),
  evaluate({...base,observedReports:{...observedReports,'192':{...observedReports['192'],findings:[{check:'bad'}]}}}),
  evaluate({...base,integrityRegister:{...r,reports:[reports[0],{...reports[1],predecessorReportSha256:'c'.repeat(64)}]}}),
  evaluate({...base,observedReports:{...observedReports,'193':{...observedReports['193'],lessonsChecked:1}}}),
  evaluate({...base,observedReports:{...observedReports,'192':{...observedReports['192'],authority:{auditOnly:true,runtimeMutationAllowed:true,productionWritten:false,notificationsSent:false}}}}),
  evaluate({...base,integrityRegister:{...r,crossPhaseMutation:true}})
 ];
 const pass=good.status==='GOVERNANCE_CROSS_PHASE_INTEGRITY_VERIFIED_READ_ONLY'&&bad.every(x=>x.status==='GOVERNANCE_CROSS_PHASE_INTEGRITY_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:bad.map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.integrityRegister||!args.out){console.error('Usage: node scripts/phase194-governance-cross-phase-integrity-audit.mjs --integrityRegister <register.json> --out <report.json>');process.exitCode=2;return;}
 const registerPath=path.resolve(ROOT,String(args.integrityRegister)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,registerPath)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const integrityRegister=await read(registerPath),observedReports={};
 for(const entry of arr(integrityRegister.reports)){
  const x=obj(entry),file=path.resolve(ROOT,String(x.reportRef??''));
  if(!inside(ROOT,file))throw new Error('report_path_outside_repository');
  const bytes=await fs.readFile(file),p=JSON.parse(bytes.toString('utf8'));
  observedReports[String(x.phase)]={...p,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
 }
 const report=evaluate({integrityRegister,observedReports});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_CROSS_PHASE_INTEGRITY_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_CROSS_PHASE_INTEGRITY_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

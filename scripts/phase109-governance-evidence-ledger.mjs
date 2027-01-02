#!/usr/bin/env node
/** Phase109: reconcile the Phase103-108 governance evidence ledger. Read-only; no release or execution authority. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
const SAFE_GROUPS=[['executionAuthorized','recoveryExecutionAuthorized'],['executionEnabled'],['executionInvoked'],['archiveMutated','archiveMutationPerformed','archiveMutationRequested'],['productionWritten','productionWritePerformed','productionWriteRequested'],['runtimeMutationAllowed','runtimeMutationPerformed','runtimeMutationRequested']];
function evaluate({entries,now=Date.now()}){
 const list=arr(entries),findings=[],seenPhases=new Set(),seenHashes=new Set(),seenPaths=new Set(),byPhase=new Map();
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 const ordered=list.map(x=>Number(x?.phase));
 add('complete_ordered_phase_103_to_108_sequence',ordered.length===6&&ordered.every((v,i)=>v===103+i),{phases:ordered});
 for(let i=0;i<list.length;i++){
  const e=obj(list[i]),p=Number(e.phase),r=obj(e.report),a=obj(r.authority),source=obj(r.sourceHashes),problems=[];
  const uniquePhase=Number.isInteger(p)&&!seenPhases.has(p),uniqueHash=hash(e.sha256)&&!seenHashes.has(e.sha256),uniquePath=text(e.reportPath)&&!seenPaths.has(e.reportPath);
  if(!uniquePhase)problems.push('duplicate_or_invalid_phase');if(!uniqueHash)problems.push('duplicate_or_invalid_report_hash');if(!uniquePath)problems.push('duplicate_or_invalid_report_path');
  if(uniquePhase)seenPhases.add(p);if(uniqueHash)seenHashes.add(e.sha256);if(uniquePath)seenPaths.add(e.reportPath);
  if(Number.isInteger(p))byPhase.set(p,e);
  if(!hash(e.sha256))problems.push('invalid_report_hash');
  if(!text(e.expectedStatus)||r.status!==e.expectedStatus)problems.push('status_mismatch');
  if(!Array.isArray(r.findings)||r.findings.length!==0||r.summary?.failed!==0)problems.push('report_not_clean');
  if(!Object.keys(a).length)problems.push('missing_authority_block');
  for(const group of SAFE_GROUPS){const present=group.filter(k=>Object.prototype.hasOwnProperty.call(a,k));if(present.length===0||present.some(k=>a[k]!==false))problems.push('missing_or_unsafe_'+group[0]);}
  const parents=obj(e.parents);
  if(p===103&&Object.keys(parents).length!==0)problems.push('unexpected_internal_parent_for_phase103');
  if(p>103){
   const immediate=p-1,hasImmediate=Object.values(parents).some(v=>Number(v)===immediate);
   if(!hasImmediate)problems.push('immediate_predecessor_link_missing');
  }
  for(const [field,parentPhase] of Object.entries(parents)){
   const parent=byPhase.get(Number(parentPhase));
   if(!parent||Number(parentPhase)>=p)problems.push('parent_phase_missing_or_not_prior:'+field);
   else if(source[field]!==parent.sha256)problems.push('parent_hash_mismatch:'+field);
  }
  if(problems.length)findings.push({check:'phase_report_integrity',phase:p,problems});
 }
 add('all_parent_references_resolve',list.every(e=>Object.entries(obj(e.parents)).every(([field,parent])=>{const p=byPhase.get(Number(parent));return !!p&&obj(e.report.sourceHashes)[field]===p.sha256;})),{phaseCount:list.length});
 const packageIds=list.map(e=>e.report?.packageId).filter(text),packageSet=new Set(packageIds);
 add('package_identity_consistent_when_present',packageSet.size<=1,{distinctPackageIds:[...packageSet]});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'GOVERNANCE_EVIDENCE_LEDGER_RECONCILED':'GOVERNANCE_EVIDENCE_LEDGER_BLOCKED',generatedAt:new Date(now).toISOString(),phaseRange:{first:103,last:108,count:list.length},entries:list.map(e=>({phase:e.phase,reportPath:e.reportPath,reportSha256:e.sha256,status:e.report?.status??null,parentLinks:obj(e.parents)})),packageId:packageIds[0]??null,findings,summary:{failed:findings.length},authority:{evidenceLedgerAuditOnly:true,recoveryExecutionAuthorized:false,recoveryExecutedByVerifier:false,executionEnabled:false,executionInvoked:false,archiveMutated:false,productionWritten:false,runtimeMutationAllowed:false,manualSeparateAuthorizationAndExecutionRequired:true}};
}
async function selfTest(){
 const phases=[103,104,105,106,107,108],reports=phases.map((phase,i)=>({status:'PASS_'+phase,packageId:'pkg-ledger-1',sourceHashes:{},findings:[],summary:{failed:0},authority:{recoveryExecutionAuthorized:false,executionEnabled:false,executionInvoked:false,archiveMutated:false,productionWritten:false,runtimeMutationAllowed:false}})),hashes=phases.map((_,i)=>String(i+1).padStart(64,'0'));
 const parents=[{}, {phase103Sha256:103},{phase104ReportSha256:104},{phase104ReportSha256:104,phase105ReportSha256:105},{phase106ReadinessReportSha256:106},{phase107ReportSha256:107}];
 for(let i=1;i<phases.length;i++)for(const [field,parent] of Object.entries(parents[i]))reports[i].sourceHashes[field]=hashes[phases.indexOf(parent)];
 const entries=phases.map((phase,i)=>({phase,reportPath:'fixtures/phase'+phase+'.json',expectedStatus:'PASS_'+phase,sha256:hashes[i],parents:parents[i],report:reports[i]}));
 const good=evaluate({entries}),brokenLink=evaluate({entries:entries.map((e,i)=>i===4?{...e,report:{...e.report,sourceHashes:{...e.report.sourceHashes,phase106ReadinessReportSha256:'f'.repeat(64)}}}:e)}),duplicate=evaluate({entries:entries.map((e,i)=>i===5?{...e,sha256:hashes[0]}:e)}),missing=evaluate({entries:entries.slice(0,5)}),unsafe=evaluate({entries:entries.map((e,i)=>i===2?{...e,report:{...e.report,authority:{...e.report.authority,productionWritten:true}}}:e)}),wrongStatus=evaluate({entries:entries.map((e,i)=>i===3?{...e,expectedStatus:'WRONG'}:e)}),packageMismatch=evaluate({entries:entries.map((e,i)=>i===4?{...e,report:{...e.report,packageId:'other-package'}}:e)});
 const pass=good.status==='GOVERNANCE_EVIDENCE_LEDGER_RECONCILED'&&[brokenLink,duplicate,missing,unsafe,wrongStatus,packageMismatch].every(x=>x.status==='GOVERNANCE_EVIDENCE_LEDGER_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,brokenParentLink:brokenLink.status,duplicateHash:duplicate.status,missingPhase:missing.status,unsafeAuthority:unsafe.status,wrongStatus:wrongStatus.status,packageMismatch:packageMismatch.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.manifest||!args.out){console.error('Usage: node scripts/phase109-governance-evidence-ledger.mjs --manifest artifacts/phase109/evidence-ledger-manifest.json --out artifacts/phase109/evidence-ledger-report.json');process.exitCode=2;return;}
 const manifestPath=file(String(args.manifest)),manifest=await read(manifestPath),specs=arr(manifest.entries),entries=[];
 for(const spec of specs){const reportPath=file(String(spec.reportPath)),bytes=await fs.readFile(reportPath),report=JSON.parse(bytes.toString('utf8'));entries.push({...spec,reportPath:spec.reportPath,sha256:sha(bytes),report});}
 const report=evaluate({entries}),out=file(String(args.out));await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_EVIDENCE_LEDGER_RECONCILED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'GOVERNANCE_EVIDENCE_LEDGER_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

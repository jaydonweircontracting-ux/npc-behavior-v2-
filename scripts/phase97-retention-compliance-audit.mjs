#!/usr/bin/env node
/** Phase97: evaluate retention compliance and independently authorized exception resolutions. No archive mutations. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase96,exceptions,resolutions,authorization,hashes,now=Date.now()}){
 const p=obj(phase96),register=obj(exceptions),items=arr(register.exceptions),ledger=obj(resolutions),decisions=arr(ledger.resolutions),a=obj(authorization),findings=[],ids=new Set(),resolved=new Set();
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('phase96_review_ready',p.status==='RETENTION_EXCEPTION_REVIEW_READY'&&hash(hashes.phase96)&&arr(p.findings).length===0&&p.summary?.failed===0&&p.authority?.exceptionApproved===false&&p.authority?.archiveMutated===false,{status:p.status??null,failed:p.summary?.failed??null});
 add('register_and_resolution_chain',hash(hashes.exceptions)&&hash(hashes.resolutions)&&ledger.phase96ReportSha256===hashes.phase96&&ledger.exceptionRegisterSha256===hashes.exceptions&&register.archiveId===p.archiveId&&ledger.archiveId===p.archiveId,{archiveId:ledger.archiveId??null,phase96Matches:ledger.phase96ReportSha256===hashes.phase96,registerMatches:ledger.exceptionRegisterSha256===hashes.exceptions});
 for(let i=0;i<items.length;i++){
  const e=obj(items[i]),due=Date.parse(e.reviewDueAt),valid=text(e.exceptionId)&&!ids.has(e.exceptionId)&&text(e.reason)&&text(e.owner)&&Number.isFinite(due)&&due>now&&e.deletionRequested===false&&e.replacementRequested===false;
  if(!valid)findings.push({check:'exception_still_compliant',index:i,exceptionId:e.exceptionId??null,reviewDueAt:e.reviewDueAt??null});
  if(text(e.exceptionId))ids.add(e.exceptionId);
 }
 for(let i=0;i<decisions.length;i++){
  const r=obj(decisions[i]),valid=text(r.exceptionId)&&!resolved.has(r.exceptionId)&&ids.has(r.exceptionId)&&['RETAIN_UNCHANGED','EXTEND_RETENTION','CLOSE_NO_DELETION'].includes(r.outcome)&&text(r.rationale)&&text(r.resolutionEvidence)&&hash(r.evidenceSha256)&&text(r.resolvedBy)&&Number.isFinite(Date.parse(r.resolvedAt))&&Date.parse(r.resolvedAt)<=now&&r.deletionAuthorized===false&&r.replacementAuthorized===false;
  if(!valid)findings.push({check:'exception_resolution_evidence',index:i,exceptionId:r.exceptionId??null});
  if(text(r.exceptionId))resolved.add(r.exceptionId);
 }
 add('all_exceptions_have_one_resolution',decisions.length===items.length&&items.every(e=>resolved.has(e?.exceptionId))&&resolved.size===items.length,{exceptionCount:items.length,resolutionCount:decisions.length,unresolved:items.filter(e=>!resolved.has(e?.exceptionId)).map(e=>e?.exceptionId??null)});
 add('resolution_register_complete',ledger.complete===true&&ledger.unexplainedCount===0&&ledger.duplicateCount===0,{complete:ledger.complete===true,unexplainedCount:ledger.unexplainedCount??null,duplicateCount:ledger.duplicateCount??null});
 const authOk=a.decision==='AUTHORIZE_RETENTION_RESOLUTION'&&a.authorized===true&&a.scope==='RETENTION_RESOLUTION'&&text(a.approver)&&a.approver!==register.owner&&a.phase96Sha256===hashes.phase96&&a.exceptionsSha256===hashes.exceptions&&a.resolutionsSha256===hashes.resolutions&&a.archiveId===register.archiveId&&hash(a.attestationSha256);
 add('independent_resolution_authorization',authOk,{decision:a.decision??null,approver:a.approver??null,independentFromRegisterOwner:a.approver!==register.owner});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('resolution_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RETENTION_COMPLIANCE_CONFIRMED':'RETENTION_COMPLIANCE_REJECTED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase96Sha256:hashes.phase96,exceptionRegisterSha256:hashes.exceptions,resolutionLedgerSha256:hashes.resolutions,authorizationSha256:hashes.authorization},archiveId:register.archiveId??null,exceptionCount:items.length,resolutionCount:decisions.length,findings,summary:{failed:findings.length,unresolved:items.filter(e=>!resolved.has(e?.exceptionId)).length},authority:{complianceAuditOnly:true,exceptionsApprovedByAuditor:false,artifactsDeleted:false,artifactsReplaced:false,archiveMutated:false,retentionEnforced:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),hashes={phase96:'a'.repeat(64),exceptions:'b'.repeat(64),resolutions:'c'.repeat(64),authorization:'d'.repeat(64)},phase96={status:'RETENTION_EXCEPTION_REVIEW_READY',archiveId:'archive-1',findings:[],summary:{failed:0},authority:{exceptionApproved:false,archiveMutated:false}};
 const exceptions={archiveId:'archive-1',owner:'archive-owner',exceptions:[{exceptionId:'ex-1',reason:'Records migration hold',owner:'archive-owner',reviewDueAt:new Date(now+86400000).toISOString(),deletionRequested:false,replacementRequested:false}]};
 const resolutions={phase96ReportSha256:hashes.phase96,exceptionRegisterSha256:hashes.exceptions,archiveId:'archive-1',complete:true,unexplainedCount:0,duplicateCount:0,resolutions:[{exceptionId:'ex-1',outcome:'RETAIN_UNCHANGED',rationale:'Retention remains required',resolutionEvidence:'Signed records review',evidenceSha256:'e'.repeat(64),resolvedBy:'records-reviewer',resolvedAt:new Date(now-30000).toISOString(),deletionAuthorized:false,replacementAuthorized:false}]};
 const authorization={decision:'AUTHORIZE_RETENTION_RESOLUTION',authorized:true,scope:'RETENTION_RESOLUTION',approver:'independent-approver',phase96Sha256:hashes.phase96,exceptionsSha256:hashes.exceptions,resolutionsSha256:hashes.resolutions,archiveId:'archive-1',attestationSha256:'f'.repeat(64),authorizedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 const input={phase96,exceptions,resolutions,authorization,hashes,now},good=evaluate(input),missing=evaluate({...input,resolutions:{...resolutions,resolutions:[]}}),expired=evaluate({...input,exceptions:{...exceptions,exceptions:exceptions.exceptions.map(e=>({...e,reviewDueAt:new Date(now-1000).toISOString()}))}}),tamper=evaluate({...input,resolutions:{...resolutions,exceptionRegisterSha256:'0'.repeat(64)}}),unauthorized=evaluate({...input,authorization:{...authorization,approver:'archive-owner'}});
 const pass=good.status==='RETENTION_COMPLIANCE_CONFIRMED'&&[missing,expired,tamper,unauthorized].every(x=>x.status==='RETENTION_COMPLIANCE_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingResolution:missing.status,overdueException:expired.status,registerHashMismatch:tamper.status,nonIndependentApprover:unauthorized.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase96||!args.exceptions||!args.resolutions||!args.authorization||!args.out){console.error('Usage: node scripts/phase97-retention-compliance-audit.mjs --phase96 artifacts/phase96/exception-review.json --exceptions archive/retention-exceptions.json --resolutions archive/retention-resolutions.json --authorization artifacts/phase97/resolution-authorization.json --out artifacts/phase97/compliance-report.json');process.exitCode=2;return;}
 const paths={phase96:file(String(args.phase96)),exceptions:file(String(args.exceptions)),resolutions:file(String(args.resolutions)),authorization:file(String(args.authorization))};
 const [phase96,exceptions,resolutions,authorization]=await Promise.all([read(paths.phase96),read(paths.exceptions),read(paths.resolutions),read(paths.authorization)]);
 const hashes={phase96:sha(await fs.readFile(paths.phase96)),exceptions:sha(await fs.readFile(paths.exceptions)),resolutions:sha(await fs.readFile(paths.resolutions)),authorization:sha(await fs.readFile(paths.authorization))};
 const report=evaluate({phase96,exceptions,resolutions,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RETENTION_COMPLIANCE_CONFIRMED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RETENTION_COMPLIANCE_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

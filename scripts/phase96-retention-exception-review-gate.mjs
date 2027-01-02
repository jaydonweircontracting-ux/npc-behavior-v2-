#!/usr/bin/env node
/** Phase96: evaluate archive retention exceptions and separately authorized remediation proposals. No archive changes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase95,exceptions,authorization,hashes,now=Date.now()}){
 const p=obj(phase95),list=arr(obj(exceptions).exceptions),a=obj(authorization),findings=[],ids=new Set();
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 const p95ok=p.status==='ARCHIVE_CONTINUITY_CONFIRMED'&&hash(hashes.phase95)&&arr(p.findings).length===0&&p.summary?.failed===0&&p.authority?.archiveMutated===false&&p.authority?.runtimeMutationAllowed===false;
 add('phase95_continuity_confirmed',p95ok,{status:p.status??null,failed:p.summary?.failed??null});
 add('exception_register_bound_to_phase95',hash(hashes.exceptions)&&obj(exceptions).phase95ReportSha256===hashes.phase95&&text(obj(exceptions).archiveId)&&obj(exceptions).archiveId===p.currentArchiveId,{archiveId:obj(exceptions).archiveId??null,phase95HashMatches:obj(exceptions).phase95ReportSha256===hashes.phase95});
 for(let i=0;i<list.length;i++){
  const e=obj(list[i]),valid=text(e.exceptionId)&&!ids.has(e.exceptionId)&&text(e.reason)&&text(e.affectedArtifactRole)&&text(e.owner)&&text(e.reviewDueAt)&&Number.isFinite(Date.parse(e.reviewDueAt))&&Date.parse(e.reviewDueAt)>now&&['HOLD','REVIEW','RETAIN'].includes(e.disposition)&&e.deletionRequested===false&&e.replacementRequested===false;
  if(!valid)findings.push({check:'exception_record_valid',index:i,exceptionId:e.exceptionId??null});
  if(text(e.exceptionId))ids.add(e.exceptionId);
 }
 const authOk=a.decision==='AUTHORIZE_RETENTION_EXCEPTION_REVIEW'&&a.authorized===true&&a.scope==='RETENTION_EXCEPTION_REVIEW'&&text(a.approver)&&a.approver!==obj(exceptions).owner&&a.phase95Sha256===hashes.phase95&&a.exceptionsSha256===hashes.exceptions&&a.archiveId===obj(exceptions).archiveId&&hash(a.attestationSha256);
 add('independent_review_authorization',authOk,{decision:a.decision??null,approver:a.approver??null,independentFromRegisterOwner:a.approver!==obj(exceptions).owner});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 add('exception_register_complete',obj(exceptions).registerComplete===true&&obj(exceptions).unresolvedCount===list.length&&obj(exceptions).unexplainedCount===0,{declaredUnresolved:obj(exceptions).unresolvedCount??null,actual:list.length,unexplained:obj(exceptions).unexplainedCount??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RETENTION_EXCEPTION_REVIEW_READY':'RETENTION_EXCEPTION_REVIEW_BLOCKED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase95Sha256:hashes.phase95,exceptionsSha256:hashes.exceptions,authorizationSha256:hashes.authorization},archiveId:obj(exceptions).archiveId??null,exceptionCount:list.length,reviewApprover:a.approver??null,findings,summary:{failed:findings.length,exceptions:list.length},authority:{reviewReadinessOnly:true,exceptionApproved:false,artifactsDeleted:false,artifactsReplaced:false,archiveMutated:false,retentionEnforced:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),hashes={phase95:'a'.repeat(64),exceptions:'b'.repeat(64),authorization:'c'.repeat(64)},phase95={status:'ARCHIVE_CONTINUITY_CONFIRMED',currentArchiveId:'archive-1',findings:[],summary:{failed:0},authority:{archiveMutated:false,runtimeMutationAllowed:false}};
 const exceptions={phase95ReportSha256:hashes.phase95,archiveId:'archive-1',registerComplete:true,unresolvedCount:1,unexplainedCount:0,owner:'archive-owner',exceptions:[{exceptionId:'ex-1',reason:'Provider migration hold',affectedArtifactRole:'phase91-report',owner:'archive-owner',reviewDueAt:new Date(now+86400000).toISOString(),disposition:'HOLD',deletionRequested:false,replacementRequested:false}]};
 const authorization={decision:'AUTHORIZE_RETENTION_EXCEPTION_REVIEW',authorized:true,scope:'RETENTION_EXCEPTION_REVIEW',approver:'independent-reviewer',phase95Sha256:hashes.phase95,exceptionsSha256:hashes.exceptions,archiveId:'archive-1',attestationSha256:'d'.repeat(64),authorizedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 const input={phase95,exceptions,authorization,hashes,now},good=evaluate(input),badHash=evaluate({...input,exceptions:{...exceptions,phase95ReportSha256:'0'.repeat(64)}}),sameOwner=evaluate({...input,authorization:{...authorization,approver:'archive-owner'}}),expired=evaluate({...input,authorization:{...authorization,expiresAt:new Date(now-1000).toISOString()}}),deleteReq=evaluate({...input,exceptions:{...exceptions,exceptions:exceptions.exceptions.map(e=>({...e,deletionRequested:true}))}});
 const pass=good.status==='RETENTION_EXCEPTION_REVIEW_READY'&&[badHash,sameOwner,expired,deleteReq].every(x=>x.status==='RETENTION_EXCEPTION_REVIEW_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,hashMismatch:badHash.status,sameOwner:sameOwner.status,expiredAuthorization:expired.status,deletionRequest:deleteReq.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase95||!args.exceptions||!args.authorization||!args.out){console.error('Usage: node scripts/phase96-retention-exception-review-gate.mjs --phase95 artifacts/phase95/continuity-report.json --exceptions archive/retention-exceptions.json --authorization artifacts/phase96/review-authorization.json --out artifacts/phase96/exception-review.json');process.exitCode=2;return;}
 const paths={phase95:file(String(args.phase95)),exceptions:file(String(args.exceptions)),authorization:file(String(args.authorization))};
 const [phase95,exceptions,authorization]=await Promise.all([read(paths.phase95),read(paths.exceptions),read(paths.authorization)]);
 const hashes={phase95:sha(await fs.readFile(paths.phase95)),exceptions:sha(await fs.readFile(paths.exceptions)),authorization:sha(await fs.readFile(paths.authorization))};
 const report=evaluate({phase95,exceptions,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RETENTION_EXCEPTION_REVIEW_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RETENTION_EXCEPTION_REVIEW_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

#!/usr/bin/env node
/** Phase100: gate recovery readiness on Phase99 restore-drill evidence and independent operational attestation. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase99,attestation,authorization,hashes,now=Date.now()}){
 const p=obj(phase99),a=obj(attestation),z=obj(authorization),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('restore_drill_verified',p.status==='ARCHIVE_RESTORE_DRILL_VERIFIED'&&hash(hashes.phase99)&&arr(p.findings).length===0&&p.summary?.failed===0&&p.authority?.archiveMutated===false&&p.authority?.productionWritten===false&&p.authority?.runtimeMutationAllowed===false,{status:p.status??null,failed:p.summary?.failed??null});
 add('readiness_attestation_bound_to_restore_evidence',hash(hashes.attestation)&&a.phase99ReportSha256===hashes.phase99&&text(a.archiveId)&&a.archiveId===p.archiveId&&text(a.drillId)&&a.drillId===p.drillId&&text(a.targetEnvironment)&&a.targetEnvironment==='isolated-staging',{archiveId:a.archiveId??null,drillId:a.drillId??null,phase99Matches:a.phase99ReportSha256===hashes.phase99});
 const required=['restore-procedure-reviewed','recovery-owner-identified','recovery-contacts-current','restore-dependencies-available','recovery-objectives-documented'],checks=arr(a.checks),seen=new Set();
 for(let i=0;i<checks.length;i++){const x=obj(checks[i]),valid=text(x.checkId)&&required.includes(x.checkId)&&!seen.has(x.checkId)&&x.reviewed===true&&x.pass===true&&text(x.evidenceReference)&&hash(x.evidenceSha256)&&Number.isFinite(Date.parse(x.reviewedAt))&&Date.parse(x.reviewedAt)<=now;if(!valid)findings.push({check:'readiness_control_evidence',index:i,checkId:x.checkId??null});if(text(x.checkId))seen.add(x.checkId);}
 add('all_readiness_controls_present',checks.length===required.length&&required.every(x=>seen.has(x)),{required,observed:[...seen]});
 const owner=a.recoveryOwner,operator=p.operator;
 add('recovery_owner_independent',text(owner)&&owner!==operator&&text(a.recoveryContact)&&text(a.recoveryObjective)&&text(a.rto)&&text(a.rpo),{recoveryOwner:owner??null,independentFromDrillOperator:owner!==operator});
 const authOk=z.decision==='AUTHORIZE_RECOVERY_READINESS_ACCEPTANCE'&&z.authorized===true&&z.scope==='RECOVERY_READINESS_ACCEPTANCE'&&text(z.approver)&&z.approver!==owner&&z.approver!==operator&&z.phase99Sha256===hashes.phase99&&z.attestationSha256===hashes.attestation&&z.archiveId===p.archiveId&&hash(z.authorizationSha256);
 add('independent_readiness_acceptance_authorization',authOk,{decision:z.decision??null,approver:z.approver??null,independentFromOwner:z.approver!==owner,independentFromOperator:z.approver!==operator});
 const issued=Date.parse(z.authorizedAt),expires=Date.parse(z.expiresAt);
 add('readiness_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:z.authorizedAt??null,expiresAt:z.expiresAt??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'RECOVERY_READINESS_CONFIRMED':'RECOVERY_READINESS_REJECTED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase99Sha256:hashes.phase99,readinessAttestationSha256:hashes.attestation,authorizationSha256:hashes.authorization},archiveId:p.archiveId??null,drillId:p.drillId??null,recoveryOwner:owner??null,findings,summary:{failed:findings.length,requiredControls:required.length},authority:{readinessEvidenceAuditOnly:true,recoveryExecutionAuthorized:false,restoreExecutedByVerifier:false,archiveMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),h={phase99:'a'.repeat(64),attestation:'b'.repeat(64),authorization:'c'.repeat(64)},phase99={status:'ARCHIVE_RESTORE_DRILL_VERIFIED',archiveId:'archive-1',drillId:'drill-1',operator:'restore-operator',findings:[],summary:{failed:0},authority:{archiveMutated:false,productionWritten:false,runtimeMutationAllowed:false}},required=['restore-procedure-reviewed','recovery-owner-identified','recovery-contacts-current','restore-dependencies-available','recovery-objectives-documented'],attestation={phase99ReportSha256:h.phase99,archiveId:'archive-1',drillId:'drill-1',targetEnvironment:'isolated-staging',recoveryOwner:'recovery-owner',recoveryContact:'on-call roster v4',recoveryObjective:'Restore service in tested staging',rto:'4h',rpo:'24h',checks:required.map((checkId,i)=>({checkId,reviewed:true,pass:true,evidenceReference:'readiness-'+i,evidenceSha256:String(i+1).repeat(64),reviewedAt:new Date(now-30000).toISOString()}))},authorization={decision:'AUTHORIZE_RECOVERY_READINESS_ACCEPTANCE',authorized:true,scope:'RECOVERY_READINESS_ACCEPTANCE',approver:'independent-approver',phase99Sha256:h.phase99,attestationSha256:h.attestation,archiveId:'archive-1',authorizationSha256:'d'.repeat(64),authorizedAt:new Date(now-20000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 const input={phase99,attestation,authorization,hashes:h,now},good=evaluate(input),missing=evaluate({...input,attestation:{...attestation,checks:attestation.checks.slice(1)}}),stale=evaluate({...input,phase99:{...phase99,status:'ARCHIVE_RESTORE_DRILL_REJECTED'}}),sameOwner=evaluate({...input,authorization:{...authorization,approver:'recovery-owner'}}),expired=evaluate({...input,authorization:{...authorization,expiresAt:new Date(now-1000).toISOString()}});
 const pass=good.status==='RECOVERY_READINESS_CONFIRMED'&&[missing,stale,sameOwner,expired].every(x=>x.status==='RECOVERY_READINESS_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingControl:missing.status,failedRestoreEvidence:stale.status,nonIndependentApprover:sameOwner.status,expiredAuthorization:expired.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase99||!args.attestation||!args.authorization||!args.out){console.error('Usage: node scripts/phase100-recovery-readiness-gate.mjs --phase99 artifacts/phase99/restore-drill-report.json --attestation artifacts/phase100/readiness-attestation.json --authorization artifacts/phase100/readiness-authorization.json --out artifacts/phase100/readiness-report.json');process.exitCode=2;return;}
 const paths={phase99:file(String(args.phase99)),attestation:file(String(args.attestation)),authorization:file(String(args.authorization))};
 const [phase99,attestation,authorization]=await Promise.all([read(paths.phase99),read(paths.attestation),read(paths.authorization)]);
 const hashes={phase99:sha(await fs.readFile(paths.phase99)),attestation:sha(await fs.readFile(paths.attestation)),authorization:sha(await fs.readFile(paths.authorization))},report=evaluate({phase99,attestation,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='RECOVERY_READINESS_CONFIRMED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'RECOVERY_READINESS_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

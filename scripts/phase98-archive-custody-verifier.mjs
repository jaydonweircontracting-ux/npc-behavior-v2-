#!/usr/bin/env node
/** Phase98: verify independent archive custody and retention-control attestations. Read-only evidence evaluation. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase97,custody,authorization,hashes,now=Date.now()}){
 const p=obj(phase97),c=obj(custody),a=obj(authorization),findings=[],controls=arr(c.controls),seen=new Set();
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('retention_compliance_confirmed',p.status==='RETENTION_COMPLIANCE_CONFIRMED'&&hash(hashes.phase97)&&arr(p.findings).length===0&&p.summary?.failed===0&&p.authority?.archiveMutated===false&&p.authority?.runtimeMutationAllowed===false,{status:p.status??null,failed:p.summary?.failed??null});
 add('custody_attestation_bound_to_phase97',hash(hashes.custody)&&c.phase97ReportSha256===hashes.phase97&&text(c.archiveId)&&c.archiveId===p.archiveId&&text(c.storageReference)&&text(c.custodian),{archiveId:c.archiveId??null,phase97Matches:c.phase97ReportSha256===hashes.phase97});
 const required=['immutable-storage','access-control','retention-lock','restore-verification'];
 for(let i=0;i<controls.length;i++){
  const x=obj(controls[i]),valid=text(x.controlId)&&!seen.has(x.controlId)&&required.includes(x.controlId)&&x.enabled===true&&x.tested===true&&x.pass===true&&text(x.evidenceReference)&&hash(x.evidenceSha256)&&Number.isFinite(Date.parse(x.observedAt))&&Date.parse(x.observedAt)<=now;
  if(!valid)findings.push({check:'custody_control_evidence',index:i,controlId:x.controlId??null});
  if(text(x.controlId))seen.add(x.controlId);
 }
 add('required_custody_controls_present',required.every(x=>seen.has(x))&&controls.length===required.length,{required,observed:[...seen]});
 const validUntil=Date.parse(c.attestationValidUntil),observed=Date.parse(c.attestedAt);
 add('custody_attestation_current',Number.isFinite(validUntil)&&validUntil>now&&Number.isFinite(observed)&&observed<=now&&text(c.custodian)&&c.custodian!==c.archiveOwner&&text(c.archiveOwner),{attestedAt:c.attestedAt??null,validUntil:c.attestationValidUntil??null,independentCustodian:c.custodian!==c.archiveOwner});
 const authOk=a.decision==='AUTHORIZE_CUSTODY_ATTESTATION_REVIEW'&&a.authorized===true&&a.scope==='ARCHIVE_CUSTODY_REVIEW'&&text(a.approver)&&a.approver!==c.custodian&&a.phase97Sha256===hashes.phase97&&a.custodySha256===hashes.custody&&a.archiveId===c.archiveId&&hash(a.attestationSha256);
 add('independent_custody_review_authorization',authOk,{decision:a.decision??null,approver:a.approver??null,independentFromCustodian:a.approver!==c.custodian});
 const issued=Date.parse(a.authorizedAt),expires=Date.parse(a.expiresAt);
 add('custody_review_authorization_current',Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&expires>now&&expires-issued<=86400000,{authorizedAt:a.authorizedAt??null,expiresAt:a.expiresAt??null});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'ARCHIVE_CUSTODY_VERIFIED':'ARCHIVE_CUSTODY_REJECTED',generatedAt:new Date(now).toISOString(),sourceHashes:{phase97Sha256:hashes.phase97,custodyAttestationSha256:hashes.custody,authorizationSha256:hashes.authorization},archiveId:c.archiveId??null,storageReference:c.storageReference??null,custodian:c.custodian??null,archiveOwner:c.archiveOwner??null,verifiedControls:controls.filter(x=>x?.pass===true).length,findings,summary:{failed:findings.length,requiredControls:required},authority:{custodyEvidenceAuditOnly:true,storageConfigurationChanged:false,archiveMutated:false,retentionLockChanged:false,accessControlsChanged:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),hashes={phase97:'a'.repeat(64),custody:'b'.repeat(64),authorization:'c'.repeat(64)},phase97={status:'RETENTION_COMPLIANCE_CONFIRMED',archiveId:'archive-1',findings:[],summary:{failed:0},authority:{archiveMutated:false,runtimeMutationAllowed:false}},required=['immutable-storage','access-control','retention-lock','restore-verification'];
 const custody={phase97ReportSha256:hashes.phase97,archiveId:'archive-1',storageReference:'vault://archive-1',custodian:'custodian-a',archiveOwner:'archive-owner',attestedAt:new Date(now-60000).toISOString(),attestationValidUntil:new Date(now+86400000).toISOString(),controls:required.map((controlId,i)=>({controlId,enabled:true,tested:true,pass:true,evidenceReference:'evidence-'+i,evidenceSha256:String(i+1).repeat(64),observedAt:new Date(now-30000).toISOString()}))};
 const authorization={decision:'AUTHORIZE_CUSTODY_ATTESTATION_REVIEW',authorized:true,scope:'ARCHIVE_CUSTODY_REVIEW',approver:'independent-auditor',phase97Sha256:hashes.phase97,custodySha256:hashes.custody,archiveId:'archive-1',attestationSha256:'d'.repeat(64),authorizedAt:new Date(now-30000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 const input={phase97,custody,authorization,hashes,now},good=evaluate(input),missing=evaluate({...input,custody:{...custody,controls:custody.controls.slice(0,3)}}),expired=evaluate({...input,custody:{...custody,attestationValidUntil:new Date(now-1000).toISOString()}}),sameCustodian=evaluate({...input,authorization:{...authorization,approver:'custodian-a'}}),badControl=evaluate({...input,custody:{...custody,controls:custody.controls.map((x,i)=>i===0?{...x,pass:false}:x)}});
 const pass=good.status==='ARCHIVE_CUSTODY_VERIFIED'&&[missing,expired,sameCustodian,badControl].every(x=>x.status==='ARCHIVE_CUSTODY_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,missingControl:missing.status,expiredAttestation:expired.status,nonIndependentApprover:sameCustodian.status,failedControl:badControl.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase97||!args.custody||!args.authorization||!args.out){console.error('Usage: node scripts/phase98-archive-custody-verifier.mjs --phase97 artifacts/phase97/compliance-report.json --custody archive/custody-attestation.json --authorization artifacts/phase98/custody-authorization.json --out artifacts/phase98/custody-report.json');process.exitCode=2;return;}
 const paths={phase97:file(String(args.phase97)),custody:file(String(args.custody)),authorization:file(String(args.authorization))};
 const [phase97,custody,authorization]=await Promise.all([read(paths.phase97),read(paths.custody),read(paths.authorization)]);
 const hashes={phase97:sha(await fs.readFile(paths.phase97)),custody:sha(await fs.readFile(paths.custody)),authorization:sha(await fs.readFile(paths.authorization))};
 const report=evaluate({phase97,custody,authorization,hashes}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='ARCHIVE_CUSTODY_VERIFIED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'ARCHIVE_CUSTODY_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

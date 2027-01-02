#!/usr/bin/env node
/** Phase94: audit an existing evidence archive manifest and verify artifact integrity. Does not create archives. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],text=v=>typeof v==='string'&&v.trim().length>0,hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=v=>path.isAbsolute(v)?v:path.resolve(ROOT,v),read=async v=>JSON.parse(await fs.readFile(v,'utf8'));
function evaluate({phase93,manifest,files,phase93Sha256,manifestSha256,now=Date.now()}){
 const p=obj(phase93),m=obj(manifest),entries=arr(m.artifacts),required=['phase90-report','phase91-report','phase92-report','phase93-receipt'],seen=new Set(),roles=new Set(),findings=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('final_closure_receipt_ready',p.status==='FINAL_OPERATIONAL_CLOSURE_READY'&&hash(phase93Sha256)&&p.authority?.runtimeMutationAllowed===false&&arr(p.findings).length===0&&Object.values(obj(p.checks)).length>0&&Object.values(obj(p.checks)).every(x=>x?.pass===true)&&p.summary?.failed===0,{status:p.status??null,failed:p.summary?.failed??null});
 add('manifest_identity_and_binding',text(m.archiveId)&&m.closureReceiptSha256===phase93Sha256&&hash(manifestSha256),{archiveId:m.archiveId??null,closureReceiptHashMatches:m.closureReceiptSha256===phase93Sha256});
 for(let i=0;i<entries.length;i++){
  const e=obj(entries[i]),key=e.path,role=e.role,actual=obj(files)[key];
  const unique=text(key)&&!seen.has(key)&&text(role)&&!roles.has(role),integrity=actual&&hash(e.sha256)&&actual.sha256===e.sha256&&Number.isSafeInteger(e.sizeBytes)&&e.sizeBytes>=0&&actual.sizeBytes===e.sizeBytes;
  if(!unique||!integrity)findings.push({check:'archive_artifact_integrity',index:i,path:key??null,role:role??null,unique,integrity:Boolean(integrity)});
  if(text(key))seen.add(key);if(text(role))roles.add(role);
 }
 const missing=required.filter(x=>!roles.has(x));add('required_phase_reports_archived',entries.length>=required.length&&missing.length===0,{missing,artifactCount:entries.length});
 const created=Date.parse(m.createdAt),retention=Date.parse(m.retainUntil);
 add('retention_metadata_valid',Number.isFinite(created)&&Number.isFinite(retention)&&created<=now&&retention>now&&text(m.retentionPolicy)&&text(m.owner)&&text(m.storageReference),{createdAt:m.createdAt??null,retainUntil:m.retainUntil??null,retentionPolicy:m.retentionPolicy??null,owner:m.owner??null,storageReference:m.storageReference??null});
 add('manifest_entries_well_formed',entries.length>0&&entries.every(e=>text(e?.path)&&text(e?.role)&&hash(e?.sha256)&&Number.isSafeInteger(e?.sizeBytes)&&e.sizeBytes>=0),{artifactCount:entries.length});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'EVIDENCE_ARCHIVE_INTEGRITY_VERIFIED':'EVIDENCE_ARCHIVE_INTEGRITY_REJECTED',generatedAt:new Date(now).toISOString(),archive:{archiveId:m.archiveId??null,createdAt:m.createdAt??null,retainUntil:m.retainUntil??null,retentionPolicy:m.retentionPolicy??null,owner:m.owner??null,storageReference:m.storageReference??null},sourceHashes:{phase93Sha256:phase93Sha256,manifestSha256:manifestSha256},artifactCount:entries.length,verifiedArtifactCount:entries.filter(e=>obj(files)[e?.path]&&obj(files)[e?.path].sha256===e?.sha256&&obj(files)[e?.path].sizeBytes===e?.sizeBytes).length,findings,summary:{failed:findings.length,requiredRoles:required,missingRoles:missing},authority:{archiveAuditOnly:true,archiveCreatedByAuditor:false,archiveUploadedByAuditor:false,retentionEnforcedByAuditor:false,signoffPerformed:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),phase93={status:'FINAL_OPERATIONAL_CLOSURE_READY',authority:{runtimeMutationAllowed:false},checks:{all:{pass:true}},findings:[],summary:{failed:0}},roles=['phase90-report','phase91-report','phase92-report','phase93-receipt'];
 const artifacts=roles.map((role,i)=>({role,path:role+'.json',sha256:String(i+1).repeat(64),sizeBytes:100+i}));
 const manifest={archiveId:'archive-1',closureReceiptSha256:'a'.repeat(64),createdAt:new Date(now-60000).toISOString(),retainUntil:new Date(now+86400000).toISOString(),retentionPolicy:'7-year-retention',owner:'release-records',storageReference:'vault://release/archive-1',artifacts};
 const files=Object.fromEntries(artifacts.map(e=>[e.path,{sha256:e.sha256,sizeBytes:e.sizeBytes}]));
 const input={phase93,manifest,files,phase93Sha256:'a'.repeat(64),manifestSha256:'b'.repeat(64),now},good=evaluate(input),tamper=evaluate({...input,files:{...files,'phase91-report.json':{sha256:'f'.repeat(64),sizeBytes:101}}}),missing=evaluate({...input,manifest:{...manifest,artifacts:artifacts.slice(0,3)}}),expired=evaluate({...input,manifest:{...manifest,retainUntil:new Date(now-1000).toISOString()}});
 const pass=good.status==='EVIDENCE_ARCHIVE_INTEGRITY_VERIFIED'&&[tamper,missing,expired].every(x=>x.status==='EVIDENCE_ARCHIVE_INTEGRITY_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,artifactTamper:tamper.status,missingRequiredArtifact:missing.status,expiredRetention:expired.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.phase93||!args.manifest||!args.archive-root||!args.out){console.error('Usage: node scripts/phase94-evidence-archive-integrity-audit.mjs --phase93 artifacts/phase93/final-closure-receipt.json --manifest archive/manifest.json --archive-root archive --out artifacts/phase94/archive-audit.json');process.exitCode=2;return;}
 const phasePath=file(String(args.phase93)),manifestPath=file(String(args.manifest)),root=file(String(args['archive-root']));
 const [phase93,manifest]=await Promise.all([read(phasePath),read(manifestPath)]),files={};
 for(const entry of arr(manifest.artifacts)){
  if(!text(entry?.path))continue;
  const candidate=path.resolve(root,entry.path);
  if(candidate!==root&&!candidate.startsWith(root+path.sep))continue;
  try{const bytes=await fs.readFile(candidate);files[entry.path]={sha256:sha(bytes),sizeBytes:bytes.length};}catch{}
 }
 const report=evaluate({phase93,manifest,files,phase93Sha256:sha(await fs.readFile(phasePath)),manifestSha256:sha(await fs.readFile(manifestPath))}),out=file(String(args.out));
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='EVIDENCE_ARCHIVE_INTEGRITY_VERIFIED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'EVIDENCE_ARCHIVE_INTEGRITY_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

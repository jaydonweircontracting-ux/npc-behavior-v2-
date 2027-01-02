#!/usr/bin/env node
/** Phase70: relocate a frozen evidence package byte-for-byte and emit a destination-rooted Phase68 manifest. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const roles=['phase66-receipt','phase44-input','phase44-report','phase45-input','phase45-report','phase47-report','phase46-report','phase48-receipt','phase50-report','phase51-report'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
async function relocate(sourceManifest,destination,outManifest){
 const manifestReal=await fs.realpath(sourceManifest),source=JSON.parse(await fs.readFile(manifestReal,'utf8'));
 if(source.status!=='EVIDENCE_PACKAGE_FROZEN')throw new Error('source manifest is not EVIDENCE_PACKAGE_FROZEN');
 const sourceRoot=await fs.realpath(source.root),dest=path.resolve(destination),sourcePhase67=JSON.parse(await fs.readFile(path.resolve(sourceRoot,String(source.phase67?.path??'')),'utf8'));
 if(inside(dest,sourceRoot)||inside(sourceRoot,dest))throw new Error('source and destination roots must be disjoint');
 const p67=await fs.realpath(path.resolve(sourceRoot,String(source.phase67?.path??'')));
 if(!inside(p67,sourceRoot))throw new Error('Phase67 report escapes source root');
 const p67Bytes=await fs.readFile(p67);
 if(source.phase67?.status!=='PHASE67_CHAIN_VERIFIED'||sha(p67Bytes)!==source.phase67?.sha256)throw new Error('Phase67 report hash/status mismatch');
 const entries=new Map((Array.isArray(source.files)?source.files:[]).map(x=>[String(x.role),x]));
 if(entries.size!==roles.length||roles.some(k=>!entries.has(k)))throw new Error('source manifest does not contain exactly the ten required roles');
 const sources=[{role:'phase67-report',path:source.phase67.path,bytes:p67Bytes,sha256:sha(p67Bytes)}];
 for(const role of roles){
  const e=entries.get(role),rel=String(e.path??'');
  if(!rel||path.isAbsolute(rel)||rel.split(/[\\/]/).includes('..'))throw new Error(role+' has an unsafe relative path');
  const real=await fs.realpath(path.resolve(sourceRoot,rel));
  if(!inside(real,sourceRoot))throw new Error(role+' escapes source root');
  const bytes=await fs.readFile(real),actual=sha(bytes);
  if(bytes.length!==e.bytes||actual!==e.sha256||actual!==sourcePhase67.sourceHashes?.[role])throw new Error(role+' does not match frozen manifest and Phase67 source hashes');
  sources.push({role,path:rel,bytes,sha256:actual});
 }
 await fs.mkdir(dest,{recursive:true});
 const destReal=await fs.realpath(dest),copied=[];
 for(const item of sources){
  const target=path.resolve(destReal,item.path);
  if(!inside(target,destReal))throw new Error(item.role+' destination path escapes relocation root');
  await fs.mkdir(path.dirname(target),{recursive:true});
  await fs.writeFile(target,item.bytes,{flag:'wx'});
  const written=await fs.readFile(target),actual=sha(written);
  if(written.length!==item.bytes.length||actual!==item.sha256)throw new Error(item.role+' copy verification failed');
  copied.push({role:item.role,path:item.path,bytes:written.length,sha256:actual});
 }
 const phase67=copied.find(x=>x.role==='phase67-report');
 const files=copied.filter(x=>x.role!=='phase67-report');
 const manifest={schemaVersion:1,status:'EVIDENCE_PACKAGE_FROZEN',createdAt:new Date().toISOString(),root:destReal,phase67:{path:phase67.path,sha256:phase67.sha256,status:'PHASE67_CHAIN_VERIFIED'},files,relocation:{sourceManifestSha256:sha(await fs.readFile(manifestReal)),sourceRoot,byteIdentical:true,sourceFilesModified:false},summary:{requiredFiles:roles.length,verifiedFiles:files.length,failed:0},immutability:{sourceFilesModified:false,sourceFilesRewritten:false,manifestIsEvidenceIndexOnly:true},policy:{runtimeMutationAllowed:false,automaticFixAllowed:false,deploymentAllowed:false,causalClaimAllowed:false}};
 const targetManifest=path.resolve(outManifest);
 if(!inside(targetManifest,destReal))throw new Error('output manifest must be inside destination root');
 if(sources.some(x=>path.resolve(destReal,x.path)===targetManifest))throw new Error('output manifest path collides with a copied evidence file');
 await fs.mkdir(path.dirname(targetManifest),{recursive:true});
 await fs.writeFile(targetManifest,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 return{status:'EVIDENCE_PACKAGE_RELOCATED',manifestPath:targetManifest,manifest,filesCopied:copied.length};
}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'phase70-'));
 try{
  const source=path.join(dir,'source'),dest=path.join(dir,'relocated');await fs.mkdir(path.join(source,'chain'),{recursive:true});
  const fixtureHashes=Object.fromEntries(roles.map((r,i)=>[r,sha(Buffer.from('fixture'+i))]));
  const p67={status:'PHASE67_CHAIN_VERIFIED',sourceHashes:fixtureHashes};
  const p67Bytes=Buffer.from(JSON.stringify(p67));await fs.writeFile(path.join(source,'chain','phase67.json'),p67Bytes);
  const files=[];
  for(let i=0;i<roles.length;i++){const rel='evidence/'+roles[i]+'.json',bytes=Buffer.from('fixture'+i);await fs.mkdir(path.dirname(path.join(source,rel)),{recursive:true});await fs.writeFile(path.join(source,rel),bytes);files.push({role:roles[i],path:rel,bytes:bytes.length,sha256:sha(bytes)});}
  const manifest={schemaVersion:1,status:'EVIDENCE_PACKAGE_FROZEN',root:source,phase67:{path:'chain/phase67.json',sha256:sha(p67Bytes),status:p67.status},files};
  const mp=path.join(source,'chain','phase68-manifest.json');await fs.writeFile(mp,JSON.stringify(manifest));
  const result=await relocate(mp,dest,path.join(dest,'chain','phase68-relocated-manifest.json'));
  const copied=await fs.readFile(path.join(dest,'chain','phase67.json'));
  let collisionRejected=false;try{await relocate(mp,dest,path.join(dest,'chain','phase68-relocated-manifest.json'));}catch{collisionRejected=true;}
  const pass=result.status==='EVIDENCE_PACKAGE_RELOCATED'&&result.filesCopied===roles.length+1&&sha(copied)===sha(p67Bytes)&&collisionRejected;
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',relocated:result.status,filesCopied:result.filesCopied,existingDestinationRejected:collisionRejected},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args['source-manifest']||!args.destination||!args['out-manifest']){console.error('Usage: node scripts/phase70-relocate-frozen-evidence.mjs --source-manifest <phase68-manifest.json> --destination <new-package-root> --out-manifest <destination/phase68-relocated-manifest.json>');process.exitCode=2;return;}
 const result=await relocate(String(args['source-manifest']),String(args.destination),String(args['out-manifest']));
 console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='EVIDENCE_PACKAGE_RELOCATED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'EVIDENCE_PACKAGE_RELOCATION_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

#!/usr/bin/env node
/** Phase63: verify immutable Lane-B source intake manifest; never normalize or execute evidence. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const requiredRoles=['determinism','gate1169','extractor'];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const inside=(root,target)=>target===root||target.startsWith(root+path.sep);
async function inspect(manifestPath,rootPath){
 const root=await fs.realpath(path.resolve(rootPath)),manifest=JSON.parse(await fs.readFile(manifestPath,'utf8')),entries=Array.isArray(manifest.files)?manifest.files:[],findings=[],rows=[];
 const add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('manifest_schema',manifest.schemaVersion===1,{schemaVersion:manifest.schemaVersion??null});
 add('manifest_files_nonempty',entries.length>0,{count:entries.length});
 const roles=new Set(),roleCounts=new Map(),pathCounts=new Map();
 for(let i=0;i<entries.length;i++){
  const e=obj(entries[i]),rel=String(e.path??''),role=String(e.role??''),row={index:i,path:rel,role,status:'NOT_VERIFIED'};
  roles.add(role);roleCounts.set(role,(roleCounts.get(role)||0)+1);pathCounts.set(rel,(pathCounts.get(rel)||0)+1);
  const safe=!!rel&&!path.isAbsolute(rel)&&!rel.split(/[\\/]+/).includes('..');
  add('safe_path_'+i,safe,{path:rel});
  if(!safe){row.status='REJECTED_UNSAFE_PATH';rows.push(row);continue;}
  const target=path.resolve(root,rel);
  add('contained_path_'+i,inside(root,target),{path:rel});
  if(!inside(root,target)){row.status='REJECTED_PATH_ESCAPE';rows.push(row);continue;}
  try{
   const realTarget=await fs.realpath(target);
   if(!inside(root,realTarget)){row.status='REJECTED_SYMLINK_ESCAPE';findings.push({check:'realpath_contained_'+i,detail:{path:rel,realTarget}});rows.push(row);continue;}
   const st=await fs.stat(realTarget),bytes=await fs.readFile(realTarget),actual=sha(bytes);
   const expectedBytes=Number.isSafeInteger(e.bytes)?e.bytes:null,expectedHash=String(e.sha256??'').toLowerCase();
   const sizeOk=expectedBytes!==null&&st.isFile()&&st.size===expectedBytes;
   const hashOk=/^[a-f0-9]{64}$/.test(expectedHash)&&actual===expectedHash;
   const metadataOk=typeof e.producer==='string'&&e.producer.trim()&&typeof e.capturedAt==='string'&&e.capturedAt.trim()&&typeof e.evidenceClass==='string'&&e.evidenceClass.trim();
   add('file_size_'+i,sizeOk,{expected:expectedBytes,actual:st.size,isFile:st.isFile()});
   add('file_sha256_'+i,hashOk,{expected:expectedHash||null,actual});
   add('metadata_'+i,!!metadataOk,{producer:e.producer??null,capturedAt:e.capturedAt??null,evidenceClass:e.evidenceClass??null});
   row.status=sizeOk&&hashOk&&metadataOk?'VERIFIED':'REJECTED';row.bytes=st.size;row.sha256=actual;row.metadataComplete=!!metadataOk;
  }catch(err){row.status='MISSING_OR_UNREADABLE';row.error=String(err?.code||err?.message||err);findings.push({check:'file_read_'+i,detail:{path:rel,error:row.error}});}
  rows.push(row);
 }
 for(const role of requiredRoles){const count=roleCounts.get(role)||0;add('required_role_'+role,count===1,{role,count});}
 const duplicatePaths=[...pathCounts].filter(([,count])=>count>1).map(([file,count])=>({path:file,count}));
 const unexpectedRoles=[...roleCounts].filter(([role])=>!requiredRoles.includes(role)).map(([role,count])=>({role,count}));
 add('unique_source_paths',duplicatePaths.length===0,duplicatePaths);
 add('no_unexpected_roles',unexpectedRoles.length===0,unexpectedRoles);
 const status=findings.length?'INTAKE_REJECTED':'LANE_B_SOURCE_INTAKE_VERIFIED';
 return{schemaVersion:1,status,manifestPath:path.resolve(manifestPath),root,entries:rows,requiredRoles,findings,summary:{entries:rows.length,verified:rows.filter(x=>x.status==='VERIFIED').length,rejected:rows.filter(x=>x.status!=='VERIFIED').length,findings:findings.length},safety:{sourceFilesModified:false,normalizationPerformed:false,simulationExecuted:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'phase63-'));try{
  const root=path.join(dir,'source');await fs.mkdir(root);const data={determinism:'hashes',gate1169:'gate',extractor:'symbols'},files=[];
  for(const [role,content] of Object.entries(data)){const p=path.join(root,role+'.json');await fs.writeFile(p,content);const b=await fs.readFile(p);files.push({role,path:role+'.json',bytes:b.length,sha256:sha(b),producer:'fixture',capturedAt:'2027-01-01T00:00:00Z',evidenceClass:role});}
  const mp=path.join(dir,'manifest.json');await fs.writeFile(mp,JSON.stringify({schemaVersion:1,files}));
  const good=await inspect(mp,root);const badFiles=files.map((x,i)=>i?x:{...x,sha256:'0'.repeat(64)});await fs.writeFile(mp,JSON.stringify({schemaVersion:1,files:badFiles}));const bad=await inspect(mp,root);
  const duplicateRoleFiles=[...files,{...files[0],path:'duplicate-determinism.json'}];
  const duplicateManifest=path.join(dir,'duplicate-manifest.json');await fs.writeFile(duplicateManifest,JSON.stringify({schemaVersion:1,files:duplicateRoleFiles}));
  const duplicate=await inspect(duplicateManifest,root);
  const pass=good.status==='LANE_B_SOURCE_INTAKE_VERIFIED'&&bad.status==='INTAKE_REJECTED'&&duplicate.status==='INTAKE_REJECTED'&&duplicate.findings.some(x=>x.check==='required_role_determinism');
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,hashTamper:bad.status,duplicateRole:duplicate.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.manifest||!args.root){console.error('Usage: node scripts/phase63-lane-b-intake-verifier.mjs --manifest <package-manifest.json> --root <source-root> [--out <intake-report.json>]');process.exitCode=2;return;}
 const report=await inspect(String(args.manifest),String(args.root)),out=args.out?String(args.out):null;
 if(out){await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='LANE_B_SOURCE_INTAKE_VERIFIED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'INTAKE_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

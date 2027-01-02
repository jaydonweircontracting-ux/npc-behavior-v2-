#!/usr/bin/env node
/** Phase68: freeze the exact accepted Phase67 evidence set into a hash/size manifest. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const keys=['phase66-receipt','phase44-input','phase44-report','phase45-input','phase45-report','phase47-report','phase46-report','phase48-receipt','phase50-report','phase51-report'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
async function freeze({phase67Path,rootPath,files,out}){
 const root=await fs.realpath(rootPath),phase67Real=await fs.realpath(phase67Path),p67Bytes=await fs.readFile(phase67Real),p67=JSON.parse(p67Bytes.toString('utf8')),findings=[],entries=[];\n if(!inside(phase67Real,root))findings.push({check:'phase67_report_inside_package_root',path:phase67Real});
 if(p67.status!=='PHASE67_CHAIN_VERIFIED')findings.push({check:'phase67_verified',status:p67.status??null});
 for(const key of keys){
  try{
   const supplied=path.resolve(files[key]),real=await fs.realpath(supplied);
   if(!inside(real,root))throw new Error('evidence file is outside package root');
   const bytes=await fs.readFile(real),actual=sha(bytes),expected=p67.sourceHashes?.[key];
   if(!expected||actual!==expected)throw new Error('SHA-256 does not match Phase67 receipt');
   entries.push({role:key,path:path.relative(root,real).split(path.sep).join('/'),bytes:bytes.length,sha256:actual});
  }catch(e){findings.push({check:'file_'+key,error:String(e?.message||e)});}
 }
 const status=findings.length?'EVIDENCE_FREEZE_REJECTED':'EVIDENCE_PACKAGE_FROZEN';
 const manifest={schemaVersion:1,status,createdAt:new Date().toISOString(),phase67:{path:path.relative(root,phase67Real).split(path.sep).join('/'),sha256:sha(p67Bytes),status:p67.status},root,files:entries,findings,summary:{requiredFiles:keys.length,verifiedFiles:entries.length,failed:findings.length},immutability:{sourceFilesModified:false,sourceFilesRewritten:false,manifestIsEvidenceIndexOnly:true},policy:{runtimeMutationAllowed:false,automaticFixAllowed:false,deploymentAllowed:false,causalClaimAllowed:false}};
 if(status==='EVIDENCE_PACKAGE_FROZEN'){await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(manifest,null,2)+'\n');}
 return manifest;
}
async function selfTest(){
 const os=await import('node:os'),dir=await fs.mkdtemp(path.join(os.default.tmpdir(),'phase68-'));
 try{
  const root=path.join(dir,'root');await fs.mkdir(root);const files={};
  for(const key of keys){files[key]=path.join(root,key+'.json');await fs.writeFile(files[key],key);}
  const hashes={};for(const key of keys)hashes[key]=sha(await fs.readFile(files[key]));
  const p67={status:'PHASE67_CHAIN_VERIFIED',sourceHashes:hashes},p67Path=path.join(root,'phase67.json');await fs.writeFile(p67Path,JSON.stringify(p67));
  const good=await freeze({phase67Path:p67Path,rootPath:root,files,out:path.join(root,'freeze.json')});
  await fs.writeFile(files['phase47-report'],'tampered');
  const bad=await freeze({phase67Path:p67Path,rootPath:root,files,out:path.join(root,'bad-freeze.json')});
  const pass=good.status==='EVIDENCE_PACKAGE_FROZEN'&&good.files.length===keys.length&&bad.status==='EVIDENCE_FREEZE_REJECTED';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,sourceTamper:bad.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const missing=[...keys,'phase67-report','root','out'].filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase68-freeze-evidence-package.mjs --phase67-report <report.json> --root <package-root> --phase66-receipt <file> --phase44-input <file> --phase44-report <file> --phase45-input <file> --phase45-report <file> --phase47-report <file> --phase46-report <file> --phase48-receipt <file> --phase50-report <file> --phase51-report <file> --out <manifest.json>');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const report=await freeze({phase67Path:String(args['phase67-report']),rootPath:String(args.root),files,out:String(args.out)});
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='EVIDENCE_PACKAGE_FROZEN'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'EVIDENCE_FREEZE_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

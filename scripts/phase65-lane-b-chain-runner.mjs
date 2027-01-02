#!/usr/bin/env node
/** Phase65: fail-closed Lane-B intake -> normalization -> byte-bound receipt runner. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT=path.resolve(SCRIPT_DIR,'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const requiredRoles=['determinism','gate1169','extractor'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
function preflight(manifest){
 const entries=Array.isArray(manifest.files)?manifest.files:[],counts=new Map(),paths=new Map(),findings=[];
 for(const e0 of entries){const e=obj(e0),role=String(e.role??''),rel=String(e.path??'');counts.set(role,(counts.get(role)||0)+1);paths.set(rel,(paths.get(rel)||0)+1);}
 for(const role of requiredRoles)if(counts.get(role)!==1)findings.push({check:'required_role_exactly_once',role,count:counts.get(role)||0});
 for(const [file,count] of paths)if(!file||count!==1)findings.push({check:'source_path_unique',path:file,count});
 return{pass:findings.length===0,requiredRoles,roleCounts:Object.fromEntries(counts),findings};
}
function runNode(file,params,cwd){
 const r=spawnSync(process.execPath,[file,...params],{cwd,encoding:'utf8',maxBuffer:16*1024*1024});
 return{status:r.status,signal:r.signal,stdout:r.stdout||'',stderr:r.stderr||'',error:r.error?String(r.error):null};
}
async function chain({manifestPath,rootPath,mappingPath,outDir}){
 const root=await fs.realpath(path.resolve(rootPath));
 await fs.mkdir(path.resolve(outDir),{recursive:true});
 const outputRoot=await fs.realpath(path.resolve(outDir));
 if(inside(outputRoot,root)||inside(root,outputRoot))throw new Error('Output directory and immutable source root must be disjoint.');
 const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
 const pre=preflight(manifest);
 if(!pre.pass)return{schemaVersion:1,status:'CHAIN_REJECTED',preflight:pre,stages:[],findings:[{stage:'preflight',detail:'Required evidence roles must occur exactly once and source paths must be unique.'}],safety:{sourceFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false}};
 const manifestBytes=await fs.readFile(manifestPath),mappingBytes=await fs.readFile(mappingPath);
 const intakePath=path.join(outputRoot,'phase63-intake-report.json');
 const out44=path.join(outputRoot,'phase44-input.json'),out45=path.join(outputRoot,'phase45-input.json');
 const normPath=path.join(outputRoot,'phase64-normalization-report.json');
 const intake=runNode(path.join(REPO_ROOT,'scripts/phase63-lane-b-intake-verifier.mjs'),['--manifest',path.resolve(manifestPath),'--root',root,'--out',intakePath],REPO_ROOT);
 const stages=[{name:'phase63-intake',exitCode:intake.status,stdout:intake.stdout,stderr:intake.stderr}];
 if(intake.status!==0)return{schemaVersion:1,status:'CHAIN_REJECTED',preflight:pre,stages,findings:[{stage:'phase63-intake',detail:'Phase63 did not accept the immutable source package.'}],safety:{sourceFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false}};
 const normalized=runNode(path.join(REPO_ROOT,'scripts/phase64-lane-b-normalization-adapter.mjs'),['--mapping',path.resolve(mappingPath),'--intake',intakePath,'--manifest',path.resolve(manifestPath),'--root',root,'--out44',out44,'--out45',out45,'--report',normPath],process.cwd());
 stages.push({name:'phase64-normalization',exitCode:normalized.status,stdout:normalized.stdout,stderr:normalized.stderr});
 if(normalized.status!==0)return{schemaVersion:1,status:'CHAIN_REJECTED',preflight:pre,stages,findings:[{stage:'phase64-normalization',detail:'Phase64 rejected explicit mappings or required raw-input envelopes.'}],safety:{sourceFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false}};
 const contractPath=path.join(outputRoot,'phase65-normalized-evidence-report.json');
 const contract=runNode(path.join(REPO_ROOT,'scripts/phase65-normalized-evidence-contract-gate.mjs'),['--phase64-report',normPath,'--phase44-input',out44,'--phase45-input',out45,'--out',contractPath],process.cwd());
 stages.push({name:'phase65-normalized-evidence-contract',exitCode:contract.status,stdout:contract.stdout,stderr:contract.stderr});
 if(contract.status!==0)return{schemaVersion:1,status:'CHAIN_REJECTED',preflight:pre,stages,findings:[{stage:'phase65-normalized-evidence-contract',detail:'Normalized outputs failed Phase65 semantic identity/alignment contract.'}],safety:{sourceFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false}};
 const contractReport=JSON.parse(await fs.readFile(contractPath,'utf8'));
 const report=JSON.parse(await fs.readFile(normPath,'utf8'));
 const bytes44=await fs.readFile(out44),bytes45=await fs.readFile(out45);
 const checks=[
  {name:'phase44_output_sha256_matches_report',pass:sha(bytes44)===report.outputs.phase44Sha256,expected:report.outputs.phase44Sha256,actual:sha(bytes44)},
  {name:'phase45_output_sha256_matches_report',pass:sha(bytes45)===report.outputs.phase45Sha256,expected:report.outputs.phase45Sha256,actual:sha(bytes45)},
  {name:'phase44_output_bytes_match_report',pass:bytes44.length===report.outputs.phase44Bytes,expected:report.outputs.phase44Bytes,actual:bytes44.length},
  {name:'phase45_output_bytes_match_report',pass:bytes45.length===report.outputs.phase45Bytes,expected:report.outputs.phase45Bytes,actual:bytes45.length}
 ];
 const failed=checks.filter(x=>!x.pass);
 const receipt={schemaVersion:1,status:failed.length?'CHAIN_REJECTED':'LANE_B_INTAKE_NORMALIZATION_AND_CONTRACT_COMPLETE',createdAt:new Date().toISOString(),source:{manifest:path.resolve(manifestPath),manifestSha256:sha(manifestBytes),root,roles:pre.roleCounts},mapping:{path:path.resolve(mappingPath),sha256:sha(mappingBytes)},stages:{phase63:{status:'LANE_B_SOURCE_INTAKE_VERIFIED',reportPath:intakePath,reportSha256:sha(await fs.readFile(intakePath))},phase64:{status:report.status,reportPath:normPath,reportSha256:sha(await fs.readFile(normPath))},phase65Contract:{status:contractReport.status,reportPath:contractPath,reportSha256:sha(await fs.readFile(contractPath))}},outputs:{phase44:{path:out44,sha256:sha(bytes44),bytes:bytes44.length},phase45:{path:out45,sha256:sha(bytes45),bytes:bytes45.length}},checks,findings:failed,safety:{sourceFilesModified:false,sourceFilesRewritten:false,runtimeMutationAllowed:false,simulationExecuted:false,causalClaimAllowed:false},next:'Run the Phase44 first-divergence/owner auditor and Phase45 population-ledger auditor. This receipt is not downstream acceptance.'};
 const receiptPath=path.join(outputRoot,'phase65-chain-receipt.json');
 await fs.writeFile(receiptPath,JSON.stringify(receipt,null,2)+'\n');
 return{...receipt,receiptPath};
}
async function selfTest(){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'phase65-'));
 try{
  const root=path.join(dir,'source'),out=path.join(dir,'out');await fs.mkdir(root);
  const baseline={build:1162,seed:42,horizonMinutes:525600,scenarioHash:'scenario-a',runs:[1,2,3].map(n=>({replicateId:'r'+n,identity:{rawLabel:1162,expectedBuild:1162,servedBuild:1162,servedBlob:'baseblob',expectedBlob:'baseblob'},pageErrors:[],unhandledRejections:[]}))};
  const candidate={build:1169,seed:42,horizonMinutes:525600,scenarioHash:'scenario-a',runs:[1,2,3].map(n=>({replicateId:'r'+n,identity:{rawLabel:1169,expectedBuild:1169,servedBuild:1169,servedBlob:'candidateblob',expectedBlob:'candidateblob'},pageErrors:[],unhandledRejections:[]}))};
  const data={determinism:{baseline,candidate},gate1169:{runs:[1,2,3].map(n=>({replicateId:'r'+n,identity:{rawLabel:1169,expectedBuild:1169,servedBuild:1169,servedBlob:'candidateblob',expectedBlob:'candidateblob'},pageErrors:[],unhandledRejections:[],initialPeople:[],finalPeople:[],populationEvents:[]}))},extractor:{reviewedInventory:[]}};
  const files=[];
  for(const [role,value] of Object.entries(data)){const rel=role+'.json',bytes=Buffer.from(JSON.stringify(value));await fs.writeFile(path.join(root,rel),bytes);files.push({role,path:rel,bytes:bytes.length,sha256:sha(bytes),producer:'phase65-self-test',capturedAt:'2027-01-01T00:00:00Z',evidenceClass:role});}
  const manifestPath=path.join(dir,'manifest.json'),mappingPath=path.join(dir,'mapping.json');
  const manifest={schemaVersion:1,files};await fs.writeFile(manifestPath,JSON.stringify(manifest));
  const mapping={schemaVersion:1,phase44:{baseline:{file:'determinism.json',pointer:'/baseline'},candidate:{file:'determinism.json',pointer:'/candidate'},inventory:{file:'extractor.json',pointer:'/reviewedInventory'}},phase45:{runs:{file:'gate1169.json',pointer:'/runs'}}};
  await fs.writeFile(mappingPath,JSON.stringify(mapping));
  const good=await chain({manifestPath,rootPath:root,mappingPath,outDir:out});
  const dupManifest={schemaVersion:1,files:[...files,{...files[0],path:'extra.json'}]};await fs.writeFile(manifestPath,JSON.stringify(dupManifest));
  const duplicate=await chain({manifestPath,rootPath:root,mappingPath,outDir:path.join(dir,'duplicate-out')});
  const pass=good.status==='LANE_B_INTAKE_NORMALIZATION_AND_CONTRACT_COMPLETE'&&good.checks.every(x=>x.pass)&&duplicate.status==='CHAIN_REJECTED'&&duplicate.findings[0]?.stage==='preflight';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',validChain:good.status,outputHashChecks:good.checks?.map(x=>x.pass),duplicateRoleRejected:duplicate.status},null,2));
  process.exitCode=pass?0:1;
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['manifest','root','mapping','out'];const missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase65-lane-b-chain-runner.mjs --manifest <package-manifest.json> --root <source-root> --mapping <mapping.json> --out <output-directory>');process.exitCode=2;return;}
 const result=await chain({manifestPath:String(args.manifest),rootPath:String(args.root),mappingPath:String(args.mapping),outDir:String(args.out)});
 console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='LANE_B_INTAKE_NORMALIZATION_AND_CONTRACT_COMPLETE'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({schemaVersion:1,status:'CHAIN_REJECTED',error:String(e?.stack||e),safety:{sourceFilesModified:false,runtimeMutationAllowed:false,simulationExecuted:false}},null,2));process.exitCode=2;});

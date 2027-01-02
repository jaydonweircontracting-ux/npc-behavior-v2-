#!/usr/bin/env node
/** Phase73: bind a Phase72-approved proposal to an exact bounded file set, immutable baseline and rollback contract. Read-only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
const safeRelative=v=>text(v)&&!path.isAbsolute(v)&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..')&&!/[{}*?\[\]]/.test(v);
async function validate({phase72,proposal,baseline,repoRoot,hashes}){
 const p72=obj(phase72),p=obj(proposal),b=obj(baseline),checks={},findings=[],actualFiles={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase72_proposal_packet_accepted',p72.status==='REPAIR_PROPOSAL_PACKET_READY'&&p72.proposal!==null&&Object.keys(obj(p72.checks)).length>0&&Object.values(obj(p72.checks)).every(x=>obj(x).pass===true),{status:p72.status??null,proposalPresent:!!p72.proposal});
 add('proposal_binds_exact_phase72_packet',p.phase72PacketSha256===hashes.phase72&&p.sourceHashes?.phase51ReportSha256===p72.sourceHashes?.phase51ReportSha256&&p.sourceHashes?.phase46ReportSha256===p72.sourceHashes?.phase46ReportSha256&&p.sourceHashes?.phase50ReportSha256===p72.sourceHashes?.phase50ReportSha256,{proposal:{phase72PacketSha256:p.phase72PacketSha256??null,sourceHashes:p.sourceHashes??null},actualPhase72PacketSha256:hashes.phase72,phase72SourceHashes:p72.sourceHashes??null});
 add('approved_human_scope_reused',text(p.scope)&&p.scope===p72.proposal?.approvedScope,{phase72ApprovedScope:p72.proposal?.approvedScope??null,proposedScope:p.scope??null});
 add('owner_function_and_causal_reference_present',text(p.ownerFunction)&&text(p.ownerPathReference)&&text(p.ownerPathRationale),{ownerFunction:p.ownerFunction??null,ownerPathReference:p.ownerPathReference??null,ownerPathRationale:p.ownerPathRationale??null});
 const files=arr(p.permittedFiles),unique=new Set(files);
 add('exact_bounded_file_allowlist',files.length>0&&files.length<=5&&files.every(safeRelative)&&unique.size===files.length,{permittedFiles:files,maximumFiles:5});
 add('change_description_and_behavior',text(p.description)&&text(p.expectedBehavior),{descriptionPresent:text(p.description),expectedBehaviorPresent:text(p.expectedBehavior)});
 const tests=arr(p.regressionTests);
 add('before_after_regression_matrix',tests.length>=2&&tests.every(t=>text(obj(t).id)&&text(obj(t).beforeCommand)&&text(obj(t).afterCommand)&&text(obj(t).expected)&&text(obj(t).baselineArtifact)),{count:tests.length,tests:tests.map(t=>({id:obj(t).id,before:text(obj(t).beforeCommand),after:text(obj(t).afterCommand),baselineArtifact:text(obj(t).baselineArtifact)}))});
 const independent=obj(p.independentVerification);
 add('independent_verification_plan',text(independent.reviewerRole)&&text(independent.method)&&arr(independent.requiredEvidence).length>=3&&arr(independent.requiredEvidence).every(text),independent);
 const rollback=obj(p.rollback);
 add('rollback_owner_procedure_and_proof',text(rollback.owner)&&text(rollback.procedure)&&text(rollback.verification)&&rollback.restoreCommitSha===b.commitSha&&rollback.baselineRuntimeSha256===b.runtimeSha256,{owner:rollback.owner??null,procedurePresent:text(rollback.procedure),verificationPresent:text(rollback.verification),restoreCommitSha:rollback.restoreCommitSha??null,baselineCommitSha:b.commitSha??null,rollbackRuntimeSha256:rollback.baselineRuntimeSha256??null,baselineRuntimeSha256:b.runtimeSha256??null});
 add('stop_conditions_and_evidence_destination',arr(p.stopConditions).length>=3&&arr(p.stopConditions).every(text)&&text(p.evidenceDestination),{stopConditions:arr(p.stopConditions),evidenceDestination:p.evidenceDestination??null});
 add('baseline_identity_complete',text(b.commitSha)&&hash(b.runtimeSha256)&&text(b.buildId)&&text(b.capturedAt)&&text(b.capturedBy),{commitSha:b.commitSha??null,runtimeSha256:b.runtimeSha256??null,buildId:b.buildId??null,capturedAt:b.capturedAt??null,capturedBy:b.capturedBy??null});
 const baselineFiles=obj(b.fileSha256),missing=files.filter(f=>!hash(baselineFiles[f]));
 add('baseline_hashes_cover_exact_allowlist',files.length>0&&missing.length===0&&Object.keys(baselineFiles).length===files.length&&files.every(f=>Object.prototype.hasOwnProperty.call(baselineFiles,f)),{missingOrInvalid:missing,baselineFileKeys:Object.keys(baselineFiles),permittedFiles:files});
 if(repoRoot&&files.length&&missing.length===0){
  let root;
  try{root=await fs.realpath(repoRoot);}catch(e){findings.push({check:'repo_root_realpath',detail:String(e?.message||e)});}
  if(root){
   for(const rel of files){
    try{
     const real=await fs.realpath(path.resolve(root,rel));
     if(!inside(real,root))throw new Error('resolved file escapes repository root');
     const bytes=await fs.readFile(real),actual=sha(bytes);
     actualFiles[rel]={sha256:actual,bytes:bytes.length};
     if(actual!==baselineFiles[rel])findings.push({check:'baseline_file_hash_'+rel,detail:{expected:baselineFiles[rel],actual}});
    }catch(e){findings.push({check:'baseline_file_read_'+rel,detail:String(e?.message||e)});}
   }
   add('repository_files_match_baseline',files.every(f=>actualFiles[f]?.sha256===baselineFiles[f]),{actualFiles});
  }else add('repository_files_match_baseline',false,{error:'repository root unavailable'});
 }else add('repository_files_match_baseline',false,{error:'--repo-root and complete file hash inventory required'});
 const forbidden=['patch','patchText','diff','applyNow','commandsToExecute','commitNow','deployNow'];
 const present=forbidden.filter(k=>Object.prototype.hasOwnProperty.call(p,k)&&p[k]!==false&&p[k]!==null);
 add('proposal_contains_no_execution_payload',present.length===0&&p.applyChanges!==true&&p.commitChanges!==true&&p.deployChanges!==true,{forbiddenFields:present});
 const pass=findings.length===0;
 const status=pass?'BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION':'BOUNDED_REPAIR_CHANGESET_REJECTED';
 return{schemaVersion:1,status,sourceHashes:{phase72PacketSha256:hashes.phase72,proposalSha256:hashes.proposal,baselineSha256:hashes.baseline},baseline:{commitSha:b.commitSha??null,runtimeSha256:b.runtimeSha256??null,buildId:b.buildId??null,capturedAt:b.capturedAt??null,capturedBy:b.capturedBy??null,fileSha256:baselineFiles,actualFileHashes:actualFiles},changeSet:pass?{ownerFunction:p.ownerFunction,ownerPathReference:p.ownerPathReference,ownerPathRationale:p.ownerPathRationale,scope:p.scope,permittedFiles:files,description:p.description,expectedBehavior:p.expectedBehavior,regressionTests:tests,independentVerification:independent,rollback,stopConditions:arr(p.stopConditions),evidenceDestination:p.evidenceDestination}:null,checks,findings,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{proposalAndAuthorizationManifestOnly:true,humanAuthorizationStillRequired:true,executionAllowed:false,patchApplicationAllowed:false,runtimeMutationAllowed:false,commitAllowed:false,mergeAllowed:false,deploymentAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false},interpretation:pass?'A single bounded repair proposal is bound to the approved Phase72 packet and exact current file baseline. This manifest is ready for a separate human authorization decision; it does not authorize execution.':'The proposed repair is incomplete, out of scope, stale, or does not match the current file baseline. Do not execute or apply it.'};
}
function fixture(){
 const phase72={status:'REPAIR_PROPOSAL_PACKET_READY',sourceHashes:{phase51ReportSha256:'1'.repeat(64),phase46ReportSha256:'2'.repeat(64),phase50ReportSha256:'3'.repeat(64)},proposal:{approvedScope:'Review and propose a bounded correction to the confirmed population owner path.'},checks:{a:{pass:true}}};
 const proposal={phase72PacketSha256:'4'.repeat(64),sourceHashes:{phase51ReportSha256:'1'.repeat(64),phase46ReportSha256:'2'.repeat(64),phase50ReportSha256:'3'.repeat(64)},scope:phase72.proposal.approvedScope,ownerFunction:'populationOwner()',ownerPathReference:'index.html#populationOwner',ownerPathRationale:'Phase46 closure and owner-path review reference.',permittedFiles:['index.html'],description:'Prepare an isolated correction to the verified owner selection path.',expectedBehavior:'Preserve deterministic population owner selection and all established lifecycle invariants.',regressionTests:[{id:'matched-seed-short',beforeCommand:'capture baseline',afterCommand:'capture candidate',expected:'same identity and lifecycle invariants',baselineArtifact:'baseline-short.json'},{id:'matched-seed-long',beforeCommand:'capture baseline',afterCommand:'capture candidate',expected:'same identity and lifecycle invariants',baselineArtifact:'baseline-long.json'}],independentVerification:{reviewerRole:'Independent verifier',method:'Clean checkout, exact matched seed/horizon replay',requiredEvidence:['commands and exit codes','full-state hashes','save/load diffs','page errors']},rollback:{owner:'Named rollback owner',procedure:'Restore the exact baseline commit and verify all authorized file hashes.',verification:'Re-run the original regression matrix and compare baseline hashes.',restoreCommitSha:'a'.repeat(40),baselineRuntimeSha256:'5'.repeat(64)},stopConditions:['Any authorized file hash differs','Any determinism or population invariant regresses','Any changed file falls outside the allowlist'],evidenceDestination:'artifacts/phase73/'}; 
 const baseline={commitSha:'a'.repeat(40),runtimeSha256:'5'.repeat(64),buildId:'baseline-build-id',capturedAt:'2027-01-01T00:00:00Z',capturedBy:'independent baseline capture',fileSha256:{'index.html':'6'.repeat(64)}};
 return{phase72,proposal,baseline,hashes:{phase72:'4'.repeat(64),proposal:'7'.repeat(64),baseline:'8'.repeat(64)}};
}
async function selfTest(){
 const f=fixture(),root=await fs.mkdtemp(path.join((await import('node:os')).default.tmpdir(),'phase73-'));
 try{
  await fs.writeFile(path.join(root,'index.html'),'baseline fixture');
  const actual=sha(Buffer.from('baseline fixture'));f.baseline.fileSha256['index.html']=actual;
  const good=await validate({...f,repoRoot:root});
  const widened=await validate({...f,proposal:{...f.proposal,permittedFiles:['index.html','scripts/rogue.mjs']},repoRoot:root});
  const stale=await validate({...f,baseline:{...f.baseline,fileSha256:{'index.html':'f'.repeat(64)}},repoRoot:root});
  const wrongApproval=await validate({...f,proposal:{...f.proposal,phase72PacketSha256:'f'.repeat(64)},repoRoot:root});
  const missingRollback=await validate({...f,proposal:{...f.proposal,rollback:{owner:'x'}},repoRoot:root});
  const execution=await validate({...f,proposal:{...f.proposal,applyChanges:true},repoRoot:root});
  const pass=good.status==='BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION'&&[widened,stale,wrongApproval,missingRollback,execution].every(x=>x.status==='BOUNDED_REPAIR_CHANGESET_REJECTED');
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,scopeExpansion:widened.status,baselineDrift:stale.status,phase72HashMismatch:wrongApproval.status,missingRollback:missingRollback.status,executionPayload:execution.status},null,2));process.exitCode=pass?0:1;
 }finally{await fs.rm(root,{recursive:true,force:true});}
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase72-packet','proposal','baseline','repo-root','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase73-bounded-repair-authorization-manifest.mjs --phase72-packet <phase72.json> --proposal <bounded-proposal.json> --baseline <baseline.json> --repo-root <checkout> --out <phase73-manifest.json>');process.exitCode=2;return;}
 const files={phase72:String(args['phase72-packet']),proposal:String(args.proposal),baseline:String(args.baseline)};
 const [phase72,proposal,baseline]=await Promise.all([read(files.phase72),read(files.proposal),read(files.baseline)]);
 const hashes={phase72:sha(await fs.readFile(files.phase72)),proposal:sha(await fs.readFile(files.proposal)),baseline:sha(await fs.readFile(files.baseline))};
 const report=await validate({phase72,proposal,baseline,repoRoot:String(args['repo-root']),hashes});
 const out=String(args.out);await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'BOUNDED_REPAIR_CHANGESET_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

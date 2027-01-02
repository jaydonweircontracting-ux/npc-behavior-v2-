#!/usr/bin/env node
/** Phase52: validate a bounded, hash-bound repair proposal. Read-only; never applies changes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const safeRepoPath=v=>typeof v==='string'&&v.length>0&&!v.startsWith('/')&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..')&&!/[{}*?\[\]]/.test(v);
function validate({decision,phase46,proposal,hashes}){
 const d=obj(decision),p=obj(proposal),checks={},findings=[];
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 add('phase51_approved',d.status==='APPROVED_REPAIR_PROPOSAL_READY'&&d.decision==='APPROVE_PROPOSAL'&&d.reviewAccepted===true&&d.repairProposalAuthorized===true,{status:d.status??null,decision:d.decision??null,reviewAccepted:d.reviewAccepted===true,repairProposalAuthorized:d.repairProposalAuthorized===true});\n const phase51Checks=obj(d.checks),phase51CheckNames=Object.keys(phase51Checks);\n add('phase51_gate_checks_pass',phase51CheckNames.length>=4&&phase51CheckNames.every(k=>obj(phase51Checks[k]).pass===true)&&obj(phase51Checks.human_policy_review).pass===true,{checks:phase51CheckNames,failed:phase51CheckNames.filter(k=>obj(phase51Checks[k]).pass!==true)});\n const p46=obj(phase46),owners=arr(p46.replicates);\n add('phase46_owner_confirmation',p46.status==='REPEATED_POPULATION_OWNER_PATH_CONFIRMED'&&owners.length===3&&owners.every(x=>obj(x.owner).complete===true),{status:p46.status??null,replicates:owners.length,ownerComplete:owners.map(x=>obj(x.owner).complete===true)});
 add('phase51_source_hashes',!!hashes.phase51&&!!hashes.phase50&&!!hashes.phase46&&obj(d.sourceHashes).phase50ReportSha256===hashes.phase50&&obj(d.sourceHashes).phase46ReportSha256===hashes.phase46,{recorded:obj(d.sourceHashes),actual:{phase50ReportSha256:hashes.phase50??null,phase46ReportSha256:hashes.phase46??null}});
 add('phase51_decision_hash_binding',!!hashes.phase51&&p.phase51DecisionSha256===hashes.phase51,{proposal:p.phase51DecisionSha256??null,actual:hashes.phase51??null});
 add('phase50_phase46_hash_binding',!!hashes.phase50&&!!hashes.phase46&&p.phase50ReportSha256===hashes.phase50&&p.phase46ReportSha256===hashes.phase46,{proposal:{phase50ReportSha256:p.phase50ReportSha256??null,phase46ReportSha256:p.phase46ReportSha256??null},actual:{phase50ReportSha256:hashes.phase50??null,phase46ReportSha256:hashes.phase46??null}});
 add('approved_scope_exact_match',nonblank(d.approvedScope)&&p.scope===d.approvedScope,{approvedScope:d.approvedScope??null,proposalScope:p.scope??null});
 add('proposal_identity',nonblank(p.proposalId)&&nonblank(p.title),{proposalId:p.proposalId??null,title:p.title??null});
 add('owner_function_exact',nonblank(p.ownerFunction)&&!/[\n\r]/.test(p.ownerFunction),p.ownerFunction??null);
 const files=arr(p.permittedFiles),uniqueFiles=new Set(files);
 const filesSafe=files.length>0&&files.every(safeRepoPath)&&uniqueFiles.size===files.length;
 add('permitted_files_exact_and_safe',filesSafe,{permittedFiles:files,uniqueCount:uniqueFiles.size});
 const change=obj(p.changePlan),changed=arr(change.files);
 add('change_plan_within_scope',nonblank(change.description)&&changed.length>0&&changed.every(safeRepoPath)&&changed.every(f=>uniqueFiles.has(f))&&new Set(changed).size===changed.length,{descriptionPresent:nonblank(change.description),files:changed,permittedFiles:files});
 add('expected_behavior',nonblank(p.expectedBehavior),p.expectedBehavior??null);
 const tests=arr(p.regressionTests),testsValid=tests.length>0&&tests.every(t=>nonblank(obj(t).id)&&nonblank(obj(t).command)&&nonblank(obj(t).expected));
 add('regression_test_contract',testsValid,{count:tests.length});
 const independent=obj(p.independentVerification);
 add('independent_verification_plan',nonblank(independent.reviewerRole)&&nonblank(independent.method)&&arr(independent.requiredEvidence).length>0&&arr(independent.requiredEvidence).every(nonblank),independent);
 add('rollback_plan',nonblank(p.rollbackPlan),p.rollbackPlan??null);
 const forbidden=['patch','patchText','diff','apply','applyNow','commitNow','deployNow'];
 const forbiddenFields=forbidden.filter(k=>Object.prototype.hasOwnProperty.call(p,k)&&p[k]!==false&&p[k]!==null);
 add('no_patch_or_execution_payload',forbiddenFields.length===0,forbiddenFields);
 const runtimeFlags=['applyChanges','commitChanges','deployChanges','mutateRuntime'];
 const enabledFlags=runtimeFlags.filter(k=>p[k]===true||change[k]===true);
 add('no_execution_authority',enabledFlags.length===0,enabledFlags);
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW':'PROPOSAL_CONTRACT_REJECTED',checks,findings,sourceHashes:{phase51DecisionSha256:hashes.phase51??null,phase50ReportSha256:hashes.phase50??null,phase46ReportSha256:hashes.phase46??null},proposalSha256:hashes.proposal??null,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},decision:pass?'READY_FOR_INDEPENDENT_REVIEW':'REJECT',authority:{proposalPreparationOnly:true,runtimeMutationAllowed:false,patchApplicationAllowed:false,commitAllowed:false,deployAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false},interpretation:pass?'The proposal is bounded to the exact Phase51-approved scope and bound to the exact Phase51, Phase50 and Phase46 report bytes. It is ready for independent human review only.':'The proposal is incomplete, unbound, or outside the approved scope. Do not implement or apply it.'};
}
function selfTest(){
 const hashes={phase51:'h51',phase50:'h50',phase46:'h46',proposal:'hp'};
 const decision={status:'APPROVED_REPAIR_PROPOSAL_READY',decision:'APPROVE_PROPOSAL',reviewAccepted:true,repairProposalAuthorized:true,approvedScope:'Prepare proposal limited to populationOwner().',sourceHashes:{phase50ReportSha256:'h50',phase46ReportSha256:'h46'}};
 const proposal={proposalId:'POP-OWNER-001',title:'Bounded population owner correction',phase51DecisionSha256:'h51',phase50ReportSha256:'h50',phase46ReportSha256:'h46',scope:'Prepare proposal limited to populationOwner().',ownerFunction:'populationOwner()',permittedFiles:['index.html'],expectedBehavior:'Preserve owner selection while correcting the confirmed population regression.',changePlan:{description:'Inspect and propose a minimal correction only in the confirmed owner function.',files:['index.html']},regressionTests:[{id:'matched-horizon',command:'node scripts/run-matched-horizon.mjs',expected:'Exact state and population invariants match the accepted baseline.'}],independentVerification:{reviewerRole:'Independent verifier',method:'Re-run matched horizon tests from a clean checkout.',requiredEvidence:['stdout and stderr','exit code','input and output hashes']},rollbackPlan:'Revert the isolated owner-function change and rerun the complete matched-horizon suite.'};
 const phase46={status:'REPEATED_POPULATION_OWNER_PATH_CONFIRMED',replicates:[1,2,3].map(()=>({owner:{complete:true}}))};\n const fullDecision={...decision,checks:{a:{pass:true},b:{pass:true},c:{pass:true},human_policy_review:{pass:true}}};\n const good=validate({decision:fullDecision,phase46,proposal,hashes});
 const widened=validate({decision:fullDecision,phase46,proposal:{...proposal,scope:'Any runtime improvements',permittedFiles:['index.html','scripts/*.mjs']},hashes});
 const wrongHash=validate({decision:fullDecision,phase46,proposal:{...proposal,phase46ReportSha256:'wrong'},hashes});
 const unapproved=validate({decision:{...fullDecision,repairProposalAuthorized:false},phase46,proposal,hashes});
 const apply=validate({decision:fullDecision,phase46,proposal:{...proposal,applyNow:true},hashes});
 const pass=good.status==='PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW'&&widened.status==='PROPOSAL_CONTRACT_REJECTED'&&wrongHash.status==='PROPOSAL_CONTRACT_REJECTED'&&unapproved.status==='PROPOSAL_CONTRACT_REJECTED'&&apply.status==='PROPOSAL_CONTRACT_REJECTED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',good:good.status,widenedScope:widened.status,wrongHash:wrongHash.status,unapproved:unapproved.status,applyPayload:apply.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const keys=['phase51-report','phase50-report','phase46-report','proposal'];
 const missing=keys.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase52-repair-proposal-contract.mjs --phase51-report <decision.json> --phase50-report <validation.json> --phase46-report <closure.json> --proposal <proposal.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const hashes={phase51:await sha(files['phase51-report']),phase50:await sha(files['phase50-report']),phase46:await sha(files['phase46-report']),proposal:await sha(files.proposal)};
 const [decision,phase50,phase46,proposal]=await Promise.all([read(files['phase51-report']),read(files['phase50-report']),read(files['phase46-report']),read(files.proposal)]);
 const phase50Valid=phase50.status==='ARTIFACT_CHAIN_VALIDATED'&&Object.values(obj(phase50.checks)).length>0&&Object.values(obj(phase50.checks)).every(x=>obj(x).pass===true);
 const phase46HashMatches=obj(phase50.sourceHashes)['phase46-report']===hashes.phase46;
 const report=validate({decision,phase46,proposal,hashes});
 report.checks.phase50_actual_chain_valid={pass:phase50Valid,detail:{status:phase50.status??null}};
 report.checks.phase50_receipt_binds_phase46={pass:phase46HashMatches,detail:{recorded:obj(phase50.sourceHashes)['phase46-report']??null,actual:hashes.phase46}};
 if(!phase50Valid||!phase46HashMatches){report.status='PROPOSAL_CONTRACT_REJECTED';report.decision='REJECT';report.authority={proposalPreparationOnly:false,runtimeMutationAllowed:false,patchApplicationAllowed:false,commitAllowed:false,deployAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false};report.findings.push({check:'upstream_artifact_chain',detail:'Phase50 must be fully validated and its Phase46 source hash must match the supplied Phase46 report.'});}
 report.summary={checks:Object.keys(report.checks).length,passed:Object.values(report.checks).filter(x=>x.pass).length,failed:Object.values(report.checks).filter(x=>!x.pass).length};
 const out=String(args.out||'artifacts/phase52-repair-proposal-contract.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'PROPOSAL_CONTRACT_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

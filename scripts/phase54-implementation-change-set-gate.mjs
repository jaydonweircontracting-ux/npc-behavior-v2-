#!/usr/bin/env node
/** Phase54: authorize and verify a bounded implementation change-set. Read-only; never applies changes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const safePath=v=>text(v)&&!v.startsWith('/')&&!v.includes('\\')&&!v.split('/').some(x=>!x||x==='.'||x==='..')&&!/[{}*?\[\]]/.test(v);
function validate({phase53,phase52,proposal,changeSet,authorization,hashes}){
 const p53=obj(phase53),p52=obj(phase52),p=obj(proposal),c=obj(changeSet),a=obj(authorization),checks={},findings=[];
 const add=(k,pass,detail)=>{checks[k]={pass,detail};if(!pass)findings.push({check:k,detail});};
 add('phase53_independent_review_accepted',p53.status==='INDEPENDENT_REVIEW_ACCEPTED_PLANNING_ONLY'&&obj(p53.authority).implementationPlanningOnly===true&&obj(p53.authority).implementationAllowed===false,{status:p53.status??null,authority:p53.authority??null});
 add('phase53_binds_phase52_and_proposal',obj(p53.sourceHashes).phase52ReportSha256===hashes.phase52&&obj(p53.sourceHashes).proposalSha256===hashes.proposal&&p52.proposalSha256===hashes.proposal,{phase53:p53.sourceHashes??null,actual:{phase52:hashes.phase52??null,proposal:hashes.proposal??null},phase52ProposalHash:p52.proposalSha256??null});
 add('phase52_contract_ready',p52.status==='PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW'&&p52.decision==='READY_FOR_INDEPENDENT_REVIEW'&&obj(p52.authority).runtimeMutationAllowed===false,{status:p52.status??null,decision:p52.decision??null});
 add('phase52_proposal_binding',p52.proposalSha256===hashes.proposal&&obj(p52.sourceHashes).phase51DecisionSha256===p.phase51DecisionSha256,{phase52ProposalHash:p52.proposalSha256??null,proposalPhase51Hash:p.phase51DecisionSha256??null});
 add('explicit_implementation_authorization',a.decision==='AUTHORIZE_BOUNDED_IMPLEMENTATION'&&a.authorized===true&&text(a.authorizer)&&text(a.authorizerRole)&&text(a.authorizedAt)&&text(a.rationale),{decision:a.decision??null,authorized:a.authorized===true,authorizer:a.authorizer??null,role:a.authorizerRole??null,authorizedAt:a.authorizedAt??null});
 add('authorization_hash_binding',a.phase53ReportSha256===hashes.phase53&&a.proposalSha256===hashes.proposal&&a.changeSetSha256===hashes.changeSet,{authorization:{phase53ReportSha256:a.phase53ReportSha256??null,proposalSha256:a.proposalSha256??null,changeSetSha256:a.changeSetSha256??null},actual:{phase53ReportSha256:hashes.phase53??null,proposalSha256:hashes.proposal??null,changeSetSha256:hashes.changeSet??null}});
 add('authorization_scope_binding',text(a.approvedScope)&&a.approvedScope===p.scope&&a.ownerFunction===p.ownerFunction,{authorizedScope:a.approvedScope??null,proposalScope:p.scope??null,authorizedOwner:a.ownerFunction??null,proposalOwner:p.ownerFunction??null});
 add('single_owner_function',text(c.ownerFunction)&&c.ownerFunction===p.ownerFunction&&!/[\n\r]/.test(c.ownerFunction),{proposal:p.ownerFunction??null,changeSet:c.ownerFunction??null});
 const allowed=arr(p.permittedFiles),changed=arr(c.files),unique=new Set(changed);
 add('change_set_files_within_approved_paths',changed.length>0&&changed.every(safePath)&&changed.every(x=>allowed.includes(x))&&unique.size===changed.length,{approved:allowed,changeSet:changed});
 add('change_set_description_and_expected_behavior',text(c.description)&&text(c.expectedBehavior)&&c.expectedBehavior===p.expectedBehavior,{descriptionPresent:text(c.description),expectedBehaviorMatches:c.expectedBehavior===p.expectedBehavior});
 const tests=arr(c.tests),testsOk=tests.length>0&&tests.every(t=>text(obj(t).id)&&text(obj(t).beforeCommand)&&text(obj(t).afterCommand)&&text(obj(t).expected)&&text(obj(t).baselineSha256));
 add('before_after_regression_contract',testsOk,{count:tests.length,tests:tests.map(t=>({id:obj(t).id,hasBefore:text(obj(t).beforeCommand),hasAfter:text(obj(t).afterCommand),hasBaselineHash:text(obj(t).baselineSha256)}))});
 const independent=obj(c.independentVerification);
 add('independent_post_change_verification',text(independent.reviewerRole)&&text(independent.method)&&arr(independent.requiredEvidence).length>0&&arr(independent.requiredEvidence).every(text),independent);
 add('rollback_plan',text(c.rollbackPlan)&&text(c.rollbackVerification),{rollbackPlanPresent:text(c.rollbackPlan),rollbackVerificationPresent:text(c.rollbackVerification)});
 const forbidden=['patch','patchText','diff','apply','applyNow','commitNow','deployNow','commandsToExecute'];
 const forbiddenFields=forbidden.filter(k=>Object.prototype.hasOwnProperty.call(c,k)&&c[k]!==false&&c[k]!==null);
 const enabled=['applyChanges','commitChanges','deployChanges','mutateRuntime'].filter(k=>c[k]===true);
 add('no_patch_or_execution_payload',forbiddenFields.length===0&&enabled.length===0,{forbiddenFields,enabled});
 const pass=findings.length===0;
 return{schemaVersion:1,status:pass?'IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW':'IMPLEMENTATION_CHANGESET_REJECTED',checks,findings,sourceHashes:{phase53ReportSha256:hashes.phase53??null,phase52ReportSha256:hashes.phase52??null,proposalSha256:hashes.proposal??null,changeSetSha256:hashes.changeSet??null,authorizationSha256:hashes.authorization??null},authorizedChangeSet:{ownerFunction:c.ownerFunction??null,scope:p.scope??null,files:arr(c.files),description:c.description??null,expectedBehavior:c.expectedBehavior??null,tests:arr(c.tests),independentVerification:obj(c.independentVerification),rollbackPlan:c.rollbackPlan??null,rollbackVerification:c.rollbackVerification??null},summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{boundedChangeSetReviewOnly:pass,codeExecutionAllowed:false,runtimeMutationAllowed:false,patchApplicationAllowed:false,commitAllowed:false,deployAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false},interpretation:pass?'The exact change-set has explicit authorization and is ready for a separate execution review. This verifier has not executed or applied any change.':'The change-set is incomplete, unbound, unapproved, or outside scope. Do not execute or apply it.'};
}
function selfTest(){
 const hashes={phase53:'h53',phase52:'h52',proposal:'hp',changeSet:'hc',authorization:'ha'};
 const phase52={status:'PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW',decision:'READY_FOR_INDEPENDENT_REVIEW',proposalSha256:'hp',sourceHashes:{phase51DecisionSha256:'h51'},authority:{runtimeMutationAllowed:false}};
 const phase53={status:'INDEPENDENT_REVIEW_ACCEPTED_PLANNING_ONLY',sourceHashes:{phase52ReportSha256:'h52',proposalSha256:'hp'},authority:{implementationPlanningOnly:true,implementationAllowed:false}};
 const proposal={phase51DecisionSha256:'h51',scope:'Only populationOwner()',ownerFunction:'populationOwner()',permittedFiles:['index.html'],expectedBehavior:'Maintain deterministic population owner selection.'};
 const changeSet={ownerFunction:'populationOwner()',files:['index.html'],description:'Isolated owner correction',expectedBehavior:proposal.expectedBehavior,tests:[{id:'year-horizon',beforeCommand:'node test-before.mjs',afterCommand:'node test-after.mjs',expected:'Exact matched horizon invariants',baselineSha256:'baselinehash'}],independentVerification:{reviewerRole:'Independent verifier',method:'Clean-checkout matched horizon rerun',requiredEvidence:['stdout','stderr','exit code','state hashes']},rollbackPlan:'Revert the isolated change.',rollbackVerification:'Re-run the baseline and candidate matrix.'};
 const authorization={decision:'AUTHORIZE_BOUNDED_IMPLEMENTATION',authorized:true,authorizer:'Project owner',authorizerRole:'Owner',authorizedAt:'2027-01-01T00:00:00Z',rationale:'Explicitly authorize this exact bounded change-set.',phase53ReportSha256:'h53',proposalSha256:'hp',changeSetSha256:'hc',approvedScope:proposal.scope,ownerFunction:proposal.ownerFunction};
 const good=validate({phase53,phase52,proposal,changeSet,authorization,hashes});
 const widened=validate({phase53,phase52,proposal,changeSet:{...changeSet,files:['index.html','scripts/phase52.mjs']},authorization,hashes});
 const stale=validate({phase53,phase52,proposal,changeSet,authorization:{...authorization,changeSetSha256:'stale'},hashes});
 const noAuth=validate({phase53,phase52,proposal,changeSet,authorization:{...authorization,authorized:false},hashes});
 const apply=validate({phase53,phase52,proposal,changeSet:{...changeSet,applyNow:true},authorization,hashes});
 const missingPhase51=validate({phase53,phase52,proposal:{...proposal,phase51DecisionSha256:undefined},changeSet,authorization,hashes});
 const pass=good.status==='IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW'&&[widened,stale,noAuth,apply,missingPhase51].every(x=>x.status==='IMPLEMENTATION_CHANGESET_REJECTED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,widened:widened.status,staleHash:stale.status,missingAuthorization:noAuth.status,applyPayload:apply.status,missingPhase51DecisionHash:missingPhase51.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 const keys=['phase53-report','phase52-report','proposal','change-set','authorization'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase54-implementation-change-set-gate.mjs --phase53-report <review.json> --phase52-report <contract.json> --proposal <proposal.json> --change-set <change-set.json> --authorization <authorization.json> [--out <report.json>]');process.exitCode=2;return;}
 const files=Object.fromEntries(keys.map(k=>[k,String(args[k])]));
 const hashes={phase53:await sha(files['phase53-report']),phase52:await sha(files['phase52-report']),proposal:await sha(files.proposal),changeSet:await sha(files['change-set']),authorization:await sha(files.authorization)};
 const [phase53,phase52,proposal,changeSet,authorization]=await Promise.all(keys.map(k=>read(files[k])));
 const report=validate({phase53,phase52,proposal,changeSet,authorization,hashes});
 const out=String(args.out||'artifacts/phase54-implementation-change-set-gate.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'IMPLEMENTATION_CHANGESET_REJECTED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

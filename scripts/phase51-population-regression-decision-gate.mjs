#!/usr/bin/env node
/** Phase51: policy decision gate for a validated population-regression evidence chain. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
function decide({phase50,phase46,review,phase50Hash,phase46Hash}){
 const checks={},findings=[];
 const add=(k,pass,detail)=>{checks[k]={pass,detail};if(!pass)findings.push({check:k,detail});};
 const p50=obj(phase50),p46=obj(phase46),r=obj(review);
 const p50Checks=obj(p50.checks),failedChecks=Object.entries(p50Checks).filter(([,v])=>obj(v).pass!==true).map(([k])=>k);
 add('phase50_chain_validated',p50.status==='ARTIFACT_CHAIN_VALIDATED'&&Object.keys(p50Checks).length>0&&failedChecks.length===0,{status:p50.status??null,failedChecks});
 add('phase50_phase46_hash_binding',!!phase50Hash&&!!phase46Hash&&String(obj(p50.sourceHashes)['phase46-report']??'')===String(phase46Hash),{recorded:obj(p50.sourceHashes)['phase46-report']??null,actual:phase46Hash??null});
 const status=String(p46.status??'');
 const confirmed=status==='REPEATED_POPULATION_OWNER_PATH_CONFIRMED';
 const candidate=status==='POPULATION_CAUSAL_CANDIDATE';
 const validFinding=confirmed||candidate;
 add('phase46_finding_supported',validFinding,{status});
 if(!checks.phase50_chain_validated.pass||!checks.phase50_phase46_hash_binding.pass||!validFinding){
  return{schemaVersion:1,sourceHashes:{phase50ReportSha256:phase50Hash??null,phase46ReportSha256:phase46Hash??null},status:'DECISION_BLOCKED_INVALID_OR_INCOMPLETE_EVIDENCE',checks,findings,decision:'BLOCKED',phase46Status:status,reviewAccepted:false,repairProposalAuthorized:false,
   nextEvidence:['Repair the failed Phase50 provenance/identity checks or obtain a supported Phase46 report.'],safety:{runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false}};
 }
 if(!confirmed){
  return{schemaVersion:1,sourceHashes:{phase50ReportSha256:phase50Hash??null,phase46ReportSha256:phase46Hash??null},status:'INVESTIGATION_REQUIRED_CANDIDATE_ONLY',checks,findings,decision:'INVESTIGATE',phase46Status:status,reviewAccepted:false,repairProposalAuthorized:false,
   nextEvidence:['Repeat the same first-divergence owner path across at least three valid independent replicates.','Reconcile population ledgers and person-impact IDs.','Complete owner/write-site review before requesting a policy decision.'],safety:{runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false}};
 }
 const reviewChecks={
  explicitApproval:r.decision==='APPROVE_REPAIR_PROPOSAL',
  reviewer:nonblank(r.reviewer),
  reviewedAt:nonblank(r.reviewedAt),
  rationale:nonblank(r.rationale),
  scope:nonblank(r.proposedScope),
  rollback:nonblank(r.rollbackPlan),
  phase50Binding:!!phase50Hash&&String(r.phase50Sha256??'')===String(phase50Hash),
  phase46Binding:!!phase46Hash&&String(r.phase46Sha256??'')===String(phase46Hash),
  ownerReviewed:arr(p46.replicates).length===3&&arr(p46.replicates).every(x=>obj(x.owner).complete===true)
 };
 const reviewPass=Object.values(reviewChecks).every(Boolean);
 add('human_policy_review',reviewPass,reviewChecks);
 return{schemaVersion:1,sourceHashes:{phase50ReportSha256:phase50Hash??null,phase46ReportSha256:phase46Hash??null},status:reviewPass?'APPROVED_REPAIR_PROPOSAL_READY':'OWNER_PATH_CONFIRMED_REVIEW_REQUIRED',checks,findings,decision:reviewPass?'APPROVE_PROPOSAL':'HOLD_FOR_HUMAN_REVIEW',
  phase46Status:status,reviewAccepted:reviewPass,repairProposalAuthorized:reviewPass,
  approvedScope:reviewPass?r.proposedScope:null,reviewer:reviewPass?r.reviewer:null,reviewedAt:reviewPass?r.reviewedAt:null,
  boundary:'Approval authorizes preparation/review of a bounded repair proposal only. It does not authorize editing runtime, changing RNG/scheduler semantics, committing, deploying, or applying a patch.',
  nextEvidence:reviewPass?['Prepare a separate minimal repair proposal tied to the reviewed owner/write sites.','Require an independent regression test and explicit approval before any runtime edit.']:['Obtain a named human reviewer decision explicitly approving a repair proposal.','Bind the review to the exact Phase50 and Phase46 SHA-256 values.','Include rationale, bounded scope and rollback plan.'],
  safety:{runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false,proposalOnly:true}};
}
function selfTest(){
 const phase46={status:'REPEATED_POPULATION_OWNER_PATH_CONFIRMED',replicates:[1,2,3].map(()=>({owner:{complete:true}}))};
 const phase50={status:'ARTIFACT_CHAIN_VALIDATED',checks:{a:{pass:true},b:{pass:true}},sourceHashes:{'phase46-report':'p46hash'}};
 const review={decision:'APPROVE_REPAIR_PROPOSAL',reviewer:'Human reviewer',reviewedAt:'2027-01-01T00:00:00Z',rationale:'Confirmed regression owner path requires bounded correction.',proposedScope:'Prepare proposal limited to the reviewed population owner function.',rollbackPlan:'Revert the isolated change and rerun the matched horizon suite.',phase50Sha256:'p50hash',phase46Sha256:'p46hash'};
 const valid=decide({phase50,phase46,review,phase50Hash:'p50hash',phase46Hash:'p46hash'});
 const noReview=decide({phase50,phase46,review:{},phase50Hash:'p50hash',phase46Hash:'p46hash'});
 const candidate=decide({phase50,phase46:{status:'POPULATION_CAUSAL_CANDIDATE'},review,phase50Hash:'p50hash',phase46Hash:'p46hash'});
 const badChain=decide({phase50:{...phase50,status:'ARTIFACT_CHAIN_REJECTED'},phase46,review,phase50Hash:'p50hash',phase46Hash:'p46hash'});
 const swapped=decide({phase50,phase46,review:{...review,phase46Sha256:'wrong'},phase50Hash:'p50hash',phase46Hash:'p46hash'});
 const pass=valid.status==='APPROVED_REPAIR_PROPOSAL_READY'&&noReview.status==='OWNER_PATH_CONFIRMED_REVIEW_REQUIRED'&&candidate.status==='INVESTIGATION_REQUIRED_CANDIDATE_ONLY'&&badChain.status==='DECISION_BLOCKED_INVALID_OR_INCOMPLETE_EVIDENCE'&&swapped.status==='OWNER_PATH_CONFIRMED_REVIEW_REQUIRED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',approved:valid.status,noReview:noReview.status,candidate:candidate.status,badChain:badChain.status,swappedReview:swapped.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test']){selfTest();return;}
 if(!args['phase50-report']||!args['phase46-report']){console.error('Usage: node scripts/phase51-population-regression-decision-gate.mjs --phase50-report <validation.json> --phase46-report <closure.json> [--review <human-review.json>] [--out <decision.json>]');process.exitCode=2;return;}
 const phase50Path=String(args['phase50-report']),phase46Path=String(args['phase46-report']),reviewPath=args.review?String(args.review):null;
 const [phase50,phase46,review]=await Promise.all([read(phase50Path),read(phase46Path),reviewPath?read(reviewPath):Promise.resolve({})]);
 const phase50Hash=await sha(phase50Path),phase46Hash=await sha(phase46Path);
 const report=decide({phase50,phase46,review,phase50Hash,phase46Hash}),out=String(args.out||'artifacts/phase51-population-regression-decision.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='APPROVED_REPAIR_PROPOSAL_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'DECISION_BLOCKED_INVALID_OR_INCOMPLETE_EVIDENCE',error:String(e?.stack||e)},null,2));process.exitCode=2;});

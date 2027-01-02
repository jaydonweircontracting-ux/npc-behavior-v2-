#!/usr/bin/env node
/** Phase53: verify an independent human review receipt for a Phase52 proposal. Read-only. */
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
async function review({phase52,proposal,receipt,phase52Hash,proposalHash}){
 const p52=obj(phase52),p=obj(proposal),r=obj(receipt),checks={},findings=[];
 const add=(k,pass,detail)=>{checks[k]={pass,detail};if(!pass)findings.push({check:k,detail});};
 add('phase52_contract_ready',p52.status==='PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW'&&p52.decision==='READY_FOR_INDEPENDENT_REVIEW'&&obj(p52.authority).runtimeMutationAllowed===false&&obj(p52.authority).patchApplicationAllowed===false,{status:p52.status??null,decision:p52.decision??null,authority:p52.authority??null});
 add('phase52_source_hashes',!!phase52Hash&&!!proposalHash&&p52.proposalSha256===proposalHash,{recorded:p52.proposalSha256??null,actual:proposalHash??null});
 add('review_receipt_hash_binding',r.phase52ReportSha256===phase52Hash&&r.proposalSha256===proposalHash,{receipt:{phase52ReportSha256:r.phase52ReportSha256??null,proposalSha256:r.proposalSha256??null},actual:{phase52ReportSha256:phase52Hash??null,proposalSha256:proposalHash??null}});
 add('reviewer_identity',text(r.reviewer)&&text(r.reviewerRole)&&text(r.reviewedAt)&&text(r.rationale),{reviewer:r.reviewer??null,reviewerRole:r.reviewerRole??null,reviewedAt:r.reviewedAt??null,rationalePresent:text(r.rationale)});
 add('independent_reviewer',text(r.reviewer)&&(!text(p.author)||r.reviewer.toLowerCase()!==p.author.toLowerCase()),{reviewer:r.reviewer??null,proposalAuthor:p.author??null});
 const evidence=arr(r.independentEvidence);
 const evidenceOk=evidence.length>0&&evidence.every(e=>text(obj(e).path)&&text(obj(e).sha256)&&text(obj(e).description)&&obj(e).verified===true);
 add('independent_evidence_manifest',evidenceOk,{count:evidence.length,entries:evidence.map(e=>({path:obj(e).path??null,sha256:obj(e).sha256??null,verified:obj(e).verified===true}))});
 const accepted=r.decision==='ACCEPT_FOR_IMPLEMENTATION_PLANNING';
 const rejected=r.decision==='REQUEST_CHANGES';
 add('review_decision',accepted||rejected,{decision:r.decision??null});
 const pass=findings.length===0&&accepted;
 return{schemaVersion:1,status:pass?'INDEPENDENT_REVIEW_ACCEPTED_PLANNING_ONLY':findings.length?'INDEPENDENT_REVIEW_RECEIPT_REJECTED':'PROPOSAL_CHANGES_REQUESTED',checks,findings,sourceHashes:{phase52ReportSha256:phase52Hash??null,proposalSha256:proposalHash??null},reviewer:text(r.reviewer)?r.reviewer:null,decision:r.decision??null,summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},authority:{implementationPlanningOnly:pass,implementationAllowed:false,runtimeMutationAllowed:false,patchApplicationAllowed:false,commitAllowed:false,deployAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false},interpretation:pass?'An independent human accepted the exact proposal for implementation planning only. A separate explicit authorization and implementation review are still required before any code changes.':'The independent review receipt is incomplete, unbound, or requests changes. No implementation work is authorized.'};
}
async function main(){
 if(args['self-test']){
  const phase52={status:'PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW',decision:'READY_FOR_INDEPENDENT_REVIEW',proposalSha256:'hp',authority:{runtimeMutationAllowed:false,patchApplicationAllowed:false}};
  const proposal={author:'proposal-author'},receipt={decision:'ACCEPT_FOR_IMPLEMENTATION_PLANNING',reviewer:'independent-reviewer',reviewerRole:'Independent verifier',reviewedAt:'2027-01-01T00:00:00Z',rationale:'Scope and evidence reviewed.',phase52ReportSha256:'h52',proposalSha256:'hp',independentEvidence:[{path:'evidence.json',sha256:'he',description:'Independent test result',verified:true}]};
  const good=await review({phase52,proposal,receipt,phase52Hash:'h52',proposalHash:'hp'});
  const wrong=await review({phase52,proposal,receipt:{...receipt,proposalSha256:'wrong'},phase52Hash:'h52',proposalHash:'hp'});
  const same=await review({phase52,proposal,receipt:{...receipt,reviewer:'proposal-author'},phase52Hash:'h52',proposalHash:'hp'});
  const requested=await review({phase52,proposal,receipt:{...receipt,decision:'REQUEST_CHANGES'},phase52Hash:'h52',proposalHash:'hp'});
  const pass=good.status==='INDEPENDENT_REVIEW_ACCEPTED_PLANNING_ONLY'&&wrong.status==='INDEPENDENT_REVIEW_RECEIPT_REJECTED'&&same.status==='INDEPENDENT_REVIEW_RECEIPT_REJECTED'&&requested.status==='PROPOSAL_CHANGES_REQUESTED';
  console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',accepted:good.status,wrongHash:wrong.status,sameReviewer:same.status,changesRequested:requested.status},null,2));process.exitCode=pass?0:1;return;
 }
 const keys=['phase52-report','proposal','review'];
 if(keys.some(k=>!args[k])){console.error('Usage: node scripts/phase53-independent-review-receipt.mjs --phase52-report <contract.json> --proposal <proposal.json> --review <review.json> [--out <report.json>]');process.exitCode=2;return;}
 const phase52Path=String(args['phase52-report']),proposalPath=String(args.proposal),reviewPath=String(args.review);
 const [phase52,proposal,receipt]=await Promise.all([read(phase52Path),read(proposalPath),read(reviewPath)]);
 const phase52Hash=await sha(phase52Path),proposalHash=await sha(proposalPath);
 const report=await review({phase52,proposal,receipt,phase52Hash,proposalHash});
 const evidence=arr(receipt.independentEvidence),evidenceChecks=[];
 for(const item of evidence){
  const file=String(obj(item).path||'');
  try{const actual=await sha(file);evidenceChecks.push({path:file,pass:actual===item.sha256,expected:item.sha256,actual});}
  catch(error){evidenceChecks.push({path:file,pass:false,expected:item.sha256,actual:null,error:String(error?.message||error)});}
 }
 report.checks.independent_evidence_files={pass:evidenceChecks.length>0&&evidenceChecks.every(x=>x.pass),detail:evidenceChecks};
 if(!report.checks.independent_evidence_files.pass){report.status='INDEPENDENT_REVIEW_RECEIPT_REJECTED';report.authority={implementationPlanningOnly:false,implementationAllowed:false,runtimeMutationAllowed:false,patchApplicationAllowed:false,commitAllowed:false,deployAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false};report.findings.push({check:'independent_evidence_files',detail:'At least one evidence file is missing or its SHA-256 does not match the review receipt.'});}
 report.summary={checks:Object.keys(report.checks).length,passed:Object.values(report.checks).filter(x=>x.pass).length,failed:Object.values(report.checks).filter(x=>!x.pass).length};
 const out=String(args.out||'artifacts/phase53-independent-review-receipt.json');
 await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='INDEPENDENT_REVIEW_ACCEPTED_PLANNING_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'INDEPENDENT_REVIEW_RECEIPT_REJECTED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

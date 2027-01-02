#!/usr/bin/env node
/** Phase72: assemble a proposal-only packet after independent relocation replay and explicit Phase51 human approval. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
function build({phase71,phase51,phase46Hash,phase50Hash,phase51Hash}){
 const checks={},findings=[];
 const add=(k,pass,detail)=>{checks[k]={pass,detail};if(!pass)findings.push({check:k,detail});};
 const p71=obj(phase71),p51=obj(phase51),review=obj(obj(p51.checks).human_policy_review),detail=obj(review.detail);
 add('relocation_replay_equivalent',p71.status==='PHASE71_RELOCATION_REPLAY_EQUIVALENT'&&Object.keys(obj(p71.checks)).length>0&&Object.values(obj(p71.checks)).every(x=>obj(x).pass===true),{status:p71.status??null});
 add('phase51_report_bound_to_replay',p71.decision?.phase51ReportSha256===phase51Hash&&p71.decision?.phase51Status===p51.status,{replayHash:p71.decision?.phase51ReportSha256??null,actualHash:phase51Hash??null,replayStatus:p71.decision?.phase51Status??null,decisionStatus:p51.status??null});
 add('explicit_human_approval',p51.status==='APPROVED_REPAIR_PROPOSAL_READY'&&p51.decision==='APPROVE_PROPOSAL'&&p51.reviewAccepted===true&&p51.repairProposalAuthorized===true,{status:p51.status??null,decision:p51.decision??null,reviewAccepted:p51.reviewAccepted??false,proposalAuthorized:p51.repairProposalAuthorized??false});
 add('reviewer_and_scope_present',nonblank(p51.reviewer)&&nonblank(p51.reviewedAt)&&nonblank(p51.approvedScope),{reviewer:p51.reviewer??null,reviewedAt:p51.reviewedAt??null,approvedScope:p51.approvedScope??null});
 add('review_checklist_complete',review.pass===true&&['explicitApproval','reviewer','reviewedAt','rationale','scope','rollback','phase50Binding','phase46Binding','ownerReviewed'].every(k=>detail[k]===true),detail);
 add('phase51_phase50_hash_exact',p51.sourceHashes?.phase50ReportSha256===phase50Hash,{recorded:p51.sourceHashes?.phase50ReportSha256??null,actual:phase50Hash??null});
 add('phase51_phase46_hash_exact',p51.sourceHashes?.phase46ReportSha256===phase46Hash,{recorded:p51.sourceHashes?.phase46ReportSha256??null,actual:phase46Hash??null});
 add('proposal_only_safety_boundary',obj(p51.safety).runtimeMutationAllowed===false&&obj(p51.safety).automaticFixAllowed===false&&obj(p51.safety).proposalOnly===true,{safety:p51.safety??null});
 const status=findings.length?'REPAIR_PROPOSAL_PACKET_BLOCKED':'REPAIR_PROPOSAL_PACKET_READY';
 return{schemaVersion:1,status,sourceHashes:{phase71ReportSha256:phase71.sourceHash??null,phase51ReportSha256:phase51Hash,phase46ReportSha256:phase46Hash,phase50ReportSha256:phase50Hash},checks,findings,proposal:status==='REPAIR_PROPOSAL_PACKET_READY'?{reviewer:p51.reviewer,reviewedAt:p51.reviewedAt,approvedScope:p51.approvedScope,phase46Status:p51.phase46Status,phase46ReportSha256:phase46Hash,phase50ReportSha256:phase50Hash,reviewChecklist:{rationaleReviewed:detail.rationale===true,rollbackPlanProvided:detail.rollback===true,ownerPathReviewed:detail.ownerReviewed===true},boundary:'This packet authorizes proposal preparation and independent review only. It does not authorize runtime edits, commits, merges, RNG/scheduler changes, or deployment.'}:null,safety:{runtimeMutationAllowed:false,automaticFixAllowed:false,commitAllowed:false,deploymentAllowed:false,proposalPreparationOnly:true},summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length}};
}
async function selfTest(){
 const p46Hash='f46',p50Hash='f50',p51Hash='f51';
 const phase51={status:'APPROVED_REPAIR_PROPOSAL_READY',decision:'APPROVE_PROPOSAL',reviewAccepted:true,repairProposalAuthorized:true,reviewer:'Independent reviewer',reviewedAt:'2027-01-01T00:00:00Z',approvedScope:'Prepare a proposal limited to the reviewed owner path.',phase46Status:'REPEATED_POPULATION_OWNER_PATH_CONFIRMED',sourceHashes:{phase46ReportSha256:p46Hash,phase50ReportSha256:p50Hash},checks:{human_policy_review:{pass:true,detail:{explicitApproval:true,reviewer:true,reviewedAt:true,rationale:true,scope:true,rollback:true,phase50Binding:true,phase46Binding:true,ownerReviewed:true}}},safety:{runtimeMutationAllowed:false,automaticFixAllowed:false,proposalOnly:true}};
 const phase71={status:'PHASE71_RELOCATION_REPLAY_EQUIVALENT',checks:{x:{pass:true}},decision:{phase51ReportSha256:p51Hash,phase51Status:phase51.status}};
 const good=build({phase71,phase51,phase46Hash:p46Hash,phase50Hash:p50Hash,phase51Hash:p51Hash});
 const noApproval=build({phase71:{...phase71,decision:{...phase71.decision,phase51Status:'OWNER_PATH_CONFIRMED_REVIEW_REQUIRED'}},phase51:{...phase51,status:'OWNER_PATH_CONFIRMED_REVIEW_REQUIRED',decision:'HOLD_FOR_HUMAN_REVIEW',reviewAccepted:false,repairProposalAuthorized:false},phase46Hash:p46Hash,phase50Hash:p50Hash,phase51Hash:p51Hash});
 const drift=build({phase71,phase51,phase46Hash:'wrong',phase50Hash:p50Hash,phase51Hash:'wrong'});
 const pass=good.status==='REPAIR_PROPOSAL_PACKET_READY'&&noApproval.status==='REPAIR_PROPOSAL_PACKET_BLOCKED'&&drift.status==='REPAIR_PROPOSAL_PACKET_BLOCKED';
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',approved:good.status,noApproval:noApproval.status,hashDrift:drift.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase71-report','phase51-report','phase46-report','phase50-report','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase72-repair-proposal-packet-gate.mjs --phase71-report <equivalence.json> --phase51-report <decision.json> --phase46-report <closure.json> --phase50-report <chain-validation.json> --out <proposal-packet.json>');process.exitCode=2;return;}
 const [phase71,phase51,phase46Hash,phase50Hash,phase51Hash]=await Promise.all([read(String(args['phase71-report'])),read(String(args['phase51-report'])),sha(String(args['phase46-report'])),sha(String(args['phase50-report'])),sha(String(args['phase51-report']))]);
 const phase71Hash=await sha(String(args['phase71-report']));
 const report=build({phase71:{...phase71,sourceHash:phase71Hash},phase51,phase46Hash,phase50Hash,phase51Hash});
 const out=String(args.out);await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='REPAIR_PROPOSAL_PACKET_READY'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'REPAIR_PROPOSAL_PACKET_BLOCKED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

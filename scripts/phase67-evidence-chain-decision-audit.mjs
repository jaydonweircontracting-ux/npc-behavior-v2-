#!/usr/bin/env node
/** Phase67: independently bind Phase66, Phase47/46/48, Phase50 and Phase51 artifacts by exact SHA-256. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const sha=async f=>crypto.createHash('sha256').update(await fs.readFile(f)).digest('hex');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const same=(a,b)=>a!==undefined&&a!==null&&b!==undefined&&b!==null&&String(a)===String(b);
const dataKeyByInput={'phase66-receipt':'phase66','phase44-input':'phase44Input','phase44-report':'phase44Report','phase45-input':'phase45Input','phase45-report':'phase45Report','phase47-report':'phase47','phase46-report':'phase46','phase48-receipt':'phase48','phase50-report':'phase50','phase51-report':'phase51'};
function audit(d,h){
 const findings=[],checks={};
 const add=(name,pass,detail)=>{checks[name]={pass,detail};if(!pass)findings.push({check:name,detail});};
 const p66=obj(d.phase66),p47=obj(d.phase47),p46=obj(d.phase46),p48=obj(d.phase48),p50=obj(d.phase50),p51=obj(d.phase51);
 const r66=obj(p66.runs),r66a=obj(r66.phase44),r66b=obj(r66.phase45);
 const a66=obj(p66.phase65),a66checks=obj(a66.checks);
 add('phase66_accepted',p66.status==='PHASE44_45_AUDITORS_ACCEPTED'&&r66a.accepted===true&&r66b.accepted===true,{status:p66.status??null,phase44:r66a.status??null,phase45:r66b.status??null});
 add('phase66_phase65_input_hashes',same(obj(p66.phase65).inputHashes?.phase44,h['phase44-input'])&&same(obj(p66.phase65).inputHashes?.phase45,h['phase45-input']),{receipt:obj(p66.phase65).inputHashes??null,actual:{phase44:h['phase44-input'],phase45:h['phase45-input']}});
 add('phase66_auditor_output_hashes',same(r66a.reportSha256,h['phase44-report'])&&same(r66b.reportSha256,h['phase45-report']),{receipt:{phase44:r66a.reportSha256??null,phase45:r66b.reportSha256??null},actual:{phase44:h['phase44-report'],phase45:h['phase45-report']}});
 add('phase66_report_statuses',r66a.accepted===true&&r66b.accepted===true&&r66a.status&&r66b.status,{phase44:r66a.status??null,phase45:r66b.status??null});
 add('phase47_adapter_ready',p47.status==='ADAPTER_READY'&&arr(p47.replicates).length===3,{status:p47.status??null,replicates:arr(p47.replicates).length});
 add('phase46_report_present',!!p46.status&&arr(p46.replicates).length===3,{status:p46.status??null,replicates:arr(p46.replicates).length});
 add('phase48_binds_phase47',same(obj(p48.adapter).reportSha256,h['phase47-report'])&&same(obj(p48.adapter).status,p47.status),{receiptHash:obj(p48.adapter).reportSha256??null,actualHash:h['phase47-report'],receiptStatus:obj(p48.adapter).status??null,actualStatus:p47.status??null});
 add('phase48_binds_phase46',same(obj(p48.phase46).reportSha256,h['phase46-report'])&&same(obj(p48.phase46).status,p46.status),{receiptHash:obj(p48.phase46).reportSha256??null,actualHash:h['phase46-report'],receiptStatus:obj(p48.phase46).status??null,actualStatus:p46.status??null});
 add('phase48_completed',p48.phase46?.invoked===true&&['PHASE46_CONFIRMED_PATH_REVIEW_REQUIRED','PHASE46_COMPLETED_REVIEW_REQUIRED'].includes(p48.status),{status:p48.status??null,phase46Invoked:p48.phase46?.invoked===true});
 const expected50={'phase44-input':h['phase44-input'],'phase44-report':h['phase44-report'],'phase45-input':h['phase45-input'],'phase45-report':h['phase45-report'],'phase47-report':h['phase47-report'],'phase46-report':h['phase46-report']};
 const source50=obj(p50.sourceHashes);
 for(const [k,v] of Object.entries(expected50))add('phase50_exact_source_'+k,same(source50[k],v),{recorded:source50[k]??null,actual:v});
 add('phase50_validated',p50.status==='ARTIFACT_CHAIN_VALIDATED'&&Object.keys(obj(p50.checks)).length>0&&Object.values(obj(p50.checks)).every(x=>obj(x).pass===true),{status:p50.status??null,checkCount:Object.keys(obj(p50.checks)).length,failed:Object.entries(obj(p50.checks)).filter(([,x])=>obj(x).pass!==true).map(([k])=>k)});
 add('phase51_binds_phase50',same(obj(p51.sourceHashes).phase50ReportSha256,h['phase50-report']),{recorded:obj(p51.sourceHashes).phase50ReportSha256??null,actual:h['phase50-report']});
 add('phase51_binds_phase46',same(obj(p51.sourceHashes).phase46ReportSha256,h['phase46-report']),{recorded:obj(p51.sourceHashes).phase46ReportSha256??null,actual:h['phase46-report']});
 const valid51=['APPROVED_REPAIR_PROPOSAL_READY','OWNER_PATH_CONFIRMED_REVIEW_REQUIRED','INVESTIGATION_REQUIRED_CANDIDATE_ONLY','DECISION_BLOCKED_INVALID_OR_INCOMPLETE_EVIDENCE'];
 add('phase51_decision_status',valid51.includes(p51.status),{status:p51.status??null});
 add('phase51_decision_consistency',p51.status==='APPROVED_REPAIR_PROPOSAL_READY'?(p51.reviewAccepted===true&&p51.repairProposalAuthorized===true&&p51.decision==='APPROVE_PROPOSAL'):p51.repairProposalAuthorized!==true,{status:p51.status??null,decision:p51.decision??null,reviewAccepted:p51.reviewAccepted??false,repairProposalAuthorized:p51.repairProposalAuthorized??false});
 if(p51.status==='APPROVED_REPAIR_PROPOSAL_READY'){
  const policyChecks=obj(p51.checks),reviewCheck=obj(policyChecks.human_policy_review),reviewDetail=obj(reviewCheck.detail);
  add('phase51_all_decision_checks_passed',Object.keys(policyChecks).length>0&&Object.values(policyChecks).every(x=>obj(x).pass===true),{checks:Object.fromEntries(Object.entries(policyChecks).map(([k,v])=>[k,obj(v).pass===true]))});
  add('phase51_human_review_check_passed',reviewCheck.pass===true&&Object.keys(reviewDetail).length>0&&Object.values(reviewDetail).every(v=>v===true),{pass:reviewCheck.pass===true,detail:reviewDetail});
  add('phase51_review_hashes_exact',same(obj(p51.sourceHashes).phase50ReportSha256,h['phase50-report'])&&same(obj(p51.sourceHashes).phase46ReportSha256,h['phase46-report']),{sourceHashes:p51.sourceHashes??null});
  add('phase51_reviewer_present',typeof p51.reviewer==='string'&&p51.reviewer.trim().length>0&&typeof p51.reviewedAt==='string'&&p51.reviewedAt.trim().length>0,{reviewer:p51.reviewer??null,reviewedAt:p51.reviewedAt??null});
  add('phase51_proposal_only_boundary',obj(p51.safety).runtimeMutationAllowed===false&&obj(p51.safety).automaticFixAllowed===false&&obj(p51.safety).proposalOnly===true,{safety:p51.safety??null});
 }
 const status=findings.length?'PHASE67_CHAIN_REJECTED':'PHASE67_CHAIN_VERIFIED';
 return{schemaVersion:1,status,checks,findings,sourceHashes:h,decision:{phase51Status:p51.status??null,decision:p51.decision??null,reviewAccepted:p51.reviewAccepted===true,repairProposalAuthorized:p51.repairProposalAuthorized===true},summary:{checks:Object.keys(checks).length,passed:Object.values(checks).filter(x=>x.pass).length,failed:findings.length},interpretation:'This receipt verifies byte-level provenance and decision consistency only. It does not establish that an owner attribution is causally correct and does not authorize runtime edits, commits, or deployment.',safety:{readOnly:true,runtimeMutationAllowed:false,rngConsumptionAllowed:false,schedulerMutationAllowed:false,automaticFixAllowed:false,deploymentAllowed:false}};
}
async function selfTest(){
 const hashes=Object.fromEntries(['phase44-input','phase44-report','phase45-input','phase45-report','phase47-report','phase46-report','phase48-receipt','phase50-report','phase51-report','phase66-receipt'].map((k,i)=>[k,'h'+(i+1)]));
 const p47={status:'ADAPTER_READY',replicates:[{},{},{}]},p46={status:'POPULATION_CAUSAL_CANDIDATE',replicates:[{},{},{}]};
 const p66={status:'PHASE44_45_AUDITORS_ACCEPTED',phase65:{inputHashes:{phase44:hashes['phase44-input'],phase45:hashes['phase45-input']}},runs:{phase44:{accepted:true,status:'FIRST_EVENT_DIVERGENCE',reportSha256:hashes['phase44-report']},phase45:{accepted:true,status:'POPULATION_LEDGER_RECONCILED',reportSha256:hashes['phase45-report']}}};
 const p48={status:'PHASE46_COMPLETED_REVIEW_REQUIRED',adapter:{reportSha256:hashes['phase47-report'],status:p47.status},phase46:{invoked:true,reportSha256:hashes['phase46-report'],status:p46.status}};
 const p50={status:'ARTIFACT_CHAIN_VALIDATED',checks:{one:{pass:true}},sourceHashes:Object.fromEntries(['phase44-input','phase44-report','phase45-input','phase45-report','phase47-report','phase46-report'].map(k=>[k,hashes[k]]))};
 const p51={status:'INVESTIGATION_REQUIRED_CANDIDATE_ONLY',sourceHashes:{phase50ReportSha256:hashes['phase50-report'],phase46ReportSha256:hashes['phase46-report']},decision:'INVESTIGATE',repairProposalAuthorized:false};
 const data={phase66:p66,phase47:p47,phase46:p46,phase48:p48,phase50:p50,phase51:p51};
 const approved={...p51,status:'APPROVED_REPAIR_PROPOSAL_READY',decision:'APPROVE_PROPOSAL',reviewAccepted:true,repairProposalAuthorized:true,reviewer:'Human reviewer',reviewedAt:'2027-01-01T00:00:00Z',checks:{phase50_chain_validated:{pass:true},phase50_phase46_hash_binding:{pass:true},phase46_finding_supported:{pass:true},human_policy_review:{pass:true,detail:{explicitApproval:true,reviewer:true,reviewedAt:true,rationale:true,scope:true,rollback:true,phase50Binding:true,phase46Binding:true,ownerReviewed:true}}},safety:{runtimeMutationAllowed:false,automaticFixAllowed:false,proposalOnly:true}};
 const approvedGood=audit({...data,phase51:approved},hashes),forgedApproval=audit({...data,phase51:{...approved,checks:{}}},hashes);
 const good=audit(data,hashes),tamper=audit(data,{...hashes,'phase47-report':'wrong'}),swap=audit({...data,phase51:{...p51,sourceHashes:{...p51.sourceHashes,phase50ReportSha256:'wrong'}}},hashes),unsafe=audit({...data,phase51:{...p51,repairProposalAuthorized:true}},hashes);
 const loaderMappingPass=Object.keys(dataKeyByInput).length===10&&dataKeyByInput['phase66-receipt']==='phase66'&&dataKeyByInput['phase47-report']==='phase47'&&dataKeyByInput['phase46-report']==='phase46'&&dataKeyByInput['phase48-receipt']==='phase48'&&dataKeyByInput['phase50-report']==='phase50'&&dataKeyByInput['phase51-report']==='phase51';
 const pass=good.status==='PHASE67_CHAIN_VERIFIED'&&approvedGood.status==='PHASE67_CHAIN_VERIFIED'&&forgedApproval.status==='PHASE67_CHAIN_REJECTED'&&tamper.status==='PHASE67_CHAIN_REJECTED'&&swap.status==='PHASE67_CHAIN_REJECTED'&&unsafe.status==='PHASE67_CHAIN_REJECTED'&&loaderMappingPass;
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,approved:approvedGood.status,forgedApproval:forgedApproval.status,phase47Tamper:tamper.status,phase50Swap:swap.status,unsafeDecision:unsafe.status},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 const required=['phase66-receipt','phase44-input','phase44-report','phase45-input','phase45-report','phase47-report','phase46-report','phase48-receipt','phase50-report','phase51-report','out'],missing=required.filter(k=>!args[k]);
 if(missing.length){console.error('Usage: node scripts/phase67-evidence-chain-decision-audit.mjs --phase66-receipt <receipt.json> --phase44-input <input.json> --phase44-report <report.json> --phase45-input <input.json> --phase45-report <report.json> --phase47-report <adapter.json> --phase46-report <closure.json> --phase48-receipt <receipt.json> --phase50-report <validation.json> --phase51-report <decision.json> --out <phase67.json>');process.exitCode=2;return;}
 const keys=required.slice(0,-1),files=Object.fromEntries(keys.map(k=>[k,String(args[k])])),data={},hashes={};
  for(const [k,f] of Object.entries(files)){hashes[k]=await sha(f);data[dataKeyByInput[k]]=await read(f);}
 const report=audit(data,hashes),out=String(args.out);await fs.mkdir(path.dirname(path.resolve(out)),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='PHASE67_CHAIN_VERIFIED'?0:2;
}
main().catch(e=>{console.error(JSON.stringify({status:'PHASE67_CHAIN_REJECTED',error:String(e?.stack||e)},null,2));process.exitCode=2;});

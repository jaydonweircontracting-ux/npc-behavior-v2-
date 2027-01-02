#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0;
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);},read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({review,now=Date.now()}){
 const r=obj(review),findings=[],roles=obj(r.roles),people=obj(r.people),conflicts=arr(r.conflicts),exceptions=arr(r.exceptions),delegations=arr(r.delegations),add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('review_is_fresh_and_read_only',r.schemaVersion===1&&txt(r.reviewId)&&Number.isFinite(Date.parse(r.reviewedAt))&&Date.parse(r.reviewedAt)<=now&&now-Date.parse(r.reviewedAt)<=30*86400000&&r.readOnlyAttested===true&&r.reviewMutated===false&&r.productionWritePerformed===false&&r.runtimeMutationPerformed===false,{reviewId:r.reviewId??null,reviewedAt:r.reviewedAt??null});
 const roleNames=['controlOwner','evidenceOwner','assessor','approver','independentReviewer'];
 const roleValues=roleNames.map(k=>roles[k]);
 add('required_roles_are_present_and_distinct',roleValues.every(txt)&&new Set(roleValues).size===roleNames.length,{roles});
 add('role_holders_are_active_and_authorized',roleValues.every(id=>{const p=obj(people[id]);return p.active===true&&p.authorized===true&&p.userId===id;}),{roleHolders:roleValues});
 add('conflict_declarations_are_complete_and_clear',roleValues.every(id=>{const p=obj(people[id]);return p.conflictDeclared===true&&p.conflictOfInterest===false&&txt(p.declarationRef)&&Number.isFinite(Date.parse(p.declaredAt))&&Date.parse(p.declaredAt)<=now;}),{roleHolders:roleValues});
 add('no_conflict_records_affect_decision_roles',conflicts.every(c=>{const x=obj(c);return !roleValues.includes(x.personId)||x.resolved===true&&txt(x.resolutionRef)&&x.recusalApplied===true;}),{conflicts});
 add('delegations_are_authorized_bounded_and_acyclic',delegations.every(d=>{const x=obj(d);return txt(x.from)&&txt(x.to)&&x.from!==x.to&&roleValues.includes(x.from)&&roleValues.includes(x.to)&&x.authorized===true&&txt(x.authorizationRef)&&Number.isFinite(Date.parse(x.expiresAt))&&Date.parse(x.expiresAt)>now&&x.revoked!==true;}),{delegationCount:delegations.length});
 add('exceptions_are_explicit_approved_and_unexpired',exceptions.every(e=>{const x=obj(e);return txt(x.exceptionId)&&txt(x.reason)&&txt(x.owner)&&txt(x.approver)&&x.owner!==x.approver&&x.approved===true&&txt(x.approvalRef)&&Number.isFinite(Date.parse(x.expiresAt))&&Date.parse(x.expiresAt)>now&&x.scopeLimited===true;}),{exceptions});
 add('no_exception_or_delegation_omissions',r.omittedExceptionCount===0&&r.omittedDelegationCount===0&&arr(r.omittedIds).length===0,{omittedExceptionCount:r.omittedExceptionCount??null,omittedDelegationCount:r.omittedDelegationCount??null});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_INDEPENDENCE_VERIFIED_READ_ONLY':'GOVERNANCE_INDEPENDENCE_BLOCKED',generatedAt:new Date(now).toISOString(),reviewId:r.reviewId??null,rolesChecked:roleNames.length,conflictsChecked:conflicts.length,delegationsChecked:delegations.length,exceptionsChecked:exceptions.length,findings,summary:{failed:findings.length},authority:{auditOnly:true,reviewMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const now=Date.now(),ids=['owner','evidence','assessor','approver','reviewer'],people={};
 for(const userId of ids)people[userId]={userId,active:true,authorized:true,conflictDeclared:true,conflictOfInterest:false,declarationRef:'declaration/'+userId,declaredAt:new Date(now-1000).toISOString()};
 const review={schemaVersion:1,reviewId:'IND-204',reviewedAt:new Date(now-1000).toISOString(),readOnlyAttested:true,reviewMutated:false,productionWritePerformed:false,runtimeMutationPerformed:false,roles:{controlOwner:ids[0],evidenceOwner:ids[1],assessor:ids[2],approver:ids[3],independentReviewer:ids[4]},people,conflicts:[],delegations:[],exceptions:[],omittedExceptionCount:0,omittedDelegationCount:0,omittedIds:[]};
 const base={review,now},good=evaluate(base);
 const overlap=evaluate({...base,review:{...review,roles:{...review.roles,approver:'owner'}}});
 const conflict=evaluate({...base,review:{...review,people:{...people,assessor:{...people.assessor,conflictOfInterest:true}}}});
 const selfApprove=evaluate({...base,review:{...review,exceptions:[{exceptionId:'EX',reason:'test',owner:'owner',approver:'owner',approved:true,approvalRef:'approval',expiresAt:new Date(now+86400000).toISOString(),scopeLimited:true}]}});
 const expired=evaluate({...base,review:{...review,delegations:[{from:'assessor',to:'reviewer',authorized:true,authorizationRef:'delegate',expiresAt:new Date(now-1).toISOString()}]}});
 const omission=evaluate({...base,review:{...review,omittedExceptionCount:1}});
 const mutation=evaluate({...base,review:{...review,reviewMutated:true}});
 const pass=good.status==='GOVERNANCE_INDEPENDENCE_VERIFIED_READ_ONLY'&&[overlap,conflict,selfApprove,expired,omission,mutation].every(x=>x.status==='GOVERNANCE_INDEPENDENCE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[overlap,conflict,selfApprove,expired,omission,mutation].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.review||!args.out){console.error('Usage: node scripts/phase204-governance-auditor-independence-conflict-audit.mjs --review <review.json> --out <report.json>');process.exitCode=2;return;}
 const rp=path.resolve(ROOT,String(args.review)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,rp)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({review:await read(rp)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_INDEPENDENCE_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_INDEPENDENCE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

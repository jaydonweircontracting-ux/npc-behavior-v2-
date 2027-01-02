#!/usr/bin/env node
/**
 * Phase246 — Governance Remediation Closure Authorization and
 * Separation-of-Duties Audit. Read-only review of approval records.
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import crypto from "node:crypto";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const arr=x=>Array.isArray(x)?x:[];
const s=x=>typeof x==="string"?x.trim():"";
const t=x=>{const n=Date.parse(x);return Number.isFinite(n)?n:null;};
const hash=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");
const valid=(n,r)=>r?.schemaVersion===1&&r?.missingCount===0&&r?.mutated===false&&Array.isArray(r?.records)?[]:[{severity:"BLOCK",code:"REGISTER_INVALID",message:n+" register invalid."}];
export function evaluate({remediations,approvals,people,policy,now=new Date().toISOString()}){
 const findings=[...valid("remediations",remediations),...valid("approvals",approvals),...valid("people",people),...valid("policy",policy)],add=(c,m,id)=>findings.push({severity:"BLOCK",code:c,message:m,recordId:id??null});
 const rules=policy?.rules??{},nowMs=t(now),persons=new Map(),rem=new Map(),byRem=new Map();
 for(const p of arr(people?.records)){const id=s(p.id);if(!id)add("PERSON_ID_MISSING","Person id missing.");else if(persons.has(id))add("PERSON_ID_DUPLICATE","Duplicate person id.",id);else persons.set(id,p);}
 for(const r of arr(remediations?.records)){const id=s(r.id);if(!id)add("REMEDIATION_ID_MISSING","Remediation id missing.");else if(rem.has(id))add("REMEDIATION_ID_DUPLICATE","Duplicate remediation id.",id);else rem.set(id,r);}
 for(const a of arr(approvals?.records)){
  const id=s(a.id),rid=s(a.remediationId);if(!id){add("APPROVAL_ID_MISSING","Approval id missing.");continue;}
  if(!rem.has(rid))add("APPROVAL_REMEDIATION_UNKNOWN","Approval references unknown remediation.",id);
  if(!byRem.has(rid))byRem.set(rid,[]);byRem.get(rid).push(a);
  const approver=s(a.approverId),p=persons.get(approver);
  if(!p)add("APPROVER_UNKNOWN","Approver missing or unknown.",id);else if(p.active!==true)add("APPROVER_INACTIVE","Approver is inactive.",id);
  if(!["approve","reject"].includes(a.decision))add("APPROVAL_DECISION_INVALID","Decision must be approve or reject.",id);
  if(t(a.decidedAt)===null)add("APPROVAL_TIMESTAMP_INVALID","Approval timestamp invalid.",id);
  if(!s(a.rationale))add("APPROVAL_RATIONALE_MISSING","Approval rationale missing.",id);
  if(!s(a.evidenceRef))add("APPROVAL_EVIDENCE_MISSING","Approval evidence reference missing.",id);
 }
 for(const [id,r] of rem){
  if(r.status!=="closed")continue;
  const approvalsFor=byRem.get(id)??[],required=Math.max(1,Number(rules.minimumApprovals??1)),approved=approvalsFor.filter(a=>a.decision==="approve");
  if(approved.length<required)add("APPROVAL_QUORUM_NOT_MET","Closure approval quorum not met.",id);
  if(approvalsFor.some(a=>a.decision==="reject"))add("CLOSURE_REJECTED","A recorded rejection conflicts with closure.",id);
  if(rules.requireDistinctApprovers===true&&new Set(approved.map(a=>s(a.approverId))).size<required)add("APPROVER_DIVERSITY_INSUFFICIENT","Required distinct approver count not met.",id);
  if(rules.prohibitOwnerApproval===true&&approved.some(a=>s(a.approverId)===s(r.ownerId)))add("OWNER_APPROVED_OWN_REMEDIATION","Remediation owner approved their own closure.",id);
  if(rules.prohibitRequesterApproval===true&&approved.some(a=>s(a.approverId)===s(r.requesterId)))add("REQUESTER_APPROVED_OWN_REQUEST","Requester approved their own remediation closure.",id);
  if(rules.requireIndependentReviewer===true&&approved.every(a=>a.independentReviewer!==true))add("INDEPENDENT_REVIEW_MISSING","No approving record identifies an independent reviewer.",id);
  const closed=t(r.closedAt),last=Math.max(0,...approved.map(a=>t(a.decidedAt)??0));
  if(closed===null)add("CLOSURE_TIMESTAMP_INVALID","Closed remediation lacks valid closure timestamp.",id);
  else if(last&&closed<last)add("CLOSURE_PRECEDES_APPROVAL","Closure predates approval.",id);
  if(nowMs!==null&&closed!==null&&closed>nowMs)add("CLOSURE_IN_FUTURE","Closure timestamp is in the future.",id);
 }
 const blockers=findings.length;return {phase:246,audit:"GOVERNANCE_REMEDIATION_CLOSURE_AUTHORIZATION_SOD",status:blockers?"BLOCKED":"PASS",readOnly:true,summary:{blockers,findings:findings.length,remediations:rem.size,approvals:arr(approvals?.records).length,people:persons.size},findings,outputDigest:hash({findings,blockers})};
}
function selfTest(){
 const x={remediations:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"r1",status:"closed",ownerId:"owner",requesterId:"requester",closedAt:"2027-01-01T12:00:00Z"}]},approvals:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"a1",remediationId:"r1",approverId:"reviewer",decision:"approve",decidedAt:"2027-01-01T11:00:00Z",rationale:"Evidence meets criteria",evidenceRef:"proof://1",independentReviewer:true}]},people:{schemaVersion:1,missingCount:0,mutated:false,records:[{id:"owner",active:true},{id:"requester",active:true},{id:"reviewer",active:true}]},policy:{schemaVersion:1,missingCount:0,mutated:false,rules:{minimumApprovals:1,requireDistinctApprovers:true,prohibitOwnerApproval:true,prohibitRequesterApproval:true,requireIndependentReviewer:true}}};
 if(evaluate({...x,now:"2027-01-01T13:00:00Z"}).status!=="PASS")throw Error("valid approval fixture failed");
 const y=structuredClone(x);y.approvals.records[0].approverId="owner";if(!evaluate({...y,now:"2027-01-01T13:00:00Z"}).findings.some(f=>f.code==="OWNER_APPROVED_OWN_REMEDIATION"))throw Error("owner self-approval not blocked");
 const z=structuredClone(x);z.approvals.records=[];if(!evaluate({...z,now:"2027-01-01T13:00:00Z"}).findings.some(f=>f.code==="APPROVAL_QUORUM_NOT_MET"))throw Error("missing quorum not blocked");
 return {status:"PASS",cases:3};
}
function read(f){const p=path.resolve(ROOT,f);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw Error("path outside repository");return JSON.parse(fs.readFileSync(p,"utf8"));}
function arg(k,d){const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];}
if(process.argv.includes("--self-test")){try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const report=evaluate({remediations:read(arg("--remediations","governance/phase246-remediations.json")),approvals:read(arg("--approvals","governance/phase246-approvals.json")),people:read(arg("--people","governance/phase246-people.json")),policy:read(arg("--policy","governance/phase246-policy.json")),now:arg("--now",new Date().toISOString())});const out=arg("--out","");if(out){const p=path.resolve(ROOT,out);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw Error("output outside repository");fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");}else process.stdout.write(JSON.stringify(report,null,2)+"\n");if(report.status!=="PASS")process.exitCode=2;}catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}}

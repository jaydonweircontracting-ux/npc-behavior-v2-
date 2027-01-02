#!/usr/bin/env node
/**
 * Phase 317 — Supplier continuity training, competency and attestation audit.
 * Deterministic, local, read-only register audit.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(!s(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const issue=(out,code,severity,message,ref=null)=>out.push({code,severity,message,...(ref?{ref}:{})});

export function evaluate(input={},nowValue=Date.now()){
 const issues=[], people=arr(input.people), roles=arr(input.roles), requirements=arr(input.requirements),
 courses=arr(input.courses), completions=arr(input.completions), assessments=arr(input.assessments),
 attestations=arr(input.attestations), sessions=arr(input.sessions);
 const personMap=new Map(),roleMap=new Map(),courseMap=new Map(),completionIds=new Set();
 const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 for(const p of people){const id=s(p.id);if(!id){issue(issues,"PERSON_ID_MISSING","ERROR","Person record has no identifier.");continue;}
  if(personMap.has(id))issue(issues,"PERSON_ID_DUPLICATE","ERROR","Person identifier is duplicated.",id);
  personMap.set(id,p);if(!s(p.name))issue(issues,"PERSON_NAME_MISSING","ERROR","Person name is missing.",id);
  if(p.status==="active"&&!arr(p.roleIds).length)issue(issues,"ACTIVE_PERSON_ROLE_MISSING","ERROR","Active person has no assigned role.",id);
  for(const rid of arr(p.roleIds))if(!roles.some(r=>s(r.id)===s(rid)))issue(issues,"PERSON_ROLE_DANGLING","ERROR","Person references an unknown role.",id);
 }
 for(const r of roles){const id=s(r.id);if(!id){issue(issues,"ROLE_ID_MISSING","ERROR","Role has no identifier.");continue;}
  if(roleMap.has(id))issue(issues,"ROLE_ID_DUPLICATE","ERROR","Role identifier is duplicated.",id);
  roleMap.set(id,r);if(!s(r.title))issue(issues,"ROLE_TITLE_MISSING","ERROR","Role title is missing.",id);
  if(!s(r.owner))issue(issues,"ROLE_OWNER_MISSING","ERROR","Role has no accountable owner.",id);
 }
 for(const q of requirements){const id=s(q.id);if(!roleMap.has(s(q.roleId)))issue(issues,"REQUIREMENT_ROLE_DANGLING","ERROR","Competency requirement references an unknown role.",id||null);
  if(!s(q.competency))issue(issues,"COMPETENCY_NAME_MISSING","ERROR","Requirement has no competency name.",id||null);
  if(!["required","recommended"].includes(s(q.level)))issue(issues,"REQUIREMENT_LEVEL_INVALID","ERROR","Requirement level must be required or recommended.",id||null);
  if(q.validityMonths!==undefined&&(!Number.isFinite(Number(q.validityMonths))||Number(q.validityMonths)<=0))issue(issues,"VALIDITY_PERIOD_INVALID","ERROR","Competency validityMonths must be positive.",id||null);
 }
 for(const c of courses){const id=s(c.id);if(!id){issue(issues,"COURSE_ID_MISSING","ERROR","Course has no identifier.");continue;}
  if(courseMap.has(id))issue(issues,"COURSE_ID_DUPLICATE","ERROR","Course identifier is duplicated.",id);
  courseMap.set(id,c);if(!s(c.title))issue(issues,"COURSE_TITLE_MISSING","ERROR","Course title is missing.",id);
  if(!s(c.version))issue(issues,"COURSE_VERSION_MISSING","ERROR","Course version is missing.",id);
  if(!s(c.owner))issue(issues,"COURSE_OWNER_MISSING","ERROR","Course owner is missing.",id);
  if(c.status==="active"&&!dt(c.effectiveAt))issue(issues,"COURSE_EFFECTIVE_DATE_MISSING","ERROR","Active course has no valid effective date.",id);
 }
 for(const c of completions){const id=s(c.id);if(!id){issue(issues,"COMPLETION_ID_MISSING","ERROR","Training completion has no identifier.");continue;}
  if(completionIds.has(id))issue(issues,"COMPLETION_ID_DUPLICATE","ERROR","Completion identifier is duplicated.",id);completionIds.add(id);
  if(!personMap.has(s(c.personId)))issue(issues,"COMPLETION_PERSON_DANGLING","ERROR","Completion references an unknown person.",id);
  if(!courseMap.has(s(c.courseId)))issue(issues,"COMPLETION_COURSE_DANGLING","ERROR","Completion references an unknown course.",id);
  if(!dt(c.completedAt))issue(issues,"COMPLETION_DATE_INVALID","ERROR","Completion date is missing or invalid.",id);
  if(c.result!=="pass")issue(issues,"TRAINING_NOT_PASSED","REVIEW","Completion result is not pass.",id);
  if(!s(c.evidenceId))issue(issues,"COMPLETION_EVIDENCE_MISSING","ERROR","Completion evidence reference is missing.",id);
 }
 for(const a of assessments){const id=s(a.id),expiry=dt(a.expiresAt);
  if(!personMap.has(s(a.personId)))issue(issues,"ASSESSMENT_PERSON_DANGLING","ERROR","Assessment references an unknown person.",id||null);
  if(!s(a.competency))issue(issues,"ASSESSMENT_COMPETENCY_MISSING","ERROR","Assessment competency is missing.",id||null);
  if(!s(a.assessor))issue(issues,"ASSESSOR_MISSING","ERROR","Assessment has no assessor.",id||null);
  if(!dt(a.assessedAt))issue(issues,"ASSESSMENT_DATE_INVALID","ERROR","Assessment date is missing or invalid.",id||null);
  if(a.result==="competent"&&!expiry)issue(issues,"COMPETENCY_EXPIRY_MISSING","ERROR","Competent assessment has no valid expiry.",id||null);
  if(expiry&&expiry<now&&a.result==="competent")issue(issues,"COMPETENCY_EXPIRED","ERROR","Competency is expired but still marked competent.",id||null);
  if(!s(a.evidenceId))issue(issues,"ASSESSMENT_EVIDENCE_MISSING","ERROR","Assessment evidence reference is missing.",id||null);
 }
 for(const a of attestations){const id=s(a.id);
  if(!personMap.has(s(a.personId)))issue(issues,"ATTESTATION_PERSON_DANGLING","ERROR","Attestation references an unknown person.",id||null);
  if(!s(a.policyId))issue(issues,"ATTESTATION_POLICY_MISSING","ERROR","Attestation has no policy reference.",id||null);
  if(!dt(a.attestedAt))issue(issues,"ATTESTATION_DATE_INVALID","ERROR","Attestation date is missing or invalid.",id||null);
  if(!s(a.statementVersion))issue(issues,"ATTESTATION_VERSION_MISSING","ERROR","Attestation statement/version is missing.",id||null);
  if(a.status==="attested"&&!s(a.evidenceId))issue(issues,"ATTESTATION_EVIDENCE_MISSING","ERROR","Attested record has no evidence reference.",id||null);
 }
 for(const x of sessions){const id=s(x.id);
  if(!courseMap.has(s(x.courseId)))issue(issues,"SESSION_COURSE_DANGLING","ERROR","Training session references an unknown course.",id||null);
  if(!dt(x.scheduledAt))issue(issues,"SESSION_DATE_INVALID","ERROR","Session scheduled date is missing or invalid.",id||null);
  if(x.status==="completed"&&!dt(x.completedAt))issue(issues,"SESSION_COMPLETION_DATE_MISSING","ERROR","Completed session has no completion date.",id||null);
  if(x.status==="completed"&&!s(x.facilitator))issue(issues,"SESSION_FACILITATOR_MISSING","ERROR","Completed session has no facilitator.",id||null);
 }
 // Each active person/role's required competencies must have a current competent assessment.
 for(const p of people){if(p.status!=="active")continue;
  for(const rid of arr(p.roleIds)){for(const req of requirements.filter(q=>s(q.roleId)===s(rid)&&q.level==="required")){
   const valid=assessments.some(a=>s(a.personId)===s(p.id)&&s(a.competency)===s(req.competency)&&a.result==="competent"&&dt(a.expiresAt)>=now);
   if(!valid)issue(issues,"REQUIRED_COMPETENCY_NOT_CURRENT","ERROR","Active role assignment lacks a current competent assessment.",s(p.id)+":"+s(req.competency));
  }}
 }
 const errors=issues.filter(x=>x.severity==="ERROR").length,reviews=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":reviews?"REVIEW":"PASS",issues,
  summary:{people:people.length,roles:roles.length,requirements:requirements.length,courses:courses.length,completions:completions.length,assessments:assessments.length,attestations:attestations.length,sessions:sessions.length,errors,reviewItems:reviews}};
}
function selfTest(){
 const r=evaluate({people:[{id:"u1",name:"Worker",status:"active",roleIds:["r1"]}],
 roles:[{id:"r1",title:"Coordinator",owner:"Manager"}],
 requirements:[{id:"q1",roleId:"r1",competency:"continuity",level:"required"}],
 courses:[],completions:[],assessments:[{id:"a1",personId:"u1",competency:"continuity",assessor:"Lead",assessedAt:"2026-01-01",expiresAt:"2027-01-01",result:"competent",evidenceId:"ev1"}]},Date.parse("2026-06-01"));
 if(r.status!=="PASS")throw new Error(JSON.stringify(r));return r;
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){selfTest();process.stdout.write("PASS self-test\n");return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase317-*.mjs --input training-register.json [--output report.json] | --self-test");
 const report=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8")));const o=a.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(import.meta.url===new URL(process.argv[1],"file:").href)main();

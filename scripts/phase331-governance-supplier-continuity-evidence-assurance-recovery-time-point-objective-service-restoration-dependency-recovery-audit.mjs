#!/usr/bin/env node
import fs from "node:fs";
const A=v=>Array.isArray(v)?v:[], S=v=>typeof v==="string"?v.trim():"", D=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(a,code,severity,path,message)=>a.push({code,severity,path,message});
export function evaluate(input){
 const out=[];if(!input||typeof input!=="object"||Array.isArray(input)){add(out,"INPUT_INVALID","BLOCKER","$","Expected JSON object.");return report(out,0,0);}
 const plans=A(input.recoveryPlans),tests=A(input.restorationTests),pi=new Set(),ti=new Set();
 for(let i=0;i<plans.length;i++){
  const p=plans[i]||{},path=`recoveryPlans[${i}]`,id=S(p.id);
  if(!id)add(out,"PLAN_ID_MISSING","BLOCKER",path+".id","Stable recovery-plan ID required.");else if(pi.has(id))add(out,"PLAN_ID_DUPLICATE","BLOCKER",path+".id","Duplicate recovery-plan ID.");else pi.add(id);
  for(const f of ["service","owner","criticality","rtoTargetMinutes","rpoTargetMinutes","approvedOn","approvalRef","lastReviewedOn"])if(p[f]===undefined||p[f]===null||S(p[f])==="")add(out,"PLAN_FIELD_MISSING","HIGH",path+"."+f,"Missing "+f+".");
  for(const f of ["rtoTargetMinutes","rpoTargetMinutes"]){const n=Number(p[f]);if(p[f]!==undefined&&(!Number.isFinite(n)||n<0))add(out,"TARGET_INVALID","HIGH",path+"."+f,"Recovery target must be a non-negative number of minutes.");}
  for(const f of ["approvedOn","lastReviewedOn"])if(p[f]&&!D(p[f]))add(out,"PLAN_DATE_INVALID","HIGH",path+"."+f,"Invalid date.");
  if(!A(p.dependencies).length)add(out,"DEPENDENCIES_UNSPECIFIED","HIGH",path+".dependencies","List dependencies or explicitly record that none apply.");
  for(let j=0;j<A(p.dependencies).length;j++){const d=p.dependencies[j]||{},dp=path+".dependencies["+j+"]";for(const f of ["name","owner","recoverySequence","readinessEvidenceRef"])if(!S(d[f]))add(out,"DEPENDENCY_FIELD_MISSING","HIGH",dp+"."+f,"Missing dependency field "+f+".");}
 }
 for(let i=0;i<tests.length;i++){
  const t=tests[i]||{},path=`restorationTests[${i}]`,id=S(t.id);
  if(!id)add(out,"TEST_ID_MISSING","BLOCKER",path+".id","Stable restoration-test ID required.");else if(ti.has(id))add(out,"TEST_ID_DUPLICATE","BLOCKER",path+".id","Duplicate test ID.");else ti.add(id);
  for(const f of ["recoveryPlanId","startedAt","serviceRestoredAt","dataRecoveryPointAt","evidenceRef","validator","validatedAt","result"])if(!S(t[f]))add(out,"TEST_FIELD_MISSING","HIGH",path+"."+f,"Missing "+f+".");
  if(t.recoveryPlanId&&!pi.has(S(t.recoveryPlanId)))add(out,"TEST_PLAN_UNRESOLVED","HIGH",path+".recoveryPlanId","Test references unknown recovery plan.");
  for(const f of ["startedAt","serviceRestoredAt","dataRecoveryPointAt","validatedAt"])if(t[f]&&!D(t[f]))add(out,"TEST_DATE_INVALID","HIGH",path+"."+f,"Invalid timestamp.");
  const start=D(t.startedAt),restored=D(t.serviceRestoredAt),recoveryPoint=D(t.dataRecoveryPointAt);
  const plan=plans.find(p=>S(p?.id)===S(t.recoveryPlanId));
  if(start!==null&&restored!==null&&restored<start)add(out,"RESTORE_BEFORE_START","BLOCKER",path+".serviceRestoredAt","Restoration timestamp precedes test start.");
  if(start!==null&&restored!==null&&plan&&Number.isFinite(Number(plan.rtoTargetMinutes))&&(restored-start)/60000>Number(plan.rtoTargetMinutes))add(out,"RTO_BREACH","BLOCKER",path,"Measured restoration duration exceeds approved RTO.");
  if(start!==null&&recoveryPoint!==null&&plan&&Number.isFinite(Number(plan.rpoTargetMinutes))&&(start-recoveryPoint)/60000>Number(plan.rpoTargetMinutes))add(out,"RPO_BREACH","BLOCKER",path+".dataRecoveryPointAt","Measured data-loss window exceeds approved RPO.");
  if(start!==null&&recoveryPoint!==null&&recoveryPoint>start)add(out,"RECOVERY_POINT_AFTER_START","HIGH",path+".dataRecoveryPointAt","Recovered data point is later than test start; verify measurement convention.");
  if(!["passed","failed","partial"].includes(S(t.result)))add(out,"TEST_RESULT_INVALID","HIGH",path+".result","Result must be passed, failed, or partial.");
  if(["failed","partial"].includes(t.result)&&!S(t.gapActionRef))add(out,"TEST_GAP_ACTION_MISSING","BLOCKER",path+".gapActionRef","Failed/partial test requires a tracked corrective-action reference.");
  if(t.result==="passed"&&(!S(t.serviceValidationRef)||!S(t.signoffAuthority)||!D(t.signedOffAt)))add(out,"RESTORATION_SIGNOFF_MISSING","BLOCKER",path,"Passed test requires service validation and authorized sign-off.");
  for(let j=0;j<A(t.dependencyResults).length;j++){const d=t.dependencyResults[j]||{},dp=path+".dependencyResults["+j+"]";for(const f of ["dependencyName","readyAt","validationRef","status"])if(!S(d[f]))add(out,"DEPENDENCY_RESULT_MISSING","HIGH",dp+"."+f,"Missing dependency result field "+f+".");if(!["ready","failed","not_applicable"].includes(S(d.status)))add(out,"DEPENDENCY_STATUS_INVALID","HIGH",dp+".status","Invalid dependency result status.");}
  if(plan&&A(plan.dependencies).length&&A(t.dependencyResults).length<A(plan.dependencies).length)add(out,"DEPENDENCY_COVERAGE_GAP","HIGH",path+".dependencyResults","Test results do not cover every listed dependency.");
 }
 for(let i=0;i<plans.length;i++)if(!tests.some(t=>S(t?.recoveryPlanId)===S(plans[i]?.id)))add(out,"PLAN_TEST_MISSING","HIGH",`recoveryPlans[${i}]`,"Recovery plan has no linked restoration test.");
 return report(out,plans.length,tests.length);
}
function report(issues,recoveryPlans,restorationTests){return{schemaVersion:1,readOnly:true,mutated:false,status:issues.some(x=>x.severity==="BLOCKER")?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{recoveryPlans,restorationTests,issueCount:issues.length,blockers:issues.filter(x=>x.severity==="BLOCKER").length,high:issues.filter(x=>x.severity==="HIGH").length}};}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({recoveryPlans:[],restorationTests:[]});console.log(JSON.stringify(r,null,2));if(r.status!=="PASS")process.exitCode=1;return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase331-*.mjs --input recovery-register.json [--output report.json]");process.exitCode=2;return;}let x;try{x=JSON.parse(fs.readFileSync(a[i+1],"utf8"));}catch(e){console.error(e.message);process.exitCode=2;return;}const r=evaluate(x),j=JSON.stringify(r,null,2)+"\n",o=a.indexOf("--output");if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main();

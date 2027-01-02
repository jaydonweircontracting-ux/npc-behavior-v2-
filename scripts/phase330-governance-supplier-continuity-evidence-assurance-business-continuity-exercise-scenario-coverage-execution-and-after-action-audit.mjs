#!/usr/bin/env node
import fs from "node:fs";
const A=v=>Array.isArray(v)?v:[],S=v=>typeof v==="string"?v.trim():"",D=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(a,code,severity,path,message)=>a.push({code,severity,path,message});
export function evaluate(input){
 const out=[];if(!input||typeof input!=="object"||Array.isArray(input)){add(out,"INPUT_INVALID","BLOCKER","$","Expected JSON object.");return report(out,0,0);}
 const scenarios=A(input.scenarios),exercises=A(input.exercises),findings=A(input.afterActionFindings),si=new Set(),ei=new Set();
 for(let i=0;i<scenarios.length;i++){const x=scenarios[i]||{},p=`scenarios[${i}]`,id=S(x.id);
 if(!id)add(out,"SCENARIO_ID_MISSING","BLOCKER",p+".id","Stable scenario ID required.");else if(si.has(id))add(out,"SCENARIO_ID_DUPLICATE","BLOCKER",p+".id","Duplicate scenario ID.");else si.add(id);
 for(const f of ["title","continuityObjective","supplierOrService","riskScenario","expectedRecoveryTarget","owner","lastReviewedOn"])if(!S(x[f]))add(out,"SCENARIO_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
 if(x.lastReviewedOn&&!D(x.lastReviewedOn))add(out,"SCENARIO_DATE_INVALID","HIGH",p+".lastReviewedOn","Invalid review date.");
 if(!A(x.dependencies).length)add(out,"SCENARIO_DEPENDENCIES_UNSPECIFIED","HIGH",p+".dependencies","List dependencies or provide an explicit empty/none entry.");
 }
 for(let i=0;i<exercises.length;i++){const x=exercises[i]||{},p=`exercises[${i}]`,id=S(x.id);
 if(!id)add(out,"EXERCISE_ID_MISSING","BLOCKER",p+".id","Stable exercise ID required.");else if(ei.has(id))add(out,"EXERCISE_ID_DUPLICATE","BLOCKER",p+".id","Duplicate exercise ID.");else ei.add(id);
 for(const f of ["scenarioId","plannedDate","actualDate","facilitator","participantsRef","objectivesRef","executionEvidenceRef","result","debriefDate"])if(!S(x[f]))add(out,"EXERCISE_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
 if(x.scenarioId&&!si.has(S(x.scenarioId)))add(out,"EXERCISE_SCENARIO_UNRESOLVED","HIGH",p+".scenarioId","Exercise references unknown scenario.");
 for(const f of ["plannedDate","actualDate","debriefDate"])if(x[f]&&!D(x[f]))add(out,"EXERCISE_DATE_INVALID","HIGH",p+"."+f,"Invalid date.");
 if(!["successful","partial","failed","cancelled"].includes(S(x.result)))add(out,"EXERCISE_RESULT_INVALID","HIGH",p+".result","Invalid exercise result.");
 if(["partial","failed"].includes(x.result)&&!S(x.immediateContainmentRef))add(out,"EXERCISE_GAP_HANDLING_MISSING","BLOCKER",p+".immediateContainmentRef","Partial/failed exercise requires containment or recovery action reference.");
 }
 for(let i=0;i<findings.length;i++){const f=findings[i]||{},p=`afterActionFindings[${i}]`;
 for(const k of ["id","exerciseId","observation","impact","rootCause","recommendation","owner","dueDate","status"])if(!S(f[k]))add(out,"FINDING_FIELD_MISSING","HIGH",p+"."+k,"Missing "+k+".");
 if(f.exerciseId&&!ei.has(S(f.exerciseId)))add(out,"FINDING_EXERCISE_UNRESOLVED","HIGH",p+".exerciseId","Finding references unknown exercise.");
 if(f.dueDate&&!D(f.dueDate))add(out,"FINDING_DATE_INVALID","HIGH",p+".dueDate","Invalid due date.");
 if(!["open","in_progress","completed","accepted"].includes(S(f.status)))add(out,"FINDING_STATUS_INVALID","HIGH",p+".status","Invalid finding status.");
 if(f.status==="completed"&&(!S(f.completionEvidenceRef)||!S(f.validatedBy)||!D(f.validatedOn)))add(out,"FINDING_CLOSURE_UNVERIFIED","BLOCKER",p,"Completed finding requires evidence, validator, and validation date.");
 if(f.status==="accepted"&&(!S(f.acceptanceAuthority)||!S(f.acceptanceRationale)||!D(f.acceptedOn)||!D(f.reviewBy)))add(out,"FINDING_ACCEPTANCE_INCOMPLETE","BLOCKER",p,"Accepted finding requires authority, rationale, acceptance date, and review date.");
 }
 for(let i=0;i<scenarios.length;i++)if(!exercises.some(e=>S(e?.scenarioId)===S(scenarios[i]?.id)))add(out,"SCENARIO_EXERCISE_MISSING","HIGH",`scenarios[${i}]`,"Scenario has no linked exercise record.");
 return report(out,scenarios.length,exercises.length);
}
function report(issues,scenarios,exercises){return{schemaVersion:1,readOnly:true,mutated:false,status:issues.some(x=>x.severity==="BLOCKER")?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{scenarios,exercises,issueCount:issues.length,blockers:issues.filter(x=>x.severity==="BLOCKER").length,high:issues.filter(x=>x.severity==="HIGH").length}};}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({scenarios:[],exercises:[],afterActionFindings:[]});console.log(JSON.stringify(r,null,2));if(r.status!=="PASS")process.exitCode=1;return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase330-*.mjs --input exercise-register.json [--output report.json]");process.exitCode=2;return;}let x;try{x=JSON.parse(fs.readFileSync(a[i+1],"utf8"));}catch(e){console.error(e.message);process.exitCode=2;return;}const r=evaluate(x),j=JSON.stringify(r,null,2)+"\n",o=a.indexOf("--output");if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main();

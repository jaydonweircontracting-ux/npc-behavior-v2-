#!/usr/bin/env node
import fs from "node:fs";
const A=v=>Array.isArray(v)?v:[], S=v=>typeof v==="string"?v.trim():"", D=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(a,code,severity,path,message)=>a.push({code,severity,path,message});
export function evaluate(input,nowValue=new Date().toISOString()){
 const out=[]; if(!input||typeof input!=="object"||Array.isArray(input)){add(out,"INPUT_INVALID","BLOCKER","$","Expected JSON object.");return done(out,0,0,0);}
 const lessons=A(input.lessonsLearned), actions=A(input.improvementActions), changes=A(input.controlChanges), now=D(nowValue);
 const li=new Set(),ai=new Set();
 for(let i=0;i<lessons.length;i++){const x=lessons[i]||{},p=`lessonsLearned[${i}]`,id=S(x.id);
 if(!id)add(out,"LESSON_ID_MISSING","BLOCKER",p+".id","Stable lesson ID required.");else if(li.has(id))add(out,"LESSON_ID_DUPLICATE","BLOCKER",p+".id","Duplicate lesson ID.");else li.add(id);
 for(const f of ["sourceEventId","observedOutcome","rootCause","lesson","recordedBy","recordedOn"])if(!S(x[f]))add(out,"LESSON_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
 if(x.recordedOn&&!D(x.recordedOn))add(out,"LESSON_DATE_INVALID","HIGH",p+".recordedOn","Invalid date.");
 if(!A(x.recommendedActionIds).length)add(out,"LESSON_ACTION_LINK_MISSING","HIGH",p+".recommendedActionIds","Lesson needs a linked improvement action.");}
 for(let i=0;i<actions.length;i++){const x=actions[i]||{},p=`improvementActions[${i}]`,id=S(x.id);
 if(!id)add(out,"ACTION_ID_MISSING","BLOCKER",p+".id","Stable action ID required.");else if(ai.has(id))add(out,"ACTION_ID_DUPLICATE","BLOCKER",p+".id","Duplicate action ID.");else ai.add(id);
 for(const f of ["title","owner","priority","dueDate","status","successMeasure"])if(!S(x[f]))add(out,"ACTION_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
 if(x.dueDate&&!D(x.dueDate))add(out,"ACTION_DATE_INVALID","HIGH",p+".dueDate","Invalid due date.");
 else if(now!==null&&D(x.dueDate)!==null&&D(x.dueDate)<now&&!["completed","cancelled"].includes(x.status))add(out,"ACTION_OVERDUE","HIGH",p+".dueDate","Open action is overdue.");
 if(!["planned","in_progress","completed","cancelled"].includes(S(x.status)))add(out,"ACTION_STATUS_INVALID","HIGH",p+".status","Invalid action status.");
 if(x.status==="completed"&&(!S(x.completionEvidence)||!S(x.validatedBy)||!D(x.validatedOn)))add(out,"ACTION_COMPLETION_UNVERIFIED","BLOCKER",p,"Completed action needs evidence, validator, and validation date.");
 if(!A(x.lessonIds).length)add(out,"ACTION_LESSON_LINK_MISSING","HIGH",p+".lessonIds","Action must trace to a lesson or documented trigger.");
 for(const id of A(x.lessonIds))if(!li.has(S(id)))add(out,"ACTION_LESSON_UNRESOLVED","HIGH",p+".lessonIds","Unknown lesson: "+id+".");}
 for(let i=0;i<lessons.length;i++)for(const id of A(lessons[i]?.recommendedActionIds))if(!ai.has(S(id)))add(out,"LESSON_ACTION_UNRESOLVED","HIGH",`lessonsLearned[${i}].recommendedActionIds`,"Unknown action: "+id+".");
 const ci=new Set();
 for(let i=0;i<changes.length;i++){const x=changes[i]||{},p=`controlChanges[${i}]`,id=S(x.id);
 if(!id)add(out,"CHANGE_ID_MISSING","BLOCKER",p+".id","Stable change ID required.");else if(ci.has(id))add(out,"CHANGE_ID_DUPLICATE","BLOCKER",p+".id","Duplicate change ID.");else ci.add(id);
 for(const f of ["controlId","changeDescription","changeOwner","approvalReference","implementedOn","validationMethod"])if(!S(x[f]))add(out,"CHANGE_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
 if(x.implementedOn&&!D(x.implementedOn))add(out,"CHANGE_DATE_INVALID","HIGH",p+".implementedOn","Invalid implementation date.");
 if(!["proposed","approved","implemented","validated","rejected"].includes(S(x.status)))add(out,"CHANGE_STATUS_INVALID","HIGH",p+".status","Invalid change status.");
 if(["implemented","validated"].includes(x.status)&&!S(x.implementationEvidence))add(out,"CHANGE_IMPLEMENTATION_EVIDENCE_MISSING","HIGH",p+".implementationEvidence","Implementation evidence required.");
 if(x.status==="validated"&&(!S(x.effectivenessResult)||!S(x.validatedBy)||!D(x.validatedOn)))add(out,"CHANGE_VALIDATION_INCOMPLETE","BLOCKER",p,"Validated change needs effectiveness result, validator, and date.");
 if(x.status==="implemented"&&!S(x.validationDueDate))add(out,"CHANGE_VALIDATION_PLAN_MISSING","HIGH",p+".validationDueDate","Validation due date required.");
 if(x.status==="implemented"&&D(x.validationDueDate)!==null&&now!==null&&D(x.validationDueDate)<now)add(out,"CHANGE_VALIDATION_OVERDUE","HIGH",p+".validationDueDate","Effectiveness validation is overdue.");}
 return done(out,lessons.length,actions.length,changes.length);
}
function done(issues,lessons,actions,changes){return{schemaVersion:1,readOnly:true,mutated:false,status:issues.some(x=>x.severity==="BLOCKER")?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{lessons,improvementActions:actions,controlChanges:changes,issueCount:issues.length,blockers:issues.filter(x=>x.severity==="BLOCKER").length,high:issues.filter(x=>x.severity==="HIGH").length}};}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({lessonsLearned:[],improvementActions:[],controlChanges:[]});console.log(JSON.stringify(r,null,2));if(r.status!=="PASS")process.exitCode=1;return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase327-*.mjs --input improvement-register.json [--output report.json]");process.exitCode=2;return;}let x;try{x=JSON.parse(fs.readFileSync(a[i+1],"utf8"));}catch(e){console.error(e.message);process.exitCode=2;return;}const r=evaluate(x),j=JSON.stringify(r,null,2)+"\n",o=a.indexOf("--output");if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main();

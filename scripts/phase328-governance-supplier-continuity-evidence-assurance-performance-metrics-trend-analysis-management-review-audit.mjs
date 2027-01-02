#!/usr/bin/env node
import fs from "node:fs";
const A=x=>Array.isArray(x)?x:[],S=x=>typeof x==="string"?x.trim():"",N=x=>Number.isFinite(Number(x))?Number(x):null;
const add=(a,code,severity,path,message)=>a.push({code,severity,path,message});
export function evaluate(input){
 const issues=[];
 if(!input||typeof input!=="object"||Array.isArray(input)){add(issues,"INPUT_INVALID","BLOCKER","$","Expected JSON object.");return result(issues,0,0);}
 const metrics=A(input.metrics),reviews=A(input.managementReviews),ids=new Set();
 for(let i=0;i<metrics.length;i++){const m=metrics[i]||{},p=`metrics[${i}]`,id=S(m.id);
 if(!id)add(issues,"METRIC_ID_MISSING","BLOCKER",p+".id","Metric requires stable ID.");else if(ids.has(id))add(issues,"METRIC_ID_DUPLICATE","BLOCKER",p+".id","Duplicate metric ID.");else ids.add(id);
 for(const f of ["name","definition","owner","period","unit","value","target","thresholdDirection","sourceRef"])if(m[f]===undefined||m[f]===null||S(m[f])==="")add(issues,"METRIC_FIELD_MISSING","HIGH",p+"."+f,"Missing metric field "+f+".");
 const v=N(m.value),t=N(m.target);if(v===null||t===null)add(issues,"METRIC_VALUE_INVALID","HIGH",p,"Metric value and target must be numeric.");
 if(!["higher_is_better","lower_is_better","informational"].includes(S(m.thresholdDirection)))add(issues,"METRIC_DIRECTION_INVALID","HIGH",p+".thresholdDirection","Invalid threshold direction.");
 if(m.trend!==undefined&&!["improving","stable","deteriorating","unknown"].includes(S(m.trend)))add(issues,"METRIC_TREND_INVALID","HIGH",p+".trend","Invalid trend classification.");
 }
 for(let i=0;i<reviews.length;i++){const r=reviews[i]||{},p=`managementReviews[${i}]`;
 for(const f of ["id","period","reviewDate","chair","attendeesRef","performanceSummary","riskDiscussion","decisionRecordRef"])if(!S(r[f]))add(issues,"REVIEW_FIELD_MISSING","HIGH",p+"."+f,"Missing review field "+f+".");
 if(r.reviewDate&&!Number.isFinite(Date.parse(r.reviewDate)))add(issues,"REVIEW_DATE_INVALID","HIGH",p+".reviewDate","Invalid review date.");
 if(!A(r.metricIds).length)add(issues,"REVIEW_METRICS_MISSING","HIGH",p+".metricIds","Review must identify considered metrics.");
 for(const id of A(r.metricIds))if(!ids.has(S(id)))add(issues,"REVIEW_METRIC_UNRESOLVED","HIGH",p+".metricIds","Unknown metric ID: "+id+".");
 if(!A(r.actions).length)add(issues,"REVIEW_ACTIONS_MISSING","HIGH",p+".actions","Review must record actions or an explicit no-action rationale.");
 for(let j=0;j<A(r.actions).length;j++){const a=r.actions[j]||{};for(const f of ["description","owner","dueDate"])if(!S(a[f]))add(issues,"REVIEW_ACTION_FIELD_MISSING","HIGH",p+".actions["+j+"]."+f,"Review action missing "+f+".");}
 }
 return result(issues,metrics.length,reviews.length);
}
function result(issues,metrics,reviews){return{schemaVersion:1,readOnly:true,mutated:false,status:issues.some(x=>x.severity==="BLOCKER")?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{metrics,managementReviews:reviews,issueCount:issues.length,blockers:issues.filter(x=>x.severity==="BLOCKER").length,high:issues.filter(x=>x.severity==="HIGH").length}};}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({metrics:[],managementReviews:[]});console.log(JSON.stringify(r,null,2));if(r.status!=="PASS")process.exitCode=1;return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase328-*.mjs --input performance-register.json [--output report.json]");process.exitCode=2;return;}let x;try{x=JSON.parse(fs.readFileSync(a[i+1],"utf8"));}catch(e){console.error(e.message);process.exitCode=2;return;}const r=evaluate(x),j=JSON.stringify(r,null,2)+"\n",o=a.indexOf("--output");if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main();

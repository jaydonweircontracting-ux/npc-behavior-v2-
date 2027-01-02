#!/usr/bin/env node
import fs from "node:fs";
const A=v=>Array.isArray(v)?v:[],S=v=>typeof v==="string"?v.trim():"",D=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(a,code,severity,path,message)=>a.push({code,severity,path,message});
export function evaluate(input,nowValue=new Date().toISOString()){
 const out=[],now=D(nowValue);
 if(!input||typeof input!=="object"||Array.isArray(input)){add(out,"INPUT_INVALID","BLOCKER","$","Expected JSON object.");return report(out,0,0);}
 const exceptions=A(input.exceptions),es=new Set();
 for(let i=0;i<exceptions.length;i++){
  const x=exceptions[i]||{},p=`exceptions[${i}]`,id=S(x.id);
  if(!id)add(out,"EXCEPTION_ID_MISSING","BLOCKER",p+".id","Stable exception ID required.");
  else if(es.has(id))add(out,"EXCEPTION_ID_DUPLICATE","BLOCKER",p+".id","Duplicate exception ID.");
  else es.add(id);
  for(const f of ["sourceRef","description","severity","trigger","owner","detectedAt","escalationDueAt","status"])if(!S(x[f]))add(out,"EXCEPTION_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
  if(!["low","medium","high","critical"].includes(S(x.severity)))add(out,"SEVERITY_INVALID","HIGH",p+".severity","Severity must be low, medium, high, or critical.");
  for(const f of ["detectedAt","escalationDueAt"])if(x[f]&&!D(x[f]))add(out,"EXCEPTION_DATE_INVALID","HIGH",p+"."+f,"Invalid date.");
  if(now!==null&&D(x.escalationDueAt)!==null&&D(x.escalationDueAt)<now&&!["resolved","closed"].includes(x.status))add(out,"ESCALATION_OVERDUE","BLOCKER",p+".escalationDueAt","Unresolved exception has passed its escalation deadline.");
  if(!["open","escalated","investigating","resolved","closed"].includes(S(x.status)))add(out,"EXCEPTION_STATUS_INVALID","HIGH",p+".status","Invalid exception status.");
  if(["high","critical"].includes(x.severity)&&!S(x.escalationRecordRef))add(out,"MANDATORY_ESCALATION_MISSING","BLOCKER",p+".escalationRecordRef","High/critical exception requires escalation record reference.");
  if(x.status==="closed"&&(!S(x.resolutionEvidenceRef)||!S(x.closedBy)||!D(x.closedAt)))add(out,"CLOSURE_EVIDENCE_MISSING","BLOCKER",p,"Closed exception requires resolution evidence, closer, and closure date.");
 }
 const notices=A(input.notifications),ns=new Set();
 for(let i=0;i<notices.length;i++){
  const n=notices[i]||{},p=`notifications[${i}]`,id=S(n.id);
  if(!id)add(out,"NOTICE_ID_MISSING","BLOCKER",p+".id","Stable notification ID required.");
  else if(ns.has(id))add(out,"NOTICE_ID_DUPLICATE","BLOCKER",p+".id","Duplicate notification ID.");
  else ns.add(id);
  for(const f of ["exceptionId","recipient","requiredBy","sentAt","channel","deliveryEvidenceRef","acknowledgementStatus"])if(!S(n[f]))add(out,"NOTICE_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
  if(n.exceptionId&&!es.has(S(n.exceptionId)))add(out,"NOTICE_EXCEPTION_UNRESOLVED","HIGH",p+".exceptionId","Notification references unknown exception.");
  for(const f of ["requiredBy","sentAt"])if(n[f]&&!D(n[f]))add(out,"NOTICE_DATE_INVALID","HIGH",p+"."+f,"Invalid notification date.");
  if(D(n.sentAt)!==null&&D(n.requiredBy)!==null&&D(n.sentAt)>D(n.requiredBy))add(out,"NOTICE_LATE","BLOCKER",p+".sentAt","Notification was sent after required deadline.");
  if(!["pending","acknowledged","failed","not_required"].includes(S(n.acknowledgementStatus)))add(out,"ACK_STATUS_INVALID","HIGH",p+".acknowledgementStatus","Invalid acknowledgement status.");
  if(n.acknowledgementStatus==="acknowledged"&&(!S(n.acknowledgedBy)||!D(n.acknowledgedAt)))add(out,"ACK_EVIDENCE_MISSING","HIGH",p,"Acknowledgement requires person and timestamp.");
  if(n.acknowledgementStatus==="failed"&&!S(n.failureActionRef))add(out,"NOTICE_FAILURE_ACTION_MISSING","BLOCKER",p+".failureActionRef","Failed delivery requires documented follow-up action.");
 }
 const resolutions=A(input.governanceResolutions);
 for(let i=0;i<resolutions.length;i++){
  const r=resolutions[i]||{},p=`governanceResolutions[${i}]`;
  for(const f of ["id","exceptionId","decisionAuthority","authorityBasis","decision","decisionAt","recordRef"])if(!S(r[f]))add(out,"RESOLUTION_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
  if(r.exceptionId&&!es.has(S(r.exceptionId)))add(out,"RESOLUTION_EXCEPTION_UNRESOLVED","HIGH",p+".exceptionId","Resolution references unknown exception.");
  if(r.decisionAt&&!D(r.decisionAt))add(out,"RESOLUTION_DATE_INVALID","HIGH",p+".decisionAt","Invalid decision date.");
  if(!["accept","mitigate","reject","defer","close"].includes(S(r.decision)))add(out,"DECISION_INVALID","HIGH",p+".decision","Unsupported governance decision.");
  if(["mitigate","defer"].includes(r.decision)&&(!S(r.actionOwner)||!D(r.dueDate)))add(out,"DECISION_ACTION_MISSING","HIGH",p,"Mitigate/defer decision requires action owner and due date.");
 }
 for(let i=0;i<exceptions.length;i++){
  const x=exceptions[i]||{};
  if(["high","critical"].includes(x.severity)&&!resolutions.some(r=>S(r?.exceptionId)===S(x.id)))add(out,"GOVERNANCE_RESOLUTION_MISSING","BLOCKER",`exceptions[${i}]`,"High/critical exception lacks governance resolution.");
 }
 return report(out,exceptions.length,notices.length);
}
function report(issues,exceptions,notifications){return{schemaVersion:1,readOnly:true,mutated:false,status:issues.some(x=>x.severity==="BLOCKER")?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{exceptions,notifications,issueCount:issues.length,blockers:issues.filter(x=>x.severity==="BLOCKER").length,high:issues.filter(x=>x.severity==="HIGH").length}};}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({exceptions:[],notifications:[],governanceResolutions:[]});console.log(JSON.stringify(r,null,2));if(r.status!=="PASS")process.exitCode=1;return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase329-*.mjs --input exception-register.json [--output report.json]");process.exitCode=2;return;}let x;try{x=JSON.parse(fs.readFileSync(a[i+1],"utf8"));}catch(e){console.error(e.message);process.exitCode=2;return;}const r=evaluate(x),j=JSON.stringify(r,null,2)+"\n",o=a.indexOf("--output");if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main();

#!/usr/bin/env node
import fs from "node:fs";
const A=v=>Array.isArray(v)?v:[],S=v=>typeof v==="string"?v.trim():"",D=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(a,code,severity,path,message)=>a.push({code,severity,path,message});
export function evaluate(input,nowValue=new Date().toISOString()){
 const out=[],now=D(nowValue);if(!input||typeof input!=="object"||Array.isArray(input)){add(out,"INPUT_INVALID","BLOCKER","$","Expected JSON object.");return report(out,0,0);}
 const incidents=A(input.incidents),comms=A(input.communications),ii=new Set();
 for(let i=0;i<incidents.length;i++){const x=incidents[i]||{},p=`incidents[${i}]`,id=S(x.id);
 if(!id)add(out,"INCIDENT_ID_MISSING","BLOCKER",p+".id","Stable incident ID required.");else if(ii.has(id))add(out,"INCIDENT_ID_DUPLICATE","BLOCKER",p+".id","Duplicate incident ID.");else ii.add(id);
 for(const f of ["description","severity","declaredAt","incidentLead","continuityImpact","status"])if(!S(x[f]))add(out,"INCIDENT_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
 if(!["low","medium","high","critical"].includes(S(x.severity)))add(out,"INCIDENT_SEVERITY_INVALID","HIGH",p+".severity","Invalid severity.");
 if(x.declaredAt&&!D(x.declaredAt))add(out,"INCIDENT_DATE_INVALID","HIGH",p+".declaredAt","Invalid declaration timestamp.");
 if(!["active","contained","recovered","closed"].includes(S(x.status)))add(out,"INCIDENT_STATUS_INVALID","HIGH",p+".status","Invalid incident status.");
 if(x.status==="closed"&&(!S(x.closureEvidenceRef)||!S(x.closedBy)||!D(x.closedAt)))add(out,"INCIDENT_CLOSURE_INCOMPLETE","BLOCKER",p,"Closed incident requires evidence, closer, and closure date.");
 }
 const ci=new Set();
 for(let i=0;i<comms.length;i++){const c=comms[i]||{},p=`communications[${i}]`,id=S(c.id);
 if(!id)add(out,"COMM_ID_MISSING","BLOCKER",p+".id","Stable communication ID required.");else if(ci.has(id))add(out,"COMM_ID_DUPLICATE","BLOCKER",p+".id","Duplicate communication ID.");else ci.add(id);
 for(const f of ["incidentId","stakeholder","role","requiredBy","sentAt","channel","messageRef","deliveryStatus"])if(!S(c[f]))add(out,"COMM_FIELD_MISSING","HIGH",p+"."+f,"Missing "+f+".");
 if(c.incidentId&&!ii.has(S(c.incidentId)))add(out,"COMM_INCIDENT_UNRESOLVED","HIGH",p+".incidentId","Unknown incident reference.");
 for(const f of ["requiredBy","sentAt"])if(c[f]&&!D(c[f]))add(out,"COMM_DATE_INVALID","HIGH",p+"."+f,"Invalid timestamp.");
 if(D(c.sentAt)!==null&&D(c.requiredBy)!==null&&D(c.sentAt)>D(c.requiredBy))add(out,"COMM_LATE","BLOCKER",p+".sentAt","Communication was sent after its required deadline.");
 if(!["delivered","failed","pending","not_required"].includes(S(c.deliveryStatus)))add(out,"COMM_DELIVERY_STATUS_INVALID","HIGH",p+".deliveryStatus","Invalid delivery status.");
 if(c.deliveryStatus==="failed"&&!S(c.followUpActionRef))add(out,"COMM_FAILURE_FOLLOWUP_MISSING","BLOCKER",p+".followUpActionRef","Failed delivery requires a documented follow-up action.");
 if(c.deliveryStatus==="delivered"&&(!S(c.acknowledgementStatus)||!["acknowledged","no_ack_required","pending"].includes(S(c.acknowledgementStatus))))add(out,"COMM_ACK_STATUS_MISSING","HIGH",p+".acknowledgementStatus","Record acknowledgement status.");
 if(c.acknowledgementStatus==="acknowledged"&&(!S(c.acknowledgedBy)||!D(c.acknowledgedAt)))add(out,"COMM_ACK_EVIDENCE_MISSING","HIGH",p,"Acknowledgement requires person and timestamp.");
 if(c.status==="pending"&&now!==null&&D(c.requiredBy)!==null&&D(c.requiredBy)<now)add(out,"COMM_PENDING_OVERDUE","BLOCKER",p+".requiredBy","Pending communication has passed its deadline.");
 }
 for(let i=0;i<incidents.length;i++)if(["high","critical"].includes(incidents[i]?.severity)&&!comms.some(c=>S(c?.incidentId)===S(incidents[i]?.id)))add(out,"CRISIS_COMMUNICATION_MISSING","BLOCKER",`incidents[${i}]`,"High/critical incident has no linked communication record.");
 return report(out,incidents.length,comms.length);
}
function report(issues,incidents,communications){return{schemaVersion:1,readOnly:true,mutated:false,status:issues.some(x=>x.severity==="BLOCKER")?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{incidents,communications,issueCount:issues.length,blockers:issues.filter(x=>x.severity==="BLOCKER").length,high:issues.filter(x=>x.severity==="HIGH").length}};}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){const r=evaluate({incidents:[],communications:[]});console.log(JSON.stringify(r,null,2));if(r.status!=="PASS")process.exitCode=1;return;}const i=a.indexOf("--input");if(i<0||!a[i+1]){console.error("Usage: node phase332-*.mjs --input crisis-register.json [--output report.json]");process.exitCode=2;return;}let x;try{x=JSON.parse(fs.readFileSync(a[i+1],"utf8"));}catch(e){console.error(e.message);process.exitCode=2;return;}const r=evaluate(x),j=JSON.stringify(r,null,2)+"\n",o=a.indexOf("--output");if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],j);else process.stdout.write(j);if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main();

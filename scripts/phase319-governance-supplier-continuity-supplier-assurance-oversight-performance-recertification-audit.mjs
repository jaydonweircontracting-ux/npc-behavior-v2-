#!/usr/bin/env node
/**
 * Phase 319 — Supplier assurance oversight, performance and recertification audit.
 * Local deterministic read-only register checks.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(!s(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(a,code,severity,message,ref=null)=>a.push({code,severity,message,...(ref?{ref}:{})});
export function evaluate(input={},nowValue=Date.now()){
 const issues=[],suppliers=arr(input.suppliers),assessments=arr(input.assessments),reviews=arr(input.reviews),
 metrics=arr(input.metrics),observations=arr(input.observations),certifications=arr(input.certifications),
 actions=arr(input.actions),recertifications=arr(input.recertifications);
 const supplierMap=new Map(),assessmentMap=new Map(),now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 for(const x of suppliers){const id=s(x.id);if(!id){add(issues,"SUPPLIER_ID_MISSING","ERROR","Supplier has no identifier.");continue;}
  if(supplierMap.has(id))add(issues,"SUPPLIER_ID_DUPLICATE","ERROR","Supplier identifier is duplicated.",id);
  supplierMap.set(id,x);if(!s(x.name))add(issues,"SUPPLIER_NAME_MISSING","ERROR","Supplier name is missing.",id);
  if(!s(x.owner))add(issues,"SUPPLIER_OWNER_MISSING","ERROR","Internal supplier owner is missing.",id);
  if(!["active","conditional","suspended","exited","pending"].includes(s(x.status)))add(issues,"SUPPLIER_STATUS_INVALID","ERROR","Supplier status is invalid.",id);
  if(x.status==="active"&&!s(x.criticality))add(issues,"SUPPLIER_CRITICALITY_MISSING","REVIEW","Active supplier has no criticality classification.",id);
 }
 for(const a of assessments){const id=s(a.id);if(!id){add(issues,"ASSESSMENT_ID_MISSING","ERROR","Assurance assessment has no identifier.");continue;}
  if(assessmentMap.has(id))add(issues,"ASSESSMENT_ID_DUPLICATE","ERROR","Assessment identifier is duplicated.",id);
  assessmentMap.set(id,a);if(!supplierMap.has(s(a.supplierId)))add(issues,"ASSESSMENT_SUPPLIER_DANGLING","ERROR","Assessment references an unknown supplier.",id);
  if(!s(a.assessor))add(issues,"ASSESSOR_MISSING","ERROR","Assessment has no accountable assessor.",id);
  if(!dt(a.assessedAt))add(issues,"ASSESSMENT_DATE_INVALID","ERROR","Assessment date is missing or invalid.",id);
  if(!["approved","conditional","rejected","pending"].includes(s(a.decision)))add(issues,"ASSESSMENT_DECISION_INVALID","ERROR","Assessment decision is invalid.",id);
  if(!s(a.evidenceId))add(issues,"ASSESSMENT_EVIDENCE_MISSING","ERROR","Assessment evidence reference is missing.",id);
  const expiry=dt(a.expiresAt);if(a.expiresAt&&!expiry)add(issues,"ASSESSMENT_EXPIRY_INVALID","ERROR","Assessment expiry date is invalid.",id);
  if(a.decision==="approved"&&expiry&&expiry<now)add(issues,"APPROVED_ASSESSMENT_EXPIRED","ERROR","Supplier remains approved under an expired assessment.",id);
 }
 for(const r of reviews){const id=s(r.id),due=dt(r.dueAt),done=dt(r.completedAt);
  if(!supplierMap.has(s(r.supplierId)))add(issues,"REVIEW_SUPPLIER_DANGLING","ERROR","Oversight review references an unknown supplier.",id||null);
  if(!s(r.reviewer))add(issues,"REVIEWER_MISSING","ERROR","Oversight review has no reviewer.",id||null);
  if(!due)add(issues,"REVIEW_DUE_INVALID","ERROR","Oversight review due date is missing or invalid.",id||null);
  if(!done&&due&&due<now)add(issues,"OVERSIGHT_REVIEW_OVERDUE","ERROR","Supplier oversight review is overdue.",id||null);
  if(done&&!s(r.outcome))add(issues,"REVIEW_OUTCOME_MISSING","ERROR","Completed oversight review has no outcome.",id||null);
  if(done&&!s(r.evidenceId))add(issues,"REVIEW_EVIDENCE_MISSING","ERROR","Completed oversight review has no evidence reference.",id||null);
 }
 for(const m of metrics){const id=s(m.id);if(!id)add(issues,"METRIC_ID_MISSING","ERROR","Supplier performance metric has no identifier.",null);
  if(!s(m.name))add(issues,"METRIC_NAME_MISSING","ERROR","Performance metric name is missing.",id||null);
  if(!Number.isFinite(Number(m.target)))add(issues,"METRIC_TARGET_INVALID","ERROR","Performance metric target is missing or non-numeric.",id||null);
  if(!["higher","lower","equal"].includes(s(m.direction)))add(issues,"METRIC_DIRECTION_INVALID","ERROR","Metric direction must be higher, lower or equal.",id||null);
 }
 for(const o of observations){const id=s(o.id),metric=metrics.find(m=>s(m.id)===s(o.metricId));
  if(!supplierMap.has(s(o.supplierId)))add(issues,"OBSERVATION_SUPPLIER_DANGLING","ERROR","Performance observation references an unknown supplier.",id||null);
  if(!metric)add(issues,"OBSERVATION_METRIC_DANGLING","ERROR","Observation references an unknown metric.",id||null);
  if(!dt(o.observedAt))add(issues,"OBSERVATION_DATE_INVALID","ERROR","Observation date is missing or invalid.",id||null);
  if(!Number.isFinite(Number(o.value)))add(issues,"OBSERVATION_VALUE_INVALID","ERROR","Observation value is missing or non-numeric.",id||null);
  if(!s(o.evidenceId))add(issues,"OBSERVATION_EVIDENCE_MISSING","ERROR","Observation has no supporting evidence.",id||null);
  if(metric&&Number.isFinite(Number(o.value))&&Number.isFinite(Number(metric.target))){
   const pass=metric.direction==="higher"?Number(o.value)>=Number(metric.target):metric.direction==="lower"?Number(o.value)<=Number(metric.target):Number(o.value)===Number(metric.target);
   if(!pass)add(issues,"PERFORMANCE_TARGET_MISSED","REVIEW","Supplier performance observation misses its stated target.",id||null);
  }
 }
 for(const c of certifications){const id=s(c.id),expiry=dt(c.expiresAt);
  if(!supplierMap.has(s(c.supplierId)))add(issues,"CERTIFICATION_SUPPLIER_DANGLING","ERROR","Certification references an unknown supplier.",id||null);
  if(!s(c.name)||!s(c.issuer))add(issues,"CERTIFICATION_IDENTITY_INCOMPLETE","ERROR","Certification name or issuer is missing.",id||null);
  if(!dt(c.issuedAt))add(issues,"CERTIFICATION_ISSUE_DATE_INVALID","ERROR","Certification issue date is missing or invalid.",id||null);
  if(!expiry)add(issues,"CERTIFICATION_EXPIRY_MISSING","ERROR","Certification expiry date is missing or invalid.",id||null);
  else if(expiry<now&&c.status==="current")add(issues,"CERTIFICATION_EXPIRED_CURRENT","ERROR","Expired certification remains current.",id||null);
  if(!s(c.evidenceId))add(issues,"CERTIFICATION_EVIDENCE_MISSING","ERROR","Certification evidence reference is missing.",id||null);
 }
 for(const r of recertifications){const id=s(r.id);
  if(!supplierMap.has(s(r.supplierId)))add(issues,"RECERT_SUPPLIER_DANGLING","ERROR","Recertification references an unknown supplier.",id||null);
  if(!s(r.owner))add(issues,"RECERT_OWNER_MISSING","ERROR","Recertification has no accountable owner.",id||null);
  if(!dt(r.dueAt))add(issues,"RECERT_DUE_INVALID","ERROR","Recertification due date is missing or invalid.",id||null);
  if(r.status==="completed"&&!dt(r.completedAt))add(issues,"RECERT_COMPLETION_DATE_MISSING","ERROR","Completed recertification has no completion date.",id||null);
  if(r.status==="completed"&&!s(r.decision))add(issues,"RECERT_DECISION_MISSING","ERROR","Completed recertification has no decision.",id||null);
  if(r.status!=="completed"&&dt(r.dueAt)&&dt(r.dueAt)<now)add(issues,"RECERT_OVERDUE","ERROR","Supplier recertification is overdue.",id||null);
  if(r.status==="completed"&&!s(r.evidenceId))add(issues,"RECERT_EVIDENCE_MISSING","ERROR","Completed recertification has no evidence.",id||null);
 }
 for(const a of actions){const id=s(a.id);
  if(!supplierMap.has(s(a.supplierId)))add(issues,"ACTION_SUPPLIER_DANGLING","ERROR","Supplier action references an unknown supplier.",id||null);
  if(!s(a.owner))add(issues,"ACTION_OWNER_MISSING","ERROR","Supplier assurance action has no owner.",id||null);
  if(!dt(a.dueAt))add(issues,"ACTION_DUE_INVALID","ERROR","Supplier action due date is missing or invalid.",id||null);
  if(a.status==="closed"&&!s(a.closureEvidenceId))add(issues,"ACTION_CLOSURE_EVIDENCE_MISSING","ERROR","Closed supplier action has no closure evidence.",id||null);
  if(a.status!=="closed"&&dt(a.dueAt)&&dt(a.dueAt)<now)add(issues,"SUPPLIER_ACTION_OVERDUE","ERROR","Supplier assurance action is overdue.",id||null);
 }
 const errors=issues.filter(x=>x.severity==="ERROR").length,reviewsCount=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":reviewsCount?"REVIEW":"PASS",issues,
 summary:{suppliers:suppliers.length,assessments:assessments.length,reviews:reviews.length,metrics:metrics.length,observations:observations.length,certifications:certifications.length,recertifications:recertifications.length,actions:actions.length,errors,reviewItems:reviewsCount}};
}
function selfTest(){const r=evaluate({suppliers:[{id:"s1",name:"Provider",owner:"Owner",status:"active",criticality:"high"}],
 assessments:[{id:"a1",supplierId:"s1",assessor:"Reviewer",assessedAt:"2026-01-01",decision:"approved",evidenceId:"ev1",expiresAt:"2027-01-01"}],
 metrics:[{id:"m1",name:"Availability",target:99,direction:"higher"}],
 observations:[{id:"o1",supplierId:"s1",metricId:"m1",observedAt:"2026-02-01",value:99.5,evidenceId:"ev2"}]},Date.parse("2026-03-01"));
 if(r.status!=="PASS")throw new Error(JSON.stringify(r));return r;}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){selfTest();process.stdout.write("PASS self-test\\n");return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase319-*.mjs --input supplier-assurance.json [--output report.json] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),json=JSON.stringify(r,null,2)+"\\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],json);else process.stdout.write(json);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;}
if(import.meta.url===new URL(process.argv[1],"file:").href)main();

#!/usr/bin/env node
/**
 * Phase 368 — Supplier performance scorecards and service review.
 * Deterministic, read-only audit of supplied scorecard/review metadata.
 */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const date=v=>{if(!str(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],suppliers=arr(input?.suppliers),metrics=arr(input?.metrics),scorecards=arr(input?.scorecards),reviews=arr(input?.serviceReviews),actions=arr(input?.correctiveActions);
 const supplierIds=new Set(suppliers.map(x=>str(x?.id)).filter(Boolean)),metricIds=new Set(),cardIds=new Set();
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier records supplied.");
 for(const [i,m] of metrics.entries()){
  const p="metrics["+i+"]",id=str(m?.id);
  if(!id)add(issues,"BLOCKER","METRIC_ID_MISSING",p,"Performance metric ID missing.");
  else if(metricIds.has(id))add(issues,"BLOCKER","METRIC_ID_DUPLICATE",p,"Metric ID duplicated.");else metricIds.add(id);
  if(!supplierIds.has(str(m?.supplierId)))add(issues,"BLOCKER","METRIC_SUPPLIER_UNRESOLVED",p,"Metric supplier does not resolve.");
  if(!str(m?.name))add(issues,"REVIEW","METRIC_NAME_MISSING",p,"Metric name missing.");
  if(!str(m?.unit))add(issues,"REVIEW","METRIC_UNIT_MISSING",p,"Metric unit missing.");
  if(typeof m?.target!=="number"||!Number.isFinite(m.target))add(issues,"REVIEW","METRIC_TARGET_INVALID",p,"Numeric target is missing.");
  if(!["higher","lower","equal"].includes(str(m?.direction).toLowerCase()))add(issues,"REVIEW","METRIC_DIRECTION_INVALID",p,"Target direction must be higher, lower, or equal.");
  if(!str(m?.measurementFrequency))add(issues,"REVIEW","METRIC_FREQUENCY_MISSING",p,"Measurement frequency missing.");
  if(!str(m?.owner))add(issues,"REVIEW","METRIC_OWNER_MISSING",p,"Metric owner missing.");
 }
 for(const [i,c] of scorecards.entries()){
  const p="scorecards["+i+"]",id=str(c?.id),sid=str(c?.supplierId);
  if(!id)add(issues,"BLOCKER","SCORECARD_ID_MISSING",p,"Scorecard ID missing.");
  else if(cardIds.has(id))add(issues,"BLOCKER","SCORECARD_ID_DUPLICATE",p,"Scorecard ID duplicated.");else cardIds.add(id);
  if(!supplierIds.has(sid))add(issues,"BLOCKER","SCORECARD_SUPPLIER_UNRESOLVED",p,"Scorecard supplier does not resolve.");
  if(!date(c?.periodStart)||!date(c?.periodEnd)||date(c?.periodStart)>date(c?.periodEnd))add(issues,"REVIEW","SCORECARD_PERIOD_INVALID",p,"Scorecard coverage period is missing or invalid.");
  if(!date(c?.recordedAt))add(issues,"REVIEW","SCORECARD_DATE_MISSING",p,"Scorecard record date missing.");
  if(!str(c?.reviewer))add(issues,"REVIEW","SCORECARD_REVIEWER_MISSING",p,"Scorecard reviewer missing.");
  if(!str(c?.overallRating))add(issues,"REVIEW","OVERALL_RATING_MISSING",p,"Overall performance rating missing.");
  const observations=arr(c?.observations);
  if(!observations.length)add(issues,"REVIEW","OBSERVATIONS_EMPTY",p,"No metric observations recorded.");
  for(const [j,o] of observations.entries()){
   const q=p+".observations["+j+"]",mid=str(o?.metricId),metric=metrics.find(x=>str(x?.id)===mid);
   if(!metricIds.has(mid))add(issues,"BLOCKER","OBSERVATION_METRIC_UNRESOLVED",q,"Observation metric does not resolve.");
   if(typeof o?.actual!=="number"||!Number.isFinite(o.actual))add(issues,"REVIEW","OBSERVATION_VALUE_INVALID",q,"Numeric actual value missing.");
   if(!date(o?.measuredAt))add(issues,"REVIEW","OBSERVATION_DATE_MISSING",q,"Measurement date missing.");
   if(!str(o?.evidenceReference))add(issues,"REVIEW","OBSERVATION_EVIDENCE_MISSING",q,"Observation evidence reference missing.");
   if(metric&&typeof o?.actual==="number"&&typeof metric.target==="number"){
    const dir=str(metric.direction).toLowerCase(),miss=dir==="higher"?o.actual<metric.target:dir==="lower"?o.actual>metric.target:o.actual!==metric.target;
    if(miss&&!str(o?.varianceExplanation))add(issues,"REVIEW","TARGET_VARIANCE_UNEXPLAINED",q,"Metric target miss/variance has no explanation.");
   }
  }
 }
 const reviewIds=new Set();
 for(const [i,r] of reviews.entries()){
  const p="serviceReviews["+i+"]",id=str(r?.id);
  if(!id)add(issues,"BLOCKER","SERVICE_REVIEW_ID_MISSING",p,"Service review ID missing.");
  else if(reviewIds.has(id))add(issues,"BLOCKER","SERVICE_REVIEW_ID_DUPLICATE",p,"Service review ID duplicated.");else reviewIds.add(id);
  if(!supplierIds.has(str(r?.supplierId)))add(issues,"BLOCKER","REVIEW_SUPPLIER_UNRESOLVED",p,"Service review supplier does not resolve.");
  if(!date(r?.heldAt))add(issues,"REVIEW","SERVICE_REVIEW_DATE_MISSING",p,"Service review date missing.");
  if(!str(r?.chair))add(issues,"REVIEW","SERVICE_REVIEW_CHAIR_MISSING",p,"Review chair/owner missing.");
  if(!str(r?.attendees))add(issues,"REVIEW","ATTENDANCE_MISSING",p,"Review attendance record missing.");
  if(!str(r?.agendaReference))add(issues,"REVIEW","AGENDA_MISSING",p,"Review agenda reference missing.");
  if(!str(r?.minutesReference))add(issues,"REVIEW","MINUTES_MISSING",p,"Review minutes/decision record missing.");
  if(!str(r?.decisions))add(issues,"REVIEW","DECISIONS_MISSING",p,"Review decisions/outcomes missing.");
  if(!date(r?.nextReviewDueAt))add(issues,"REVIEW","NEXT_REVIEW_DATE_MISSING",p,"Next service review date missing.");
  else if(date(r.nextReviewDueAt)<now)add(issues,"BLOCKER","SERVICE_REVIEW_OVERDUE",p,"Next service review is overdue.");
 }
 for(const [i,a] of actions.entries()){
  const p="correctiveActions["+i+"]";
  if(!supplierIds.has(str(a?.supplierId)))add(issues,"BLOCKER","ACTION_SUPPLIER_UNRESOLVED",p,"Corrective action supplier does not resolve.");
  if(!str(a?.sourceScorecardId)||!cardIds.has(str(a.sourceScorecardId)))add(issues,"BLOCKER","ACTION_SCORECARD_UNRESOLVED",p,"Corrective action does not link to a scorecard.");
  if(!str(a?.owner))add(issues,"REVIEW","ACTION_OWNER_MISSING",p,"Corrective action owner missing.");
  if(!date(a?.dueAt))add(issues,"REVIEW","ACTION_DUE_DATE_MISSING",p,"Corrective action due date missing.");
  else if(date(a.dueAt)<now&&str(a?.status).toLowerCase()!=="closed")add(issues,"BLOCKER","CORRECTIVE_ACTION_OVERDUE",p,"Corrective action is overdue and not closed.");
  if(str(a?.status).toLowerCase()==="closed"&&!str(a?.closureEvidence))add(issues,"REVIEW","ACTION_CLOSURE_EVIDENCE_MISSING",p,"Closed corrective action lacks closure evidence.");
  if(a?.repeatFinding===true&&!str(a?.rootCauseReference))add(issues,"REVIEW","REPEAT_FINDING_ROOT_CAUSE_MISSING",p,"Repeat finding lacks root-cause review reference.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:368,audit:"Supplier performance scorecards and service review",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,metrics:metrics.length,scorecards:scorecards.length,serviceReviews:reviews.length,correctiveActions:actions.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={suppliers:[{id:"s1"}],metrics:[{id:"m1",supplierId:"s1",name:"Availability",unit:"percent",target:99.9,direction:"higher",measurementFrequency:"monthly",owner:"Service owner"}],scorecards:[{id:"sc1",supplierId:"s1",periodStart:"2026-11-01",periodEnd:"2026-11-30",recordedAt:"2026-12-05",reviewer:"Vendor manager",overallRating:"good",observations:[{metricId:"m1",actual:99.95,measuredAt:"2026-11-30",evidenceReference:"metrics/nov"}]}],serviceReviews:[{id:"r1",supplierId:"s1",heldAt:"2026-12-10",chair:"Vendor manager",attendees:"Ops; vendor",agendaReference:"agenda/1",minutesReference:"minutes/1",decisions:"Continue service",nextReviewDueAt:"2027-03-10"}],correctiveActions:[]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.serviceReviews[0].nextReviewDueAt="2026-12-01";
 if(evaluate(bad).status!=="BLOCKED")throw new Error("overdue service review should BLOCK");
 return "2 self-tests passed";
}
function main(){const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase368-audit.mjs --input register.json [--output report.json] [--self-test]");const r=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),v=JSON.stringify(r,null,2)+"\n";if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],v);else process.stdout.write(v);process.exitCode=r.status==="BLOCKED"?2:r.status==="REVIEW"?1:0;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

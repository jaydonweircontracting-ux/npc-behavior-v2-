#!/usr/bin/env node
/** Phase 338: supplier risk appetite and residual-risk acceptance audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const has=v=>typeof v==="string"&&v.trim().length>0;
const dt=v=>has(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const rows=arr(input?.assessments),issues=[],maxAge=Number.isFinite(input?.policy?.acceptanceMaxAgeDays)?input.policy.acceptanceMaxAgeDays:365;
 const add=(severity,code,id,message)=>issues.push({severity,code,assessmentId:id??null,message});
 if(!Array.isArray(input?.assessments))add("BLOCKER","REGISTER_MISSING",null,"assessments must be an array.");
 const ids=new Set();
 for(const [i,r] of rows.entries()){
  if(!r||typeof r!=="object"||Array.isArray(r)){add("BLOCKER","INVALID_RECORD",null,"Invalid record at index "+i);continue;}
  const id=has(r.assessmentId)?r.assessmentId:null;
  if(!id)add("BLOCKER","ID_MISSING",null,"assessmentId is required.");else if(ids.has(id))add("BLOCKER","DUPLICATE_ID",id,"assessmentId must be unique.");else ids.add(id);
  if(!has(r.supplierId))add("BLOCKER","SUPPLIER_LINK_MISSING",id,"supplierId is required.");
  if(!has(r.riskCategory)||!has(r.riskOwner))add("REVIEW","CLASSIFICATION_INCOMPLETE",id,"riskCategory and riskOwner are required.");
  if(!Number.isFinite(r.inherentRiskScore)||!Number.isFinite(r.residualRiskScore))add("REVIEW","RISK_SCORES_MISSING",id,"Numeric inherent and residual scores are required.");
  if(Number.isFinite(r.inherentRiskScore)&&Number.isFinite(r.residualRiskScore)&&r.residualRiskScore>r.inherentRiskScore)add("REVIEW","RESIDUAL_EXCEEDS_INHERENT",id,"Residual score exceeds inherent score.");
  if(!Number.isFinite(r.appetiteLimit))add("REVIEW","APPETITE_LIMIT_MISSING",id,"appetiteLimit is required.");
  else if(Number.isFinite(r.residualRiskScore)&&r.residualRiskScore>r.appetiteLimit){
   if(r.acceptanceStatus!=="accepted")add("BLOCKER","ABOVE_APPETITE_UNACCEPTED",id,"Residual risk exceeds appetite without explicit acceptance.");
   if(r.acceptanceStatus==="accepted"&&!has(r.acceptanceId))add("BLOCKER","ACCEPTANCE_RECORD_MISSING",id,"Acceptance record is missing.");
  }
  if(r.acceptanceStatus==="accepted"){
   if(!has(r.acceptedBy)||!has(r.approvalAuthority))add("BLOCKER","ACCEPTANCE_AUTHORITY_MISSING",id,"Named approver and approval authority are required.");
   if(!has(r.acceptanceRationale))add("REVIEW","ACCEPTANCE_RATIONALE_MISSING",id,"Acceptance rationale is missing.");
   const expiry=dt(r.acceptanceExpiresAt);if(!expiry)add("BLOCKER","ACCEPTANCE_EXPIRY_MISSING",id,"A valid acceptance expiry is required.");else if(expiry<=now)add("BLOCKER","ACCEPTANCE_EXPIRED",id,"Acceptance has expired.");
   if(!dt(r.acceptedAt))add("REVIEW","ACCEPTANCE_DATE_MISSING",id,"A valid acceptedAt date is required.");
   if(!has(r.reviewCadence))add("REVIEW","REVIEW_CADENCE_MISSING",id,"Periodic review cadence is missing.");
  }
  if(r.acceptanceStatus==="rejected"&&!["active","completed"].includes(r.treatmentPlanStatus))add("BLOCKER","REJECTED_WITHOUT_TREATMENT",id,"Rejected risk needs an active or completed treatment plan.");
  if(!has(r.controlEvidenceId))add("REVIEW","CONTROL_EVIDENCE_MISSING",id,"Control evidence reference is missing.");
  const reviewed=dt(r.lastReviewedAt);if(!reviewed)add("REVIEW","REVIEW_DATE_MISSING",id,"Valid lastReviewedAt is required.");else if(reviewed>now)add("REVIEW","REVIEW_DATE_FUTURE",id,"Review date is in the future.");else if(now-reviewed>maxAge*86400000)add("REVIEW","REVIEW_STALE",id,"Risk review exceeds freshness window.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:338,audit:"supplier-risk-appetite-residual-risk-acceptance-review",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{assessments:rows.length,blockers,reviewItems:issues.length-blockers,acceptanceMaxAgeDays:maxAge}};
}
function selfTest(){
 const ok={assessments:[{assessmentId:"a1",supplierId:"s1",riskCategory:"availability",riskOwner:"owner",inherentRiskScore:8,residualRiskScore:6,appetiteLimit:5,acceptanceStatus:"accepted",acceptanceId:"acc1",acceptedBy:"CRO",approvalAuthority:"committee",acceptanceRationale:"temporary mitigation",acceptedAt:"2026-12-01T00:00:00Z",acceptanceExpiresAt:"2027-06-01T00:00:00Z",reviewCadence:"monthly",controlEvidenceId:"ctl1",lastReviewedAt:"2026-12-01T00:00:00Z"}]};
 if(evaluate(ok).status!=="PASS")throw Error("valid acceptance should PASS");
 const bad=evaluate({assessments:[{assessmentId:"a2",supplierId:"s2",inherentRiskScore:8,residualRiskScore:7,appetiteLimit:5}]});
 if(bad.status!=="BLOCKED")throw Error("unaccepted above-appetite risk should BLOCK");
 return{validAcceptance:"PASS",unacceptedRisk:bad.status};
}
function main(argv){if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase338-...mjs --input assessments.json [--output report.json]\n");process.exitCode=2;return;}const r=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(r,null,2)+"\n",o=argv.indexOf("--output");if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);if(r.status==="BLOCKED")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));

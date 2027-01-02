#!/usr/bin/env node
/** Phase 403: deterministic read-only treatment outcome and residual-risk audit. */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const a=v=>Array.isArray(v)?v:[];
const d=v=>{if(!v)return null;const n=Date.parse(v);return Number.isFinite(n)?n:null};
const num=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=d(nowValue);if(now===null)throw new TypeError("Invalid evaluation date");
 const issues=[], treatments=a(input?.treatments), validations=a(input?.validations), reassessments=a(input?.reassessments), findings=a(input?.findings);
 const add=(severity,code,id,message)=>issues.push({severity,code,entityId:s(id)||null,message});
 const tm=new Map(), seenT=new Set(), seenV=new Set(), seenR=new Set(), vb=new Map(), rb=new Map();
 for(const t of treatments){const id=s(t?.id);if(!id){add("BLOCKER","TREATMENT_ID_MISSING",null,"Treatment ID missing.");continue}
  if(seenT.has(id))add("BLOCKER","TREATMENT_ID_DUPLICATE",id,"Duplicate treatment ID.");seenT.add(id);tm.set(id,t);
  if(!s(t.owner))add("REVIEW","TREATMENT_OWNER_MISSING",id,"Treatment owner missing.");
  if(!s(t.status))add("REVIEW","TREATMENT_STATUS_MISSING",id,"Treatment status missing.");
  if(!s(t.controlId))add("REVIEW","CONTROL_LINK_MISSING",id,"Control link missing.");
 }
 for(const v of validations){const id=s(v?.id),tid=s(v?.treatmentId);
  if(!id)add("BLOCKER","VALIDATION_ID_MISSING",tid,"Validation ID missing.");else if(seenV.has(id))add("BLOCKER","VALIDATION_ID_DUPLICATE",id,"Duplicate validation ID.");else seenV.add(id);
  if(!tm.has(tid)){add("BLOCKER","VALIDATION_TREATMENT_UNKNOWN",id||tid,"Validation references unknown treatment.");continue}
  const list=vb.get(tid)||[];list.push(v);vb.set(tid,list);
  if(!d(v.completedAt))add("REVIEW","VALIDATION_DATE_INVALID",id,"Validation completion date missing or invalid.");
  if(d(v.completedAt)>now)add("REVIEW","VALIDATION_FUTURE_DATED",id,"Validation date is in the future.");
  if(!s(v.validator))add("REVIEW","VALIDATOR_MISSING",id,"Validator missing.");
  if(!s(v.method))add("REVIEW","VALIDATION_METHOD_MISSING",id,"Validation method missing.");
  if(!s(v.evidenceRef))add("REVIEW","VALIDATION_EVIDENCE_MISSING",id,"Validation evidence reference missing.");
  if(!["PASS","PARTIAL","FAIL"].includes(s(v.outcome).toUpperCase()))add("REVIEW","VALIDATION_OUTCOME_INVALID",id,"Outcome must be PASS, PARTIAL, or FAIL.");
  if(v.independent===true&&s(v.validator)===s(tm.get(tid).owner))add("REVIEW","INDEPENDENCE_CONFLICT",id,"Validator matches treatment owner despite independence assertion.");
 }
 for(const r of reassessments){const id=s(r?.id),tid=s(r?.treatmentId);
  if(!id)add("BLOCKER","REASSESSMENT_ID_MISSING",tid,"Reassessment ID missing.");else if(seenR.has(id))add("BLOCKER","REASSESSMENT_ID_DUPLICATE",id,"Duplicate reassessment ID.");else seenR.add(id);
  if(!tm.has(tid)){add("BLOCKER","REASSESSMENT_TREATMENT_UNKNOWN",id||tid,"Reassessment references unknown treatment.");continue}
  const list=rb.get(tid)||[];list.push(r);rb.set(tid,list);
  if(!d(r.assessedAt))add("REVIEW","REASSESSMENT_DATE_INVALID",id,"Reassessment date missing or invalid.");
  if(!s(r.assessor))add("REVIEW","ASSESSOR_MISSING",id,"Assessor missing.");
  if(!s(r.evidenceRef))add("REVIEW","REASSESSMENT_EVIDENCE_MISSING",id,"Reassessment evidence reference missing.");
  if(!num(r.beforeScore)||!num(r.afterScore))add("REVIEW","RISK_SCORE_INVALID",id,"Before/after scores must be finite non-negative numbers.");
  if(num(r.beforeScore)&&num(r.afterScore)&&r.afterScore>r.beforeScore)add("REVIEW","RESIDUAL_RISK_INCREASED",id,"Residual risk increased after treatment.");
  if(r.accepted===true&&(!s(r.acceptanceOwner)||!d(r.acceptanceExpiresAt)))add("REVIEW","RISK_ACCEPTANCE_INCOMPLETE",id,"Accepted risk requires owner and valid expiry.");
  if(r.accepted===true&&d(r.acceptanceExpiresAt)!==null&&d(r.acceptanceExpiresAt)<=now)add("REVIEW","RISK_ACCEPTANCE_EXPIRED",id,"Risk acceptance expired.");
 }
 const latest=list=>list.filter(x=>d(x.completedAt??x.assessedAt)!==null&&d(x.completedAt??x.assessedAt)<=now).sort((x,y)=>d(y.completedAt??y.assessedAt)-d(x.completedAt??x.assessedAt)||s(x.id).localeCompare(s(y.id)))[0];
 for(const t of treatments){const id=s(t?.id);if(!id)continue;const status=s(t.status).toUpperCase(),v=latest(vb.get(id)||[]),r=latest(rb.get(id)||[]);
  if(["COMPLETE","CLOSED","IMPLEMENTED"].includes(status)&&!v)add("BLOCKER","CLOSED_WITHOUT_VALIDATION",id,"Completed treatment has no completed validation.");
  if(v&&["PARTIAL","FAIL"].includes(s(v.outcome).toUpperCase()))add("BLOCKER","TREATMENT_OUTCOME_NOT_EFFECTIVE",id,"Latest validation is partial or failed.");
  if(["COMPLETE","CLOSED","IMPLEMENTED"].includes(status)&&!r)add("REVIEW","RESIDUAL_RISK_NOT_REASSESSED",id,"Completed treatment has no dated residual-risk reassessment.");
  if(v&&r&&d(r.assessedAt)<d(v.completedAt))add("REVIEW","REASSESSMENT_PRECEDES_VALIDATION",id,"Latest reassessment predates latest validation.");
  if(v&&r&&s(v.outcome).toUpperCase()==="PASS"&&num(r.beforeScore)&&num(r.afterScore)&&r.afterScore>r.beforeScore)add("BLOCKER","PASS_WITH_INCREASED_RESIDUAL_RISK",id,"Passing validation is paired with increased residual risk.");
  if(t.reopenRequired===true&&!["REOPENED","IN_PROGRESS","REMEDIATION"].includes(status))add("BLOCKER","REOPEN_TRIGGER_NOT_ACTIONED",id,"Reopening trigger is not reflected in treatment status.");
  if(t.reopenRequired===true&&!s(t.reopenReason))add("REVIEW","REOPEN_REASON_MISSING",id,"Reopening rationale missing.");
 }
 for(const f of findings){const id=s(f?.id),tid=s(f?.treatmentId);if(tid&&!tm.has(tid))add("REVIEW","FINDING_TREATMENT_UNKNOWN",id||tid,"Finding references unknown treatment.");if(f?.reopenRequired===true&&!s(f.reopenReason))add("REVIEW","FINDING_REOPEN_REASON_MISSING",id,"Finding reopening rationale missing.");}
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviews=issues.length-blockers;
 return {schemaVersion:1,phase:403,audit:"treatment-outcome-validation-and-residual-risk-reassessment",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviews?"REVIEW":"PASS",issues,summary:{treatments:treatments.length,validations:validations.length,reassessments:reassessments.length,findings:findings.length,blockers,reviews,passedValidations:validations.filter(v=>s(v.outcome).toUpperCase()==="PASS").length,partialOrFailedValidations:validations.filter(v=>["PARTIAL","FAIL"].includes(s(v.outcome).toUpperCase())).length}};
}
function selfTest(){
 const ok=evaluate({treatments:[{id:"T1",controlId:"C1",owner:"a",status:"COMPLETE"}],validations:[{id:"V1",treatmentId:"T1",completedAt:"2026-12-01",validator:"b",method:"sample",evidenceRef:"E1",outcome:"PASS"}],reassessments:[{id:"R1",treatmentId:"T1",assessedAt:"2026-12-02",assessor:"c",evidenceRef:"E2",beforeScore:8,afterScore:3}]});
 if(ok.status!=="PASS")throw Error("clean fixture did not PASS");
 const bad=evaluate({treatments:[{id:"T2",owner:"a",status:"CLOSED",reopenRequired:true}],validations:[{id:"V2",treatmentId:"T2",completedAt:"2026-12-01",validator:"a",method:"test",evidenceRef:"E",outcome:"FAIL"}]});
 for(const c of ["TREATMENT_OUTCOME_NOT_EFFECTIVE","RESIDUAL_RISK_NOT_REASSESSED","REOPEN_TRIGGER_NOT_ACTIONED"])if(!bad.issues.some(x=>x.code===c))throw Error("missing "+c);
 return {clean:ok.status,negative:bad.status,assertions:4};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{const args=process.argv.slice(2),i=args.indexOf("--input");if(i<0||!args[i+1]){process.stderr.write("Usage: node phase403-...mjs --input register.json [--output report.json] [--self-test]\n");process.exitCode=2}else{const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1}}

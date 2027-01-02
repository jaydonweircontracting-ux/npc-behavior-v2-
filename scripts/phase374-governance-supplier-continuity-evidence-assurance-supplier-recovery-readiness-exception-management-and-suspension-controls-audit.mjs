#!/usr/bin/env node
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"?v.trim():"";
const dt=v=>str(v)?Date.parse(v):NaN;
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new Error("Invalid nowValue");
 const issues=[],suppliers=arr(input?.suppliers);
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIERS_MISSING","suppliers","No supplier exception records supplied.");
 suppliers.forEach((s,i)=>{
  const p="suppliers["+i+"]";
  arr(s?.exceptions).forEach((e,j)=>{
   const q=p+".exceptions["+j+"]",expiry=dt(e.expiresAt),requested=dt(e.requestedAt);
   if(!str(e.exceptionId)||!str(e.controlOrRequirement))add(issues,"BLOCKER","EXCEPTION_ID_OR_SCOPE_MISSING",q,"Exception identifier and affected control/requirement are required.");
   if(!str(e.rationale)||!str(e.riskOwner))add(issues,"BLOCKER","RATIONALE_OR_RISK_OWNER_MISSING",q,"Documented rationale and accountable risk owner are required.");
   if(!Number.isFinite(requested))add(issues,"REVIEW","REQUEST_DATE_MISSING",q,"Valid exception request date is required.");
   if(!Number.isFinite(expiry)||expiry<=now)add(issues,"BLOCKER","EXCEPTION_EXPIRED_OR_UNDATED",q,"Exception requires a future expiry date.");
   if(!str(e.approvedBy)||!str(e.approvalAuthority)||!Number.isFinite(dt(e.approvedAt)))add(issues,"BLOCKER","APPROVAL_INVALID",q,"Approver, approval authority, and valid approval date are required.");
   if(!arr(e.compensatingControls).length)add(issues,"BLOCKER","COMPENSATING_CONTROLS_MISSING",q,"No compensating controls are recorded.");
   arr(e.compensatingControls).forEach((c,k)=>{
    const r=q+".compensatingControls["+k+"]";
    if(!str(c.description)||!str(c.owner)||!str(c.evidenceRef))add(issues,"REVIEW","COMPENSATING_CONTROL_INCOMPLETE",r,"Control description, owner, and evidence reference are required.");
    if(c.effective!==true)add(issues,"BLOCKER","COMPENSATING_CONTROL_NOT_CONFIRMED",r,"Compensating control is not recorded as effective.");
   });
   if(e.status==="RENEWED"&&(!Number.isFinite(dt(e.renewedAt))||!Number.isFinite(dt(e.renewedExpiry))||dt(e.renewedExpiry)<=now||!str(e.renewedBy)))
    add(issues,"BLOCKER","RENEWAL_INVALID",q,"Renewal requires a named approver, dates, and future expiry.");
   if(e.status==="CLOSED"&&!str(e.closureEvidenceRef))add(issues,"REVIEW","EXCEPTION_CLOSURE_EVIDENCE_MISSING",q,"Closed exception lacks closure evidence reference.");
  });
  const active=arr(s?.exceptions).filter(e=>e.status==="ACTIVE"&&dt(e.expiresAt)>now);
  const blockers=issues.some(x=>x.path.startsWith(p)&&x.severity==="BLOCKER");
  if(s.readinessStatus==="ACTIVE"&&(s.suspensionRequired===true||blockers))
   add(issues,"BLOCKER","ACTIVE_READINESS_REQUIRES_SUSPENSION_REVIEW",p,"Readiness remains ACTIVE despite suspension trigger or exception blocker.");
  if(s.readinessStatus==="SUSPENDED"&&s.reinstatement?.approved===true){
   if(!str(s.reinstatement.approvedBy)||!str(s.reinstatement.authority)||!Number.isFinite(dt(s.reinstatement.approvedAt))||!str(s.reinstatement.evidenceRef))
    add(issues,"BLOCKER","REINSTATEMENT_APPROVAL_INCOMPLETE",p+".reinstatement","Reinstatement requires approver, authority, date, and evidence reference.");
   if(arr(s.reinstatement.openConditions).length)add(issues,"BLOCKER","REINSTATEMENT_WITH_OPEN_CONDITIONS",p+".reinstatement","Reinstatement approval has open conditions.");
  }
  if(s.readinessStatus==="SUSPENDED"&&!s.reinstatement?.approved&&active.length===0)
   add(issues,"REVIEW","SUSPENSION_WITHOUT_ACTIVE_EXCEPTION",p,"Suspension has no current active exception; confirm whether suspension remains necessary.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:374,audit:"supplier-recovery-readiness-exception-management-and-suspension-controls",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,exceptions:suppliers.reduce((n,s)=>n+arr(s.exceptions).length,0),blockers,reviews:issues.length-blockers}};
}
function selfTest(){
 const valid={suppliers:[{supplierId:"S1",readinessStatus:"ACTIVE",exceptions:[{exceptionId:"X1",controlOrRequirement:"Quarterly recovery test",rationale:"Temporary supplier platform migration",riskOwner:"Continuity manager",requestedAt:"2026-12-01",expiresAt:"2027-06-01",approvedBy:"Risk chair",approvalAuthority:"Delegated risk authority",approvedAt:"2026-12-02",status:"ACTIVE",compensatingControls:[{description:"Monthly restore validation",owner:"Supplier lead",evidenceRef:"ev://restore",effective:true}]}]}]};
 if(evaluate(valid).status!=="PASS")throw new Error("Valid exception fixture should PASS");
 const invalid={suppliers:[{supplierId:"S2",readinessStatus:"ACTIVE",suspensionRequired:true,exceptions:[{exceptionId:"X2",controlOrRequirement:"DR test",rationale:"",riskOwner:"",expiresAt:"2026-01-01",status:"ACTIVE",compensatingControls:[]}]}]};
 if(evaluate(invalid).status!=="BLOCKED")throw new Error("Invalid exception fixture should BLOCK");
 return {validFixture:"PASS",invalidFixture:"BLOCKED"};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{const i=process.argv.indexOf("--input");if(i<0||!process.argv[i+1]){console.error("Usage: node phase374-audit.mjs --input exceptions.json [--output report.json] [--self-test]");process.exit(2);}const report=evaluate(JSON.parse(fs.readFileSync(process.argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=process.argv.indexOf("--output");if(o>=0&&process.argv[o+1])fs.writeFileSync(process.argv[o+1],out);else process.stdout.write(out);if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;}

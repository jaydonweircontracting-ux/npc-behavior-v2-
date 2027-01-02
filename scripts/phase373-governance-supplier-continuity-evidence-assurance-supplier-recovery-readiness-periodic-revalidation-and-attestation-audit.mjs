#!/usr/bin/env node
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"?v.trim():"";
const dt=v=>str(v)?Date.parse(v):NaN;
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});

export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue); if(!Number.isFinite(now)) throw new Error("Invalid nowValue");
 const issues=[],suppliers=arr(input?.suppliers);
 if(!suppliers.length)add(issues,"REVIEW","SUPPLIERS_MISSING","suppliers","No supplier records supplied.");
 suppliers.forEach((s,i)=>{
  const p="suppliers["+i+"]",cadence=Number(s?.reviewCadenceDays);
  if(!str(s?.supplierId))add(issues,"BLOCKER","SUPPLIER_ID_MISSING",p,"Supplier identifier is required.");
  if(!Number.isFinite(cadence)||cadence<=0)add(issues,"REVIEW","CADENCE_INVALID",p,"Positive reviewCadenceDays is required.");
  const last=dt(s?.lastRevalidatedAt);
  if(!Number.isFinite(last))add(issues,"REVIEW","REVALIDATION_DATE_MISSING",p,"Last revalidation date is missing.");
  else if(cadence>0&&now-last>cadence*86400000)add(issues,"BLOCKER","REVALIDATION_OVERDUE",p,"Readiness revalidation is overdue.");
  const a=s?.attestation;
  if(!a)add(issues,"REVIEW","ATTESTATION_MISSING",p,"Current supplier attestation is missing.");
  else{
   if(!str(a.signedBy)||!str(a.signerRole))add(issues,"BLOCKER","SIGNER_MISSING",p+".attestation","Signer and role are required.");
   if(!Number.isFinite(dt(a.signedAt)))add(issues,"REVIEW","SIGNATURE_DATE_MISSING",p+".attestation","Valid signature date is required.");
   if(!str(a.scope)||!str(a.evidenceRef))add(issues,"REVIEW","ATTESTATION_SCOPE_OR_EVIDENCE_MISSING",p+".attestation","Attestation scope and evidence reference are required.");
   if(!["NO_MATERIAL_CHANGE","CHANGES_DECLARED"].includes(a.statement))add(issues,"BLOCKER","CHANGE_DECLARATION_INVALID",p+".attestation","Attestation must declare no material change or changes declared.");
  }
  const evidence=arr(s?.evidence);
  if(!evidence.length)add(issues,"REVIEW","EVIDENCE_MISSING",p+".evidence","No readiness evidence records supplied.");
  evidence.forEach((e,j)=>{
   const q=p+".evidence["+j+"]",expiry=dt(e.expiresAt),verified=dt(e.lastVerifiedAt);
   if(!str(e.evidenceId)||!str(e.reference))add(issues,"REVIEW","EVIDENCE_REFERENCE_INCOMPLETE",q,"Evidence ID and reference are required.");
   if(e.expiresAt&&!Number.isFinite(expiry))add(issues,"REVIEW","EXPIRY_INVALID",q,"Evidence expiry date is invalid.");
   else if(Number.isFinite(expiry)&&expiry<=now)add(issues,"BLOCKER","EVIDENCE_EXPIRED",q,"Readiness evidence has expired.");
   if(e.lastVerifiedAt&&!Number.isFinite(verified))add(issues,"REVIEW","VERIFICATION_DATE_INVALID",q,"Evidence verification date is invalid.");
   if(cadence>0&&Number.isFinite(verified)&&now-verified>cadence*86400000)add(issues,"REVIEW","EVIDENCE_REVERIFICATION_DUE",q,"Evidence verification is older than the review cadence.");
  });
  arr(s?.materialChanges).forEach((c,j)=>{
   const q=p+".materialChanges["+j+"]";
   if(!str(c.changeId)||!str(c.description))add(issues,"REVIEW","CHANGE_RECORD_INCOMPLETE",q,"Change ID and description are required.");
   if(c.impactAssessed!==true)add(issues,"BLOCKER","CHANGE_IMPACT_UNASSESSED",q,"Material change impact has not been assessed.");
   if(c.revalidationRequired===true&&c.revalidationStatus!=="COMPLETE")add(issues,"BLOCKER","CHANGE_REVALIDATION_INCOMPLETE",q,"Required change-triggered revalidation is incomplete.");
  });
  arr(s?.dependencies).forEach((d,j)=>{
   const q=p+".dependencies["+j+"]";
   if(!str(d.dependencyId)||!str(d.owner))add(issues,"REVIEW","DEPENDENCY_OWNER_MISSING",q,"Dependency ID and accountable owner are required.");
   if(d.changedSinceLastReview===true&&d.reviewedForImpact!==true)add(issues,"BLOCKER","DEPENDENCY_CHANGE_UNREVIEWED",q,"Changed dependency has not been reviewed for readiness impact.");
  });
  if(s.readinessStatus==="ACTIVE"&&issues.some(x=>x.path.startsWith(p)&&x.severity==="BLOCKER"))
   add(issues,"BLOCKER","ACTIVE_WITH_BLOCKERS",p,"Supplier remains ACTIVE despite blocker findings; assess suspension or escalation.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:373,audit:"supplier-recovery-readiness-periodic-revalidation-and-attestation",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{suppliers:suppliers.length,blockers,reviews:issues.length-blockers}};
}
function selfTest(){
 const good={suppliers:[{supplierId:"S1",reviewCadenceDays:180,lastRevalidatedAt:"2026-12-01",readinessStatus:"ACTIVE",attestation:{signedBy:"Officer",signerRole:"Continuity lead",signedAt:"2026-12-01",scope:"Critical services",evidenceRef:"ev://attest",statement:"NO_MATERIAL_CHANGE"},evidence:[{evidenceId:"E1",reference:"ev://plan",expiresAt:"2027-12-01",lastVerifiedAt:"2026-12-01"}],materialChanges:[],dependencies:[{dependencyId:"D1",owner:"Owner",changedSinceLastReview:false}]}]};
 if(evaluate(good).status!=="PASS")throw new Error("Complete fixture should PASS");
 const bad={suppliers:[{supplierId:"S2",reviewCadenceDays:30,lastRevalidatedAt:"2026-01-01",attestation:{signedBy:"A",signerRole:"B",signedAt:"2026-01-01",scope:"all",evidenceRef:"ev://a",statement:"CHANGES_DECLARED"},evidence:[{evidenceId:"E",reference:"ev://x",expiresAt:"2026-01-01"}],materialChanges:[],dependencies:[]}]};
 if(evaluate(bad).status!=="BLOCKED")throw new Error("Stale fixture should BLOCK");
 return {completeFixture:"PASS",staleFixture:"BLOCKED"};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{
 const i=process.argv.indexOf("--input");
 if(i<0||!process.argv[i+1]){console.error("Usage: node phase373-audit.mjs --input readiness.json [--output report.json] [--self-test]");process.exit(2);}
 const report=evaluate(JSON.parse(fs.readFileSync(process.argv[i+1],"utf8"))),output=JSON.stringify(report,null,2)+"\n",o=process.argv.indexOf("--output");
 if(o>=0&&process.argv[o+1])fs.writeFileSync(process.argv[o+1],output);else process.stdout.write(output);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}

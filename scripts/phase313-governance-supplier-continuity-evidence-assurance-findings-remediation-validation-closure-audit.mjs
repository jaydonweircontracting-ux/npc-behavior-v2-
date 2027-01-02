#!/usr/bin/env node
/**
 * Phase 313 — Assurance finding remediation, independent validation and closure audit.
 * Local deterministic read-only register review.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>s(v)?Date.parse(v):NaN;
const add=(a,code,severity,message,id)=>a.push({code,severity,message,...(id?{recordId:id}:{})});
const idx=a=>new Map(a.filter(x=>s(x?.id)).map(x=>[s(x.id),x]));

export function evaluate(input={},nowValue=Date.now()){
 const out=[], findings=arr(input.findings), plans=arr(input.remediationPlans), validations=arr(input.validations), closures=arr(input.closureApprovals), evidence=arr(input.evidenceReferences);
 const now=Number.isFinite(Number(nowValue))?Number(nowValue):Date.now();
 for(const [name,items] of [["finding",findings],["remediation plan",plans],["validation",validations],["closure approval",closures],["evidence reference",evidence]]){
  const seen=new Set();for(const x of items){const id=s(x?.id);if(!id)add(out,"MISSING_ID","ERROR",name+" has no id");else if(seen.has(id))add(out,"DUPLICATE_ID","ERROR",name+" id is duplicated",id);else seen.add(id);}
 }
 const fm=idx(findings),pm=idx(plans),vm=idx(validations),em=idx(evidence);
 for(const f of findings){
  if(!s(f?.id))continue;
  if(!s(f?.sourcePhase)||!s(f?.sourceFindingId)||!s(f?.description)||!s(f?.severity)||!s(f?.owner)||!dt(f?.identifiedAt))
   add(out,"FINDING_REGISTER_INCOMPLETE","ERROR","Finding requires source, description, severity, owner and identified timestamp",f.id);
  if(!["open","in_progress","pending_validation","closed","accepted_risk"].includes(s(f?.status).toLowerCase()))
   add(out,"FINDING_STATUS_INVALID","ERROR","Finding status is missing or unsupported",f.id);
  const linked=plans.filter(p=>s(p?.findingId)===s(f.id));
  if(!["closed","accepted_risk"].includes(s(f?.status).toLowerCase())&&!linked.length)
   add(out,"FINDING_WITHOUT_REMEDIATION","ERROR","Open finding has no linked remediation plan",f.id);
  if(s(f?.status).toLowerCase()==="accepted_risk"&&(!s(f?.riskAcceptanceReference)||!s(f?.acceptanceAuthority)))
   add(out,"RISK_ACCEPTANCE_UNPROVEN","ERROR","Accepted risk requires authority and documented acceptance reference",f.id);
 }
 for(const p of plans){
  if(!s(p?.id))continue;
  if(!fm.has(s(p?.findingId)))add(out,"PLAN_FINDING_UNLINKED","ERROR","Remediation plan references unknown finding",p.id);
  if(!s(p?.owner)||!s(p?.action)||!dt(p?.dueAt)||!s(p?.status))
   add(out,"REMEDIATION_PLAN_INCOMPLETE","ERROR","Plan requires owner, action, due date and status",p.id);
  if(dt(p?.dueAt)<now&&!["complete","cancelled"].includes(s(p?.status).toLowerCase()))
   add(out,"REMEDIATION_OVERDUE","ERROR","Remediation plan is overdue",p.id);
  if(s(p?.status).toLowerCase()==="complete"&&(!dt(p?.completedAt)||!s(p?.completionEvidenceReference)))
   add(out,"REMEDIATION_COMPLETION_UNPROVEN","ERROR","Completed plan requires completion date and evidence reference",p.id);
 }
 for(const v of validations){
  if(!s(v?.id))continue;
  if(!fm.has(s(v?.findingId)))add(out,"VALIDATION_FINDING_UNLINKED","ERROR","Validation references unknown finding",v.id);
  if(!pm.has(s(v?.remediationPlanId)))add(out,"VALIDATION_PLAN_UNLINKED","ERROR","Validation references unknown remediation plan",v.id);
  const plan=pm.get(s(v?.remediationPlanId)), finding=fm.get(s(v?.findingId));
  if(!s(v?.validator)||!dt(v?.validatedAt)||!s(v?.method)||!s(v?.result)||!s(v?.evidenceReference))
   add(out,"VALIDATION_RECORD_INCOMPLETE","ERROR","Validation requires validator, date, method, result and evidence",v.id);
  if(plan&&s(plan?.owner)===s(v?.validator))
   add(out,"VALIDATION_NOT_INDEPENDENT","ERROR","Remediation owner cannot be the sole validator of their own work",v.id);
  if(s(v?.result).toLowerCase()==="fail"&&finding&&["closed","pending_validation"].includes(s(finding.status).toLowerCase()))
   add(out,"FAILED_VALIDATION_NOT_REOPENED","ERROR","Failed validation must not leave finding closed or pending validation",v.id);
  if(!["pass","fail","conditional"].includes(s(v?.result).toLowerCase()))
   add(out,"VALIDATION_RESULT_INVALID","ERROR","Validation result must be pass, fail or conditional",v.id);
 }
 for(const c of closures){
  if(!s(c?.id))continue;
  if(!fm.has(s(c?.findingId)))add(out,"CLOSURE_FINDING_UNLINKED","ERROR","Closure approval references unknown finding",c.id);
  if(!vm.has(s(c?.validationId)))add(out,"CLOSURE_VALIDATION_UNLINKED","ERROR","Closure approval references unknown validation",c.id);
  const v=vm.get(s(c?.validationId));
  if(!s(c?.approver)||!dt(c?.approvedAt)||!s(c?.decision)||!s(c?.rationale))
   add(out,"CLOSURE_APPROVAL_INCOMPLETE","ERROR","Closure requires approver, date, decision and rationale",c.id);
  if(v&&s(v?.result).toLowerCase()!=="pass")
   add(out,"CLOSURE_WITHOUT_PASS","ERROR","Closure approval must reference a passing validation",c.id);
 }
 for(const e of evidence){
  if(!s(e?.id))continue;
  if(!s(e?.findingId)||!fm.has(s(e.findingId)))add(out,"EVIDENCE_FINDING_UNLINKED","ERROR","Evidence reference must link to a finding",e.id);
  if(!s(e?.uriOrLocator)||!s(e?.description)||!s(e?.recordedBy)||!dt(e?.recordedAt))
   add(out,"EVIDENCE_REFERENCE_INCOMPLETE","ERROR","Evidence reference requires locator, description, recorder and timestamp",e.id);
 }
 for(const f of findings){
  if(!s(f?.id))continue;
  if(s(f?.status).toLowerCase()==="closed"){
   const passed=validations.some(v=>s(v?.findingId)===s(f.id)&&s(v?.result).toLowerCase()==="pass");
   const approved=closures.some(c=>s(c?.findingId)===s(f.id)&&s(c?.decision).toLowerCase()==="approve");
   if(!passed||!approved)add(out,"CLOSED_FINDING_ASSURANCE_GAP","ERROR","Closed finding lacks passing validation or explicit closure approval",f.id);
  }
 }
 const errors=out.filter(x=>x.severity==="ERROR").length,warnings=out.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:errors?"BLOCKED":warnings?"REVIEW":"PASS",issues:out,
 summary:{findings:findings.length,remediationPlans:plans.length,validations:validations.length,closureApprovals:closures.length,evidenceReferences:evidence.length,errors,warnings}};
}
function selfTest(){
 const ok=evaluate({findings:[{id:"f",sourcePhase:"312",sourceFindingId:"E-1",description:"missing record link",severity:"high",owner:"ops",identifiedAt:"2026-12-01",status:"closed"}],
 remediationPlans:[{id:"p",findingId:"f",owner:"ops",action:"repair reference",dueAt:"2026-12-03",status:"complete",completedAt:"2026-12-02",completionEvidenceReference:"proof"}],
 validations:[{id:"v",findingId:"f",remediationPlanId:"p",validator:"reviewer",validatedAt:"2026-12-04",method:"sample",result:"pass",evidenceReference:"test-proof"}],
 closureApprovals:[{id:"c",findingId:"f",validationId:"v",approver:"control-owner",approvedAt:"2026-12-05",decision:"approve",rationale:"verified"}],evidenceReferences:[]},Date.parse("2026-12-06"));
 if(ok.status!=="PASS")throw new Error("Expected complete closure fixture to PASS");
 const bad=evaluate({findings:[{id:"f",status:"closed"}]},Date.parse("2026-12-06"));
 if(bad.status!=="BLOCKED"||!bad.issues.length)throw new Error("Expected unsupported closure to BLOCK");
 return {status:"PASS",assertions:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;},input=get("--input"),output=get("--output");
 if(!input)throw new Error("Usage: node phase313-...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(input,"utf8"))),json=JSON.stringify(report,null,2)+"\n";
 if(output)fs.writeFileSync(output,json);else process.stdout.write(json);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main(process.argv.slice(2));

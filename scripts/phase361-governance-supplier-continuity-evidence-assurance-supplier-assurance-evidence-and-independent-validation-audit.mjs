#!/usr/bin/env node
/**
 * Phase 361 — Supplier assurance evidence and independent validation audit.
 * Read-only register metadata audit; it does not authenticate or inspect evidence files.
 */
import fs from "node:fs";

const DAY = 86400000;
const text = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => {
  if (!text(v)) return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const list = (v) => Array.isArray(v) ? v : [];
const issue = (issues, severity, code, path, message) =>
  issues.push({ severity, code, path, message });

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = date(nowValue);
  if (now === null) throw new Error("nowValue must be a valid date");
  const issues = [];
  const suppliers = list(input?.suppliers);
  const reports = list(input?.assuranceReports);
  const controls = list(input?.controls);
  const findings = list(input?.findings);
  const reportIds = new Set();
  const findingIds = new Set();
  const supplierIds = new Set(suppliers.map(s => text(s?.id)).filter(Boolean));
  const controlIds = new Set(controls.map(c => text(c?.id)).filter(Boolean));

  if (!suppliers.length) issue(issues,"REVIEW","SUPPLIER_REGISTER_EMPTY","suppliers","No supplier records were supplied.");
  if (!reports.length) issue(issues,"REVIEW","ASSURANCE_REGISTER_EMPTY","assuranceReports","No supplier assurance reports were supplied.");

  for (const [i,s] of suppliers.entries()) {
    const p=`suppliers[${i}]`;
    if (!text(s?.id)) issue(issues,"BLOCKER","SUPPLIER_ID_MISSING",p,"Supplier record has no stable ID.");
    if (!text(s?.name)) issue(issues,"REVIEW","SUPPLIER_NAME_MISSING",p,"Supplier name is missing.");
    if (!text(s?.criticality)) issue(issues,"REVIEW","CRITICALITY_UNCLASSIFIED",p,"Supplier criticality is not recorded.");
    if (!text(s?.owner)) issue(issues,"REVIEW","SUPPLIER_OWNER_MISSING",p,"Internal supplier assurance owner is not recorded.");
  }

  for (const [i,r] of reports.entries()) {
    const p=`assuranceReports[${i}]`;
    const id=text(r?.id);
    if (!id) issue(issues,"BLOCKER","REPORT_ID_MISSING",p,"Assurance report has no stable ID.");
    else if (reportIds.has(id)) issue(issues,"BLOCKER","REPORT_ID_DUPLICATE",p,"Assurance report ID is duplicated.");
    else reportIds.add(id);
    if (!text(r?.supplierId) || !supplierIds.has(text(r?.supplierId)))
      issue(issues,"BLOCKER","REPORT_SUPPLIER_UNRESOLVED",p,"Report does not resolve to a registered supplier.");
    if (!text(r?.reportReference)) issue(issues,"REVIEW","REPORT_REFERENCE_MISSING",p,"Evidence reference is missing.");
    if (!text(r?.evidenceOwner)) issue(issues,"REVIEW","EVIDENCE_CUSTODIAN_MISSING",p,"Evidence custodian is not identified.");
    if (!text(r?.issuer)) issue(issues,"REVIEW","ISSUER_MISSING",p,"Assurance issuer is not recorded.");
    if (!text(r?.reportType)) issue(issues,"REVIEW","REPORT_TYPE_MISSING",p,"Report type or assurance standard is not recorded.");
    const start=date(r?.coverageStart), end=date(r?.coverageEnd);
    if (start===null || end===null) issue(issues,"REVIEW","COVERAGE_PERIOD_MISSING",p,"Coverage start and end dates must be supplied.");
    else if (start>end) issue(issues,"BLOCKER","COVERAGE_PERIOD_INVALID",p,"Coverage start occurs after coverage end.");
    else if (end>now) issue(issues,"REVIEW","COVERAGE_END_IN_FUTURE",p,"Coverage period ends after the audit evaluation date.");
    const issued=date(r?.issuedAt);
    if (issued===null) issue(issues,"REVIEW","ISSUE_DATE_MISSING",p,"Report issue date is missing.");
    else if (issued>now) issue(issues,"REVIEW","REPORT_NOT_YET_ISSUED",p,"Report issue date is in the future.");
    const validated=date(r?.validatedAt);
    if (validated===null) issue(issues,"REVIEW","VALIDATION_DATE_MISSING",p,"Independent validation date is missing.");
    else if (validated>now) issue(issues,"REVIEW","VALIDATION_DATE_FUTURE",p,"Validation date is in the future.");
    if (r?.independentValidation !== true) issue(issues,"REVIEW","INDEPENDENCE_NOT_CONFIRMED",p,"Independent validation is not explicitly confirmed.");
    if (!text(r?.reviewer) || !text(r?.reviewerQualifications))
      issue(issues,"REVIEW","REVIEWER_CREDENTIALS_INCOMPLETE",p,"Reviewer identity and qualifications must both be recorded.");
    if (r?.reviewerIsSupplier === true || r?.reviewerIsReportAuthor === true)
      issue(issues,"BLOCKER","REVIEWER_CONFLICT",p,"Reviewer is recorded as the supplier or report author; independence requires resolution.");
    if (!Array.isArray(r?.controlIds) || r.controlIds.length===0)
      issue(issues,"REVIEW","CONTROL_MAPPING_MISSING",p,"Report is not mapped to any internal controls.");
    else for (const cid of r.controlIds) if (!controlIds.has(text(cid)))
      issue(issues,"REVIEW","CONTROL_MAPPING_UNRESOLVED",p,`Control reference '${text(cid)}' is not in the supplied control register.`);
    const freshnessDays=Number.isFinite(r?.maxAgeDays) && r.maxAgeDays>=0 ? r.maxAgeDays : 365;
    if (issued!==null && now-issued>freshnessDays*DAY)
      issue(issues,"REVIEW","ASSURANCE_REPORT_STALE",p,`Report exceeds its configured freshness limit of ${freshnessDays} days.`);
    if (r?.exceptions === true && !text(r?.exceptionSummary))
      issue(issues,"REVIEW","EXCEPTIONS_UNDESCRIBED",p,"Report indicates exceptions but provides no exception summary.");
    if (r?.qualified === true && !text(r?.qualificationSummary))
      issue(issues,"REVIEW","QUALIFICATION_UNDESCRIBED",p,"Qualified opinion is recorded without its qualification summary.");
    if (r?.exceptions === true || r?.qualified === true) {
      const linked=list(r?.findingIds);
      if (!linked.length) issue(issues,"REVIEW","ASSURANCE_FINDINGS_UNLINKED",p,"Exceptions or qualifications have no linked finding IDs.");
      for (const fid of linked) if (!findings.some(f=>text(f?.id)===text(fid)))
        issue(issues,"REVIEW","FINDING_REFERENCE_UNRESOLVED",p,`Finding reference '${text(fid)}' is not in the findings register.`);
    }
  }

  for (const [i,f] of findings.entries()) {
    const p=`findings[${i}]`, id=text(f?.id);
    if (!id) issue(issues,"BLOCKER","FINDING_ID_MISSING",p,"Finding has no stable ID.");
    else if (findingIds.has(id)) issue(issues,"BLOCKER","FINDING_ID_DUPLICATE",p,"Finding ID is duplicated.");
    else findingIds.add(id);
    if (!text(f?.reportId) || !reportIds.has(text(f?.reportId)))
      issue(issues,"REVIEW","FINDING_REPORT_UNRESOLVED",p,"Finding does not resolve to a supplied assurance report.");
    if (!text(f?.owner)) issue(issues,"REVIEW","FINDING_OWNER_MISSING",p,"Finding remediation owner is missing.");
    if (!text(f?.dueAt)) issue(issues,"REVIEW","FINDING_DUE_DATE_MISSING",p,"Finding due date is missing.");
    const due=date(f?.dueAt);
    if (due!==null && due<now && !["closed","accepted"].includes(text(f?.status).toLowerCase()))
      issue(issues,"BLOCKER","FINDING_OVERDUE",p,"Open finding is past its due date.");
    if (text(f?.status).toLowerCase()==="closed" && !text(f?.closureEvidence))
      issue(issues,"REVIEW","FINDING_CLOSURE_EVIDENCE_MISSING",p,"Finding is marked closed without closure evidence reference.");
    if (text(f?.status).toLowerCase()==="accepted" && (!text(f?.riskOwner)||!date(f?.acceptanceExpiresAt)))
      issue(issues,"REVIEW","FINDING_ACCEPTANCE_INCOMPLETE",p,"Accepted finding lacks risk owner or expiry date.");
  }

  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  const status=blockers?"BLOCKED":issues.length?"REVIEW":"PASS";
  return {
    schemaVersion:1, phase:361,
    audit:"Supplier assurance evidence and independent validation",
    readOnly:true, mutated:false, evaluatedAt:new Date(now).toISOString(),
    status, issues,
    summary:{suppliers:suppliers.length,reports:reports.length,controls:controls.length,findings:findings.length,
      blockers,reviewItems:issues.length-blockers}
  };
}

function selfTest() {
  const good={suppliers:[{id:"s1",name:"Supplier One",criticality:"critical",owner:"Ops"}],
    controls:[{id:"c1"}],findings:[],
    assuranceReports:[{id:"r1",supplierId:"s1",reportReference:"vault://r1",evidenceOwner:"Audit",issuer:"Assessor",
      reportType:"SOC2",coverageStart:"2026-01-01",coverageEnd:"2026-12-01",issuedAt:"2026-12-10",
      validatedAt:"2026-12-12",independentValidation:true,reviewer:"Reviewer",reviewerQualifications:"CPA",
      reviewerIsSupplier:false,reviewerIsReportAuthor:false,controlIds:["c1"],maxAgeDays:365}]};
  if(evaluate(good).status!=="PASS") throw new Error("valid fixture should PASS");
  const bad=structuredClone(good); bad.assuranceReports[0].reviewerIsSupplier=true;
  if(evaluate(bad).status!=="BLOCKED") throw new Error("conflicted reviewer should BLOCK");
  return "2 self-tests passed";
}
function main() {
  const args=process.argv.slice(2);
  if(args.includes("--self-test")) { console.log(selfTest()); return; }
  const at=args.indexOf("--input");
  if(at<0 || !args[at+1]) throw new Error("Usage: node phase361...mjs --input register.json [--output report.json] [--self-test]");
  const result=evaluate(JSON.parse(fs.readFileSync(args[at+1],"utf8")));
  const out=args.indexOf("--output");
  const serialized=JSON.stringify(result,null,2)+"\n";
  if(out>=0 && args[out+1]) fs.writeFileSync(args[out+1],serialized);
  else process.stdout.write(serialized);
  if(result.status==="BLOCKED") process.exitCode=2;
  else if(result.status==="REVIEW") process.exitCode=1;
}
if(import.meta.url===new URL(process.argv[1],"file:").href) main();

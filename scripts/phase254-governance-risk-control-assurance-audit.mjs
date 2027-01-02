#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ISO=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const t=v=>typeof v==="string"&&ISO.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const s=v=>typeof v==="string"?v.trim():"";
const a=v=>Array.isArray(v)?v:[];
export function evaluate(input){
 const findings=[],add=(code,severity,at,message)=>findings.push({code,severity,path:at,message});
 const d=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
 if(d.schemaVersion!==1)add("SCHEMA_VERSION_UNSUPPORTED","BLOCKER","schemaVersion","Expected schemaVersion 1.");
 for(const k of ["risks","controls","tests","evidence"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const risks=a(d.risks),controls=a(d.controls),tests=a(d.tests),evidence=a(d.evidence);
 const index=(rows,key)=>{const m=new Map();rows.forEach((x,i)=>{const id=s(x?.id);if(!id)add("ID_MISSING","BLOCKER",`${key}[${i}].id`,"Stable id required.");else if(m.has(id))add("ID_DUPLICATE","BLOCKER",`${key}[${i}].id`,"Duplicate id.");else m.set(id,x);});return m;};
 const rm=index(risks,"risks"),cm=index(controls,"controls"),tm=index(tests,"tests"),em=index(evidence,"evidence");
 risks.forEach((r,i)=>{const at=`risks[${i}]`;
  if(!s(r?.statement)||!s(r?.owner)||!s(r?.status))add("RISK_PROFILE_INCOMPLETE","BLOCKER",at,"Risk statement, owner and status required.");
  if(!["open","mitigating","accepted","closed"].includes(s(r?.status)))add("RISK_STATUS_INVALID","BLOCKER",`${at}.status`,"Invalid risk status.");
  if(!Number.isFinite(Number(r?.inherentScore))||Number(r.inherentScore)<1||Number(r.inherentScore)>25)add("INHERENT_SCORE_INVALID","BLOCKER",`${at}.inherentScore`,"Inherent score must be an integer-like value from 1 to 25.");
  if(!Number.isFinite(Number(r?.residualScore))||Number(r.residualScore)<1||Number(r.residualScore)>25)add("RESIDUAL_SCORE_INVALID","BLOCKER",`${at}.residualScore`,"Residual score must be between 1 and 25.");
  if(Number.isFinite(Number(r?.residualScore))&&Number.isFinite(Number(r?.inherentScore))&&Number(r.residualScore)>Number(r.inherentScore))add("RESIDUAL_EXCEEDS_INHERENT","WARNING",at,"Residual risk exceeds inherent risk; validate scoring basis.");
  if(r?.status==="accepted"&&(!s(r?.acceptanceAuthority)||!s(r?.acceptanceRationale)||!Number.isFinite(t(r?.acceptedAt))))add("RISK_ACCEPTANCE_TRACE_MISSING","BLOCKER",at,"Accepted risk requires authority, rationale and UTC acceptedAt.");
  if(r?.status==="closed"&&!s(r?.closureEvidence))add("RISK_CLOSURE_EVIDENCE_MISSING","BLOCKER",at,"Closed risk requires closure evidence.");
 });
 controls.forEach((c,i)=>{const at=`controls[${i}]`,rid=s(c?.riskId);
  if(!rm.has(rid))add("CONTROL_RISK_ORPHAN","BLOCKER",`${at}.riskId`,"Control references unknown risk.");
  if(!s(c?.description)||!s(c?.owner)||!s(c?.frequency))add("CONTROL_PROFILE_INCOMPLETE","BLOCKER",at,"Control description, owner and frequency required.");
  if(!["designed","implemented","operating","failed","retired"].includes(s(c?.status)))add("CONTROL_STATUS_INVALID","BLOCKER",`${at}.status`,"Invalid control status.");
  if(c?.status==="operating"&&!s(c?.operatingEvidence))add("OPERATING_CONTROL_EVIDENCE_MISSING","BLOCKER",at,"Operating control requires evidence.");
 });
 tests.forEach((x,i)=>{const at=`tests[${i}]`,cid=s(x?.controlId);
  if(!cm.has(cid))add("TEST_CONTROL_ORPHAN","BLOCKER",`${at}.controlId`,"Test references unknown control.");
  if(!Number.isFinite(t(x?.testedAt)))add("TEST_TIMESTAMP_INVALID","BLOCKER",`${at}.testedAt`,"testedAt must be UTC ISO-8601.");
  if(!s(x?.tester)||!s(x?.method)||!s(x?.result))add("TEST_TRACE_INCOMPLETE","BLOCKER",at,"Test requires tester, method and result.");
  if(!["pass","fail","inconclusive"].includes(s(x?.result)))add("TEST_RESULT_INVALID","BLOCKER",`${at}.result`,"Test result must be pass, fail or inconclusive.");
  if(x?.result!=="pass"&&!s(x?.findingReference))add("TEST_FINDING_REFERENCE_MISSING","WARNING",at,"Non-passing test should link its finding.");
 });
 evidence.forEach((e,i)=>{const at=`evidence[${i}]`,kind=s(e?.subjectType),id=s(e?.subjectId);
  const valid=(kind==="risk"&&rm.has(id))||(kind==="control"&&cm.has(id))||(kind==="test"&&tm.has(id));
  if(!valid)add("EVIDENCE_SUBJECT_ORPHAN","BLOCKER",at,"Evidence subjectType/subjectId must resolve to risk, control or test.");
  if(!s(e?.reference)||!s(e?.digest)||!/^[a-f0-9]{64}$/i.test(s(e?.digest)))add("EVIDENCE_REFERENCE_OR_DIGEST_INVALID","BLOCKER",at,"Evidence requires reference and SHA-256 digest.");
  if(!Number.isFinite(t(e?.capturedAt)))add("EVIDENCE_TIMESTAMP_INVALID","BLOCKER",`${at}.capturedAt`,"capturedAt must be UTC ISO-8601.");
  if(!s(e?.custodian))add("EVIDENCE_CUSTODIAN_MISSING","WARNING",at,"Record evidence custodian.");
 });
 for(const [id,r] of rm){
  const related=controls.filter(c=>s(c.riskId)===id);
  if(r.status==="closed"&&related.some(c=>["failed","retired"].includes(s(c.status))))add("CLOSED_RISK_HAS_FAILED_OR_RETIRED_CONTROL","WARNING",`risks[${id}]`,"Closed risk still links failed/retired control; confirm compensating treatment.");
  if(r.status==="closed"&&related.some(c=>c.status==="operating"&&!s(c.operatingEvidence)))add("CLOSED_RISK_CONTROL_EVIDENCE_GAP","BLOCKER",`risks[${id}]`,"Closed risk has an operating control without evidence.");
 }
 for(const [id,c] of cm){
  const linked=tests.filter(x=>s(x.controlId)===id);
  if(c.status==="operating"&&linked.length===0)add("OPERATING_CONTROL_UNTESTED","BLOCKER",`controls[${id}]`,"Operating control has no test record.");
  if(linked.some(x=>x.result==="fail")&&c.status==="operating")add("FAILED_CONTROL_MARKED_OPERATING","BLOCKER",`controls[${id}]`,"Failed control cannot remain marked operating without a documented retest lifecycle.");
 }
 const blockers=findings.filter(x=>x.severity==="BLOCKER").length,warnings=findings.filter(x=>x.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_RISK_CONTROL_EFFECTIVENESS_AND_EVIDENCE_ASSURANCE_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{riskCount:risks.length,controlCount:controls.length,testCount:tests.length,evidenceCount:evidence.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function safe(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const f={schemaVersion:1,risks:[{id:"r1",statement:"Service outage",owner:"ops",status:"open",inherentScore:20,residualScore:8}],controls:[{id:"c1",riskId:"r1",description:"Health check",owner:"ops",frequency:"continuous",status:"operating",operatingEvidence:"EV-C"}],tests:[{id:"t1",controlId:"c1",testedAt:"2027-01-01T01:00:00Z",tester:"qa",method:"replay",result:"pass"}],evidence:[{id:"e1",subjectType:"control",subjectId:"c1",reference:"EV-C",digest:"a".repeat(64),capturedAt:"2027-01-01T01:00:00Z",custodian:"qa"}]};
 if(evaluate(f).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(f);bad.tests[0].controlId="missing";if(evaluate(bad).status!=="BLOCKED")throw new Error("Orphan control reference should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase254-governance-risk-control-assurance-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(safe(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(safe(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}

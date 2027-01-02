#!/usr/bin/env node
import fs from "node:fs";
const list=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==="string"?v.trim():"";
const time=v=>v?Date.parse(v):NaN;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue),controls=list(input?.controls),tests=list(input?.tests),issues=[];
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 const controlIds=new Set();
 controls.forEach((c,i)=>{
  const id=text(c?.id),path="controls["+i+"]";
  if(!id)add("BLOCKER","CONTROL_ID_MISSING",path+".id","Control identifier is required.");
  else if(controlIds.has(id))add("BLOCKER","CONTROL_ID_DUPLICATE",path+".id","Control identifier is duplicated.");
  controlIds.add(id);
  if(!text(c?.owner))add("REVIEW","CONTROL_OWNER_MISSING",path+".owner","Control owner is not recorded.");
  if(!text(c?.monitoringMethod))add("REVIEW","MONITORING_METHOD_MISSING",path+".monitoringMethod","Monitoring method is not defined.");
  if(!text(c?.testingFrequency))add("REVIEW","TESTING_CADENCE_MISSING",path+".testingFrequency","Testing cadence is not defined.");
  if(!text(c?.successCriteria))add("REVIEW","SUCCESS_CRITERIA_MISSING",path+".successCriteria","Expected outcome or pass criteria are not recorded.");
  const due=time(c?.nextTestDue);
  if(c?.nextTestDue&&!Number.isFinite(due))add("REVIEW","NEXT_TEST_DATE_INVALID",path+".nextTestDue","Next test due date is not parseable.");
  else if(Number.isFinite(due)&&Number.isFinite(now)&&due<now)add("BLOCKER","TEST_OVERDUE",path+".nextTestDue","Control test is past its due date.");
 });
 const testIds=new Set(),latestByControl=new Map();
 tests.forEach((t,i)=>{
  const id=text(t?.id),cid=text(t?.controlId),path="tests["+i+"]";
  if(!id)add("BLOCKER","TEST_ID_MISSING",path+".id","Test record requires an identifier.");
  else if(testIds.has(id))add("BLOCKER","TEST_ID_DUPLICATE",path+".id","Test identifier is duplicated.");
  testIds.add(id);
  if(!controlIds.has(cid))add("BLOCKER","TEST_UNKNOWN_CONTROL",path+".controlId","Test references an unknown control.");
  const tested=time(t?.testedAt);
  if(!t?.testedAt||!Number.isFinite(tested))add("REVIEW","TEST_DATE_INVALID",path+".testedAt","A valid test date is required.");
  if(!text(t?.result)||!["pass","fail","inconclusive","not-tested"].includes(text(t?.result).toLowerCase()))add("REVIEW","TEST_RESULT_INVALID",path+".result","Result must be pass, fail, inconclusive, or not-tested.");
  if(!text(t?.tester))add("REVIEW","TESTER_MISSING",path+".tester","Tester identity is not recorded.");
  if(!text(t?.evidenceRef))add("REVIEW","TEST_EVIDENCE_MISSING",path+".evidenceRef","Test evidence reference is missing.");
  if(text(t?.result).toLowerCase()==="fail"){
   if(!text(t?.findingRef))add("BLOCKER","FAILED_TEST_WITHOUT_FINDING",path+".findingRef","Failed test must link to a finding.");
   if(!text(t?.remediationOwner))add("REVIEW","FAILED_TEST_OWNER_MISSING",path+".remediationOwner","Failed test requires remediation ownership.");
   if(!text(t?.retestDue))add("REVIEW","RETEST_DUE_MISSING",path+".retestDue","Failed test requires a retest due date.");
   else if(!Number.isFinite(time(t.retestDue)))add("REVIEW","RETEST_DATE_INVALID",path+".retestDue","Retest due date is not parseable.");
  }
  if(cid&&Number.isFinite(tested)){
   const old=latestByControl.get(cid);
   if(!old||tested>old.tested)latestByControl.set(cid,{tested,result:text(t?.result).toLowerCase(),index:i});
  }
 });
 controls.forEach((c,i)=>{
  const latest=latestByControl.get(text(c?.id));
  if(!latest)add("REVIEW","NO_TEST_RESULT", "controls["+i+"]","No test result is linked to this control.");
  else if(latest.result==="fail"||latest.result==="inconclusive"||latest.result==="not-tested")add("BLOCKER","LATEST_TEST_NOT_PASSING","tests["+latest.index+"]","Latest recorded test is not a pass; successful retest evidence is required.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:347,audit:"control-performance-monitoring-testing-cadence-results-retesting",readOnly:true,mutated:false,evaluatedAt:nowValue,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{controls:controls.length,testRecords:tests.length,controlsWithTestResult:latestByControl.size,failedTests:tests.filter(t=>text(t?.result).toLowerCase()==="fail").length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const good={controls:[{id:"C1",owner:"Ops",monitoringMethod:"Monthly sample",testingFrequency:"Quarterly",successCriteria:"Recovery within target",nextTestDue:"2027-02-01"}],tests:[{id:"T1",controlId:"C1",testedAt:"2026-12-01",result:"pass",tester:"QA",evidenceRef:"EV-1"}]};
 if(evaluate(good).status!=="PASS")throw Error("passing fixture");
 if(evaluate({...good,tests:[{...good.tests[0],result:"fail"}]}).status!=="BLOCKED")throw Error("failed test fixture");
}
function main(){
 const args=process.argv.slice(2);
 if(args.includes("--self-test")){selfTest();console.log("Phase 347 self-test: PASS");return;}
 const i=args.indexOf("--input");
 if(i<0||!args[i+1])throw Error("Usage: --input register.json [--output report.json] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8")));
 const output=JSON.stringify(report,null,2)+"\n",o=args.indexOf("--output");
 if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],output);else process.stdout.write(output);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

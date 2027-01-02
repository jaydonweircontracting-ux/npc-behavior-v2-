#!/usr/bin/env node
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{if(!s(v))return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const xs=v=>Array.isArray(v)?v:[];
const add=(a,severity,code,path,message)=>a.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(now===null)throw new Error("Invalid evaluation date");
 const issues=[],actions=xs(input?.remediationActions),tests=xs(input?.effectivenessTests),events=xs(input?.recurrenceEvents);
 const actionIds=new Set(actions.map(x=>s(x?.id)).filter(Boolean)),testIds=new Set();
 if(!actions.length)add(issues,"REVIEW","ACTIONS_EMPTY","remediationActions","No remediation actions supplied.");
 for(const [i,t] of tests.entries()){
  const p="effectivenessTests["+i+"]",id=s(t?.id);
  if(!id)add(issues,"BLOCKER","TEST_ID_MISSING",p,"Effectiveness test ID missing.");
  else if(testIds.has(id))add(issues,"BLOCKER","TEST_ID_DUPLICATE",p,"Effectiveness test ID duplicated.");else testIds.add(id);
  if(!actionIds.has(s(t?.actionId)))add(issues,"BLOCKER","TEST_ACTION_UNRESOLVED",p,"Test does not reference a supplied remediation action.");
  if(!s(t?.tester))add(issues,"REVIEW","TESTER_MISSING",p,"Tester identity missing.");
  if(t?.independent!==true)add(issues,"REVIEW","INDEPENDENCE_UNCONFIRMED",p,"Independent retesting is not explicitly confirmed.");
  if(t?.testerIsActionOwner===true)add(issues,"BLOCKER","TESTER_CONFLICT",p,"Tester is also the action owner.");
  if(!dt(t?.testedAt))add(issues,"REVIEW","TEST_DATE_MISSING",p,"Test date missing.");
  if(!s(t?.method))add(issues,"REVIEW","TEST_METHOD_MISSING",p,"Test method or acceptance criteria missing.");
  if(!s(t?.evidenceReference))add(issues,"REVIEW","TEST_EVIDENCE_MISSING",p,"Test evidence reference missing.");
  if(!["pass","fail","partial"].includes(s(t?.result).toLowerCase()))add(issues,"REVIEW","TEST_RESULT_INVALID",p,"Result must be pass, fail, or partial.");
  if(s(t?.result).toLowerCase()==="pass"&&!s(t?.approver))add(issues,"REVIEW","PASS_APPROVER_MISSING",p,"Passing result lacks an approval/acceptance owner.");
  if(s(t?.result).toLowerCase()!=="pass"&&!s(t?.retestPlan))add(issues,"REVIEW","RETEST_PLAN_MISSING",p,"Failed or partial result lacks a retest plan.");
  if(t?.sampleSize!==undefined&&(!Number.isInteger(t.sampleSize)||t.sampleSize<1))add(issues,"REVIEW","SAMPLE_SIZE_INVALID",p,"Sample size must be a positive integer.");
 }
 for(const [i,a] of actions.entries()){
  const p="remediationActions["+i+"]",id=s(a?.id),status=s(a?.status).toLowerCase();
  if(!id)add(issues,"BLOCKER","ACTION_ID_MISSING",p,"Action ID missing.");
  if(status==="closed"){
   const linked=tests.filter(t=>s(t?.actionId)===id&&s(t?.result).toLowerCase()==="pass");
   if(!linked.length)add(issues,"BLOCKER","CLOSED_WITHOUT_PASSING_RETEST",p,"Action is closed without a passing effectiveness test.");
   if(!s(a?.closureApprovedBy))add(issues,"REVIEW","CLOSURE_APPROVER_MISSING",p,"Closed action lacks closure approver.");
  }
  if(a?.repeatFinding===true&&!s(a?.rootCauseAnalysisReference))add(issues,"REVIEW","ROOT_CAUSE_EVIDENCE_MISSING",p,"Repeat finding lacks root-cause analysis reference.");
 }
 for(const [i,e] of events.entries()){
  const p="recurrenceEvents["+i+"]";
  if(!s(e?.eventId))add(issues,"BLOCKER","RECURRENCE_ID_MISSING",p,"Recurrence event ID missing.");
  if(!actionIds.has(s(e?.relatedActionId)))add(issues,"REVIEW","RECURRENCE_ACTION_UNRESOLVED",p,"Recurrence does not link to a known action.");
  if(!dt(e?.occurredAt))add(issues,"REVIEW","RECURRENCE_DATE_MISSING",p,"Recurrence date missing.");
  if(!s(e?.analysisReference))add(issues,"REVIEW","RECURRENCE_ANALYSIS_MISSING",p,"Recurrence analysis reference missing.");
  if(!s(e?.owner))add(issues,"REVIEW","RECURRENCE_OWNER_MISSING",p,"Recurrence review owner missing.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:364,audit:"Supplier remediation effectiveness and independent retesting",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{remediationActions:actions.length,effectivenessTests:tests.length,recurrenceEvents:events.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const fixture={remediationActions:[{id:"a1",status:"closed",closureApprovedBy:"Risk lead"}],effectivenessTests:[{id:"t1",actionId:"a1",tester:"QA",independent:true,testerIsActionOwner:false,testedAt:"2026-12-20",method:"sample check",evidenceReference:"vault://test",result:"pass",approver:"Control owner"}],recurrenceEvents:[]};
 if(evaluate(fixture).status!=="PASS")throw new Error("valid fixture should PASS");
 const bad=structuredClone(fixture);bad.effectivenessTests[0].testerIsActionOwner=true;
 if(evaluate(bad).status!=="BLOCKED")throw new Error("conflicted tester should BLOCK");
 return "2 self-tests passed";
}
function main(){
 const a=process.argv.slice(2);if(a.includes("--self-test")){console.log(selfTest());return;}
 const i=a.indexOf("--input");if(i<0||!a[i+1])throw new Error("Usage: node phase364-audit.mjs --input register.json [--output report.json] [--self-test]");
 const result=evaluate(JSON.parse(fs.readFileSync(a[i+1],"utf8"))),o=a.indexOf("--output"),out=JSON.stringify(result,null,2)+"\n";
 if(o>=0&&a[o+1])fs.writeFileSync(a[o+1],out);else process.stdout.write(out);
 process.exitCode=result.status==="BLOCKED"?2:result.status==="REVIEW"?1:0;
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();

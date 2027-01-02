#!/usr/bin/env node
/** Phase 342: remediation outcomes, trend analysis, lessons learned and continuous improvement audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const str=v=>typeof v==="string"&&v.trim().length>0;
const stamp=v=>str(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const issues=[],outcomes=arr(input?.outcomes),lessons=arr(input?.lessons),improvements=arr(input?.improvements),seen=new Set();
 const add=(severity,code,id,message)=>issues.push({severity,code,recordId:id??null,message});
 if(!Array.isArray(input?.outcomes))add("BLOCKER","OUTCOMES_REGISTER_MISSING",null,"outcomes must be an array.");
 for(const [i,o] of outcomes.entries()){
  if(!o||typeof o!=="object"||Array.isArray(o)){add("BLOCKER","INVALID_OUTCOME",null,"Invalid outcome at index "+i);continue;}
  const id=str(o.outcomeId)?o.outcomeId:null;
  if(!id)add("BLOCKER","OUTCOME_ID_MISSING",null,"outcomeId is required.");
  else if(seen.has(id))add("BLOCKER","DUPLICATE_OUTCOME_ID",id,"outcomeId must be unique.");else seen.add(id);
  if(!str(o.findingId)||!str(o.actionId))add("REVIEW","OUTCOME_TRACEABILITY_MISSING",id,"Finding and remediation action references are required.");
  if(!["successful","partially_successful","unsuccessful","not_assessed"].includes(o.result))add("REVIEW","OUTCOME_RESULT_INVALID",id,"Outcome result is missing or invalid.");
  if(!stamp(o.assessedAt))add("REVIEW","OUTCOME_DATE_INVALID",id,"A valid assessedAt date is required.");
  else if(stamp(o.assessedAt)>now)add("REVIEW","OUTCOME_DATE_FUTURE",id,"Outcome assessment date is in the future.");
  if(!str(o.assessmentEvidenceId))add("REVIEW","OUTCOME_EVIDENCE_MISSING",id,"Assessment evidence reference is missing.");
  if(o.result==="successful"&&o.independentRetestPassed!==true)add("BLOCKER","SUCCESS_WITHOUT_PASSING_RETEST",id,"Successful outcome is unsupported by a passing independent retest.");
  if(o.result==="unsuccessful"&&o.followUpRequired!==true)add("REVIEW","FAILED_OUTCOME_WITHOUT_FOLLOWUP",id,"Unsuccessful remediation needs a recorded follow-up decision.");
  if(o.repeatFinding===true&&!str(o.rootCauseReference))add("REVIEW","REPEAT_FINDING_ROOT_CAUSE_MISSING",id,"Repeat finding has no root-cause reference.");
 }
 const lessonIds=new Set();
 for(const [i,l] of lessons.entries()){
  if(!l||typeof l!=="object"||Array.isArray(l)){add("BLOCKER","INVALID_LESSON",null,"Invalid lesson at index "+i);continue;}
  const id=str(l.lessonId)?l.lessonId:null;
  if(!id)add("BLOCKER","LESSON_ID_MISSING",null,"lessonId is required.");
  else if(lessonIds.has(id))add("BLOCKER","DUPLICATE_LESSON_ID",id,"lessonId must be unique.");else lessonIds.add(id);
  if(!str(l.sourceOutcomeId))add("REVIEW","LESSON_SOURCE_MISSING",id,"Lesson needs a source outcome reference.");
  if(!str(l.learning)||!str(l.recommendation))add("REVIEW","LESSON_CONTENT_INCOMPLETE",id,"Learning and actionable recommendation are required.");
  if(!str(l.owner))add("REVIEW","LESSON_OWNER_MISSING",id,"Lesson owner is missing.");
  if(l.status==="accepted"&&!stamp(l.acceptedAt))add("REVIEW","LESSON_ACCEPTANCE_DATE_MISSING",id,"Accepted lesson needs an acceptance date.");
 }
 const improvementIds=new Set();
 for(const [i,a] of improvements.entries()){
  if(!a||typeof a!=="object"||Array.isArray(a)){add("BLOCKER","INVALID_IMPROVEMENT",null,"Invalid improvement at index "+i);continue;}
  const id=str(a.improvementId)?a.improvementId:null;
  if(!id)add("BLOCKER","IMPROVEMENT_ID_MISSING",null,"improvementId is required.");
  else if(improvementIds.has(id))add("BLOCKER","DUPLICATE_IMPROVEMENT_ID",id,"improvementId must be unique.");else improvementIds.add(id);
  if(!str(a.lessonId)||!lessonIds.has(a.lessonId))add("REVIEW","IMPROVEMENT_LESSON_LINK_INVALID",id,"Improvement must reference a lesson in this register.");
  if(!str(a.owner)||!stamp(a.targetDate))add("REVIEW","IMPROVEMENT_ACCOUNTABILITY_INCOMPLETE",id,"Improvement owner and valid target date are required.");
  else if(stamp(a.targetDate)<now&&a.status!=="complete")add("REVIEW","IMPROVEMENT_OVERDUE",id,"Improvement target date has passed.");
  if(a.status==="complete"&&!str(a.completionEvidenceId))add("BLOCKER","IMPROVEMENT_COMPLETION_UNSUPPORTED",id,"Completed improvement lacks evidence.");
  if(a.effectivenessVerified===true&&!str(a.effectivenessEvidenceId))add("BLOCKER","IMPROVEMENT_EFFECTIVENESS_UNSUPPORTED",id,"Effectiveness verification lacks evidence.");
  if(a.effectivenessVerified===true&&!str(a.verifier))add("REVIEW","IMPROVEMENT_VERIFIER_MISSING",id,"Effectiveness verifier is not identified.");
 }
 const period=Number.isInteger(input?.policy?.trendWindowDays)&&input.policy.trendWindowDays>0?input.policy.trendWindowDays:90;
 const cutoff=now-period*86400000,eligible=outcomes.filter(o=>stamp(o?.assessedAt)!==null&&stamp(o.assessedAt)>=cutoff&&stamp(o.assessedAt)<=now);
 const counts={successful:0,partially_successful:0,unsuccessful:0,not_assessed:0};
 for(const o of eligible)if(Object.hasOwn(counts,o.result))counts[o.result]++;
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:342,audit:"remediation-outcome-trends-lessons-continuous-improvement",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{outcomes:outcomes.length,lessons:lessons.length,improvements:improvements.length,trendWindowDays:period,windowOutcomeCounts:counts,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){
 const good={outcomes:[{outcomeId:"o1",findingId:"f1",actionId:"a1",result:"successful",assessedAt:"2026-12-20T00:00:00Z",assessmentEvidenceId:"ev1",independentRetestPassed:true}],lessons:[{lessonId:"l1",sourceOutcomeId:"o1",learning:"Root cause was unclear",recommendation:"Add control owner review",owner:"lead",status:"accepted",acceptedAt:"2026-12-22"}],improvements:[{improvementId:"i1",lessonId:"l1",owner:"lead",targetDate:"2027-02-01",status:"complete",completionEvidenceId:"done1",effectivenessVerified:true,effectivenessEvidenceId:"eff1",verifier:"assurance"}]};
 if(evaluate(good).status!=="PASS")throw Error("complete improvement chain should PASS");
 const bad={outcomes:[{outcomeId:"o2",result:"successful",independentRetestPassed:false}]};
 if(evaluate(bad).status!=="BLOCKED")throw Error("unsupported success must BLOCK");
 return{completeImprovementChain:"PASS",unsupportedSuccess:"BLOCKED"};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase342-...mjs --input register.json [--output report.json]\n");process.exitCode=2;return;}
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
 if(report.status==="BLOCKED")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));

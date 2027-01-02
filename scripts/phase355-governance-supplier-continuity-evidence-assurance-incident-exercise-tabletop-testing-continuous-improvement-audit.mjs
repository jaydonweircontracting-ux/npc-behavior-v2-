#!/usr/bin/env node
/**
 * Phase 355 — Incident exercises, tabletop testing and continuous improvement.
 * Read-only metadata audit; it does not run exercises or verify source evidence.
 */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const date=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new Error("nowValue must be a valid date");
 const issues=[],plans=arr(input?.exercisePlans),exercises=arr(input?.exercises),findings=arr(input?.exerciseFindings),actions=arr(input?.improvementActions);
 const sets={plan:new Set(),exercise:new Set(),finding:new Set(),action:new Set()};
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 const unique=(o,set,path,type)=>{const id=s(o?.id);if(!id)add("BLOCKER",type+"_ID_MISSING",path,"Record requires a stable identifier.");else if(set.has(id))add("BLOCKER",type+"_ID_DUPLICATE",path,"Duplicate identifier: "+id+".");else set.add(id);return id;};
 const planIds=new Set(),exerciseIds=new Set();
 plans.forEach((p,i)=>{const path=`exercisePlans[${i}]`,id=unique(p,sets.plan,path,"PLAN");if(id)planIds.add(id);
  if(!s(p?.scenario)||!s(p?.objective))add("REVIEW","PLAN_SCENARIO_OR_OBJECTIVE_MISSING",path,"Document the scenario and measurable exercise objective.");
  if(!s(p?.owner))add("REVIEW","PLAN_OWNER_MISSING",path,"Assign an accountable exercise owner.");
  if(!s(p?.scope))add("REVIEW","PLAN_SCOPE_MISSING",path,"Define systems, suppliers and continuity scope.");
  if(!s(p?.plannedAt)||date(p.plannedAt)===null)add("REVIEW","PLAN_DATE_INVALID",path,"Record a valid planned exercise date.");
  if(!s(p?.exerciseType))add("REVIEW","PLAN_TYPE_MISSING",path,"Identify tabletop, simulation, technical or recovery exercise type.");
  if(!s(p?.successCriteria))add("REVIEW","SUCCESS_CRITERIA_MISSING",path,"Define measurable success criteria before execution.");
  if(!s(p?.participantRoles))add("REVIEW","PARTICIPANT_ROLES_MISSING",path,"List required participant roles and decision authorities.");
  if(p?.riskAssessmentRef===undefined||!s(p.riskAssessmentRef))add("REVIEW","EXERCISE_RISK_ASSESSMENT_MISSING",path,"Link exercise safety, operational and supplier-impact assessment.");
 });
 exercises.forEach((e,i)=>{const path=`exercises[${i}]`,id=unique(e,sets.exercise,path,"EXERCISE");if(id)exerciseIds.add(id);
  if(!s(e?.planId)||!planIds.has(s(e.planId)))add("BLOCKER","EXERCISE_PLAN_UNRESOLVED",path,"Exercise does not link to a registered plan.");
  if(!s(e?.conductedAt)||date(e.conductedAt)===null)add("BLOCKER","EXERCISE_DATE_INVALID",path,"Record a valid execution timestamp.");
  if(!s(e?.facilitator))add("REVIEW","FACILITATOR_MISSING",path,"Record the exercise facilitator.");
  if(!s(e?.attendeesRef))add("REVIEW","ATTENDANCE_EVIDENCE_MISSING",path,"Link attendance and participant-role evidence.");
  if(!s(e?.scenarioVersion))add("REVIEW","SCENARIO_VERSION_MISSING",path,"Record the scenario version used.");
  if(!s(e?.outcome))add("REVIEW","EXERCISE_OUTCOME_MISSING",path,"Record the exercise outcome.");
  if(!s(e?.debriefRef))add("REVIEW","DEBRIEF_MISSING",path,"Link facilitator and participant debrief evidence.");
  if(e?.responseTimeMinutes!==undefined&&(!Number.isFinite(Number(e.responseTimeMinutes))||Number(e.responseTimeMinutes)<0))add("REVIEW","RESPONSE_TIME_INVALID",path,"Response-time measurement must be non-negative.");
  if(e?.recoveryTimeMinutes!==undefined&&(!Number.isFinite(Number(e.recoveryTimeMinutes))||Number(e.recoveryTimeMinutes)<0))add("REVIEW","RECOVERY_TIME_INVALID",path,"Recovery-time measurement must be non-negative.");
  if(e?.result==="fail"&&!s(e?.followUpReviewAt))add("REVIEW","FAILED_EXERCISE_RETEST_UNSCHEDULED",path,"Failed exercise has no scheduled follow-up review or retest.");
 });
 findings.forEach((f,i)=>{const path=`exerciseFindings[${i}]`;unique(f,sets.finding,path,"FINDING");
  if(!s(f?.exerciseId)||!exerciseIds.has(s(f.exerciseId)))add("BLOCKER","FINDING_EXERCISE_UNRESOLVED",path,"Finding does not link to a recorded exercise.");
  if(!s(f?.description)||!s(f?.severity))add("REVIEW","FINDING_DESCRIPTION_OR_SEVERITY_MISSING",path,"Record the finding and its severity.");
  if(!s(f?.evidenceRef))add("REVIEW","FINDING_EVIDENCE_MISSING",path,"Link notes, observations, logs or other finding evidence.");
  if(!s(f?.owner))add("REVIEW","FINDING_OWNER_MISSING",path,"Assign an owner to address the finding.");
  if(f?.critical===true&&!s(f?.escalationRef))add("BLOCKER","CRITICAL_FINDING_NOT_ESCALATED",path,"Critical exercise finding lacks escalation evidence.");
 });
 actions.forEach((a,i)=>{const path=`improvementActions[${i}]`;unique(a,sets.action,path,"ACTION");
  if(!s(a?.findingId)||!sets.finding.has(s(a.findingId)))add("BLOCKER","ACTION_FINDING_UNRESOLVED",path,"Improvement action does not link to a known finding.");
  if(!s(a?.owner)||!s(a?.remediation))add("REVIEW","ACTION_OWNER_OR_REMEDIATION_MISSING",path,"Record accountable owner and specific remediation.");
  if(!s(a?.dueAt)||date(a.dueAt)===null)add("REVIEW","ACTION_DUE_DATE_MISSING",path,"Record a valid due date.");
  else if(!["closed","verified"].includes(s(a?.status).toLowerCase())&&date(a.dueAt)<now)add("BLOCKER","IMPROVEMENT_ACTION_OVERDUE",path,"Open improvement action is overdue.");
  if(!s(a?.status))add("REVIEW","ACTION_STATUS_MISSING",path,"Record action status.");
  if(["closed","verified"].includes(s(a?.status).toLowerCase())&&!s(a?.effectivenessTestRef))add("BLOCKER","ACTION_EFFECTIVENESS_UNVERIFIED",path,"Closed action lacks a retest or effectiveness evidence reference.");
  if(a?.retestRequired===true&&!s(a?.retestExerciseId))add("BLOCKER","RETEST_NOT_LINKED",path,"Action requires a retest but has no linked exercise.");
  if(a?.retestExerciseId&&!exerciseIds.has(s(a.retestExerciseId)))add("BLOCKER","RETEST_EXERCISE_UNRESOLVED",path,"Retest references an unknown exercise.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviews=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,phase:355,audit:"supplier-continuity-incident-exercise-tabletop-testing-continuous-improvement",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviews?"REVIEW":"PASS",summary:{exercisePlans:plans.length,exercises:exercises.length,findings:findings.length,improvementActions:actions.length,blockers,reviewItems:reviews},issues};
}
function selfTest(){
 const empty=evaluate({});if(empty.status!=="PASS"||empty.mutated!==false)throw new Error("empty-register test failed");
 const bad=evaluate({exercisePlans:[{id:"p",scenario:"outage",objective:"test",owner:"ops",plannedAt:"2027-01-01",exerciseType:"tabletop",successCriteria:"restore",participantRoles:"ops"}],exercises:[{id:"e",planId:"p",conductedAt:"2027-01-01",result:"fail"}]});
 if(bad.status!=="REVIEW"||!bad.issues.some(x=>x.code==="FAILED_EXERCISE_RETEST_UNSCHEDULED"))throw new Error("failed-exercise follow-up test failed");
 return {passed:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1])throw new Error("Usage: node phase355...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
function evaluate(input){
 const issues=[];const add=(code,severity,message,id=null)=>issues.push({code,severity,message,recordId:id});
 if(!input||typeof input!=="object"||!Array.isArray(input.exercises)){add("INVALID_REGISTER","BLOCKER","Input must contain an exercises array.");return {schemaVersion:1,readOnly:true,mutated:false,status:"BLOCKED",issues,summary:{records:0,blockers:1,findings:1}};}
 const ids=new Set();
 for(const [i,e] of input.exercises.entries()){
  const id=typeof e?.id==="string"?e.id:String(i);
  if(!e||typeof e!=="object"){add("INVALID_RECORD","BLOCKER","Exercise entry must be an object.",id);continue;}
  for(const k of ["id","name","scope","owner","plannedAt","status","objectives","evidence"])if(e[k]===undefined||e[k]===null||e[k]==="")add("MISSING_FIELD","BLOCKER","Missing required field: "+k+".",id);
  if(ids.has(e.id))add("DUPLICATE_ID","BLOCKER","Exercise IDs must be unique.",id);ids.add(e.id);
  if(!Array.isArray(e.objectives)||e.objectives.length===0)add("OBJECTIVES_MISSING","BLOCKER","At least one measurable exercise objective is required.",id);
  if(!Array.isArray(e.evidence)||e.evidence.length===0)add("EVIDENCE_MISSING","HIGH","Exercise has no linked evidence.",id);
  if(e.status==="completed"&&!e.completedAt)add("COMPLETION_DATE_MISSING","BLOCKER","Completed exercise lacks completedAt.",id);
  if(e.status==="completed"&&!e.outcome)add("OUTCOME_MISSING","HIGH","Completed exercise lacks an outcome summary.",id);
  if(["failed","partial"].includes(e.outcome)&&(!Array.isArray(e.correctiveActions)||e.correctiveActions.length===0))add("ACTIONS_MISSING","HIGH","Failed or partial outcome has no corrective actions.",id);
  if(e.retestRequired===true&&!e.retestDueAt)add("RETEST_DATE_MISSING","HIGH","Required retest has no due date.",id);
  if(e.overdue===true&&e.status!=="completed")add("OVERDUE_EXERCISE","HIGH","Exercise is overdue and incomplete.",id);
  if(e.scope==="critical-service"&&!e.recoveryObjectivesValidated)add("CRITICAL_OBJECTIVES_UNVALIDATED","HIGH","Critical-service exercise has not validated recovery objectives.",id);
  if(e.participants&&!Array.isArray(e.participants))add("INVALID_PARTICIPANTS","BLOCKER","participants must be an array.",id);
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,readOnly:true,mutated:false,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{records:input.exercises.length,blockers,findings:issues.length}};
}
function safePath(p){const x=path.resolve(ROOT,p);if(x!==ROOT&&!x.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return x;}
if(process.argv.includes("--self-test")){
 const good={exercises:[{id:"x1",name:"Regional failover",scope:"critical-service",owner:"SRE",plannedAt:"2026-01-01",status:"completed",objectives:["restore within RTO"],evidence:["runbook-log"],completedAt:"2026-01-02",outcome:"passed",recoveryObjectivesValidated:true}]};
 const bad={exercises:[{id:"x1",name:"Failover",scope:"critical-service",owner:"SRE",plannedAt:"2026-01-01",status:"completed",objectives:[],evidence:[]}]};
 if(evaluate(good).status!=="PASS"||evaluate(bad).status!=="BLOCKED")process.exit(1);
 process.stdout.write("phase285 self-test PASS\n");process.exit(0);
}
const ix=process.argv.indexOf("--input");
if(ix<0||!process.argv[ix+1]){process.stderr.write("Usage: node scripts/phase285-governance-resilience-testing-exercise-effectiveness-audit.mjs --input <register.json> [--output <report.json>] [--self-test]\n");process.exit(2);}
try{const report=evaluate(JSON.parse(fs.readFileSync(safePath(process.argv[ix+1]),"utf8")));const oi=process.argv.indexOf("--output");if(oi>=0&&process.argv[oi+1])fs.writeFileSync(safePath(process.argv[oi+1]),JSON.stringify(report,null,2)+"\n");process.stdout.write(JSON.stringify(report,null,2)+"\n");process.exit(report.status==="BLOCKED"?1:0);}catch(e){process.stderr.write(String(e.message)+"\n");process.exit(2);}

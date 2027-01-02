#!/usr/bin/env node
/** Phase 380 — Dispute Trend Root-Cause and Preventive Governance Audit. Read-only. */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const a=v=>Array.isArray(v)?v:[];
const date=v=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d;};
const issue=(out,severity,code,path,message)=>out.push({severity,code,path,message});
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(!now)throw new TypeError("Invalid audit clock");
 const issues=[],cases=a(input?.disputes),actions=a(input?.preventiveActions),policy=input?.policy??{};
 const windowDays=Number.isFinite(policy.trendWindowDays)&&policy.trendWindowDays>0?policy.trendWindowDays:365;
 const cutoff=new Date(now.getTime()-windowDays*86400000);
 const groups=new Map(),causeGroups=new Map(),actionByCause=new Map();
 for(let i=0;i<cases.length;i++){
  const d=cases[i]??{},p=`disputes[${i}]`,opened=date(d.openedAt),resolved=date(d.resolvedAt);
  if(!s(d.id))issue(issues,"BLOCKER","MISSING_ID",p+".id","Dispute ID is required.");
  if(!opened)issue(issues,"BLOCKER","INVALID_OPEN_DATE",p+".openedAt","A valid opening date is required.");
  else if(opened>now)issue(issues,"REVIEW","FUTURE_OPEN_DATE",p+".openedAt","Opening date is in the future.");
  if(!s(d.category))issue(issues,"REVIEW","UNCATEGORIZED",p+".category","Category is missing; trend classification is weakened.");
  if(!s(d.rootCause))issue(issues,"REVIEW","ROOT_CAUSE_MISSING",p+".rootCause","No coded root cause is recorded.");
  if(opened&&opened>=cutoff&&opened<=now){
   const category=s(d.category)||"Uncategorized",cause=s(d.rootCause)||"Unclassified";
   const key=category+" | "+cause,entry=groups.get(key)??{category,rootCause:cause,count:0,open:0,linkedActions:0};
   entry.count++;if(!date(d.resolvedAt))entry.open++;groups.set(key,entry);
   causeGroups.set(cause,(causeGroups.get(cause)??0)+1);
  }
 }
 const seen=new Set();
 for(let i=0;i<actions.length;i++){
  const x=actions[i]??{},p=`preventiveActions[${i}]`,id=s(x.id),cause=s(x.rootCause),owner=s(x.owner),status=s(x.status).toLowerCase(),due=date(x.dueAt),closed=date(x.closedAt);
  if(!id)issue(issues,"BLOCKER","ACTION_ID_MISSING",p+".id","Preventive action ID is required.");
  else if(seen.has(id))issue(issues,"BLOCKER","DUPLICATE_ACTION_ID",p+".id","Duplicate preventive action ID.");
  seen.add(id);
  if(!cause)issue(issues,"REVIEW","ACTION_CAUSE_MISSING",p+".rootCause","Action is not linked to a root cause.");
  if(!owner)issue(issues,"REVIEW","ACTION_OWNER_MISSING",p+".owner","Preventive action has no accountable owner.");
  if(due&&!closed&&due<now&&!["closed","complete","completed","cancelled"].includes(status))
   issue(issues,"REVIEW","ACTION_OVERDUE",p+".dueAt","Preventive action is overdue and remains open.");
  if(["closed","complete","completed"].includes(status)&&!closed)
   issue(issues,"REVIEW","CLOSURE_DATE_MISSING",p+".closedAt","Action is marked complete without a closure date.");
  if(cause)actionByCause.set(cause,(actionByCause.get(cause)??0)+1);
 }
 const trends=[...groups.values()].map(g=>({...g,linkedActions:actionByCause.get(g.rootCause)??0,
  preventiveCoverage:(actionByCause.get(g.rootCause)??0)>0})).sort((x,y)=>y.count-x.count||x.category.localeCompare(y.category)||x.rootCause.localeCompare(y.rootCause));
 for(const t of trends)if(t.count>=2&&!t.preventiveCoverage)
  issue(issues,"REVIEW","RECURRING_CAUSE_WITHOUT_ACTION",`trends.${t.category}.${t.rootCause}`,"Recurring root-cause grouping has no linked preventive action.");
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:380,audit:"dispute-trend-root-cause-analysis-and-preventive-governance-actions",readOnly:true,mutated:false,
 evaluatedAt:now.toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",
 summary:{disputes:cases.length,preventiveActions:actions.length,trendWindowDays:windowDays,trendGroups:trends.length,
 blockers,issues:issues.length,unclassifiedDisputes:issues.filter(x=>x.code==="ROOT_CAUSE_MISSING").length},
 trends,rootCauseFrequency:[...causeGroups].map(([rootCause,count])=>({rootCause,count})).sort((x,y)=>y.count-x.count||x.rootCause.localeCompare(y.rootCause)),
 actionsByRootCause:[...actionByCause].map(([rootCause,count])=>({rootCause,count})).sort((x,y)=>x.rootCause.localeCompare(y.rootCause)),issues};
}
function selfTest(){
 const r=evaluate({policy:{trendWindowDays:365},disputes:[
 {id:"1",category:"evidence",rootCause:"unclear scope",openedAt:"2026-12-01"},
 {id:"2",category:"evidence",rootCause:"unclear scope",openedAt:"2026-12-02"}],preventiveActions:[]});
 if(r.status!=="REVIEW"||!r.issues.some(x=>x.code==="RECURRING_CAUSE_WITHOUT_ACTION")||!r.readOnly||r.mutated)throw Error("Phase 380 self-test failed");
 return {passed:1,readOnly:true};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{
 const args=process.argv.slice(2),i=args.indexOf("--input");
 if(i<0||!args[i+1]){console.error("Usage: node phase380-...mjs --input register.json [--output report.json] [--self-test]");process.exit(2);}
 const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),body=JSON.stringify(report,null,2)+"\n";
 if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],body);else process.stdout.write(body);
 if(report.status==="BLOCKED")process.exitCode=2;
}

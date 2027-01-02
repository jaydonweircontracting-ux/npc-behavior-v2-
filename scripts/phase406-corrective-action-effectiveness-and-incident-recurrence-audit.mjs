#!/usr/bin/env node
/** Phase 406 — Corrective Action Effectiveness and Incident Recurrence Audit. */
import fs from "node:fs";

const str = v => typeof v === "string" ? v.trim() : "";
const arr = v => Array.isArray(v) ? v : [];
const date = v => {
  if (typeof v !== "string" || !v.trim()) return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const issue = (issues,severity,code,id,message) => issues.push({severity,code,entityId:str(id)||null,message});

export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z") {
  const now=date(nowValue);
  if(now===null) throw new TypeError("nowValue must be a valid ISO date");
  const issues=[];
  const incidents=arr(input.incidents), actions=arr(input.correctiveActions), reviews=arr(input.effectivenessReviews), evidence=arr(input.evidence);
  const unique=(items,label)=>{
    const seen=new Set();
    for(const item of items){
      const id=str(item?.id);
      if(!id) issue(issues,"BLOCKER",label+"_ID_MISSING",null,label+" record has no ID.");
      else if(seen.has(id)) issue(issues,"BLOCKER",label+"_ID_DUPLICATE",id,"Duplicate "+label+" ID.");
      else seen.add(id);
    }
  };
  unique(incidents,"INCIDENT"); unique(actions,"ACTION"); unique(reviews,"EFFECTIVENESS_REVIEW"); unique(evidence,"EVIDENCE");
  const incidentIds=new Set(incidents.map(x=>str(x.id)).filter(Boolean));
  const actionMap=new Map(actions.map(x=>[str(x.id),x]).filter(x=>x[0]));
  const evidenceRefs=new Set();
  for(const e of evidence){
    const ref=str(e.reference);
    if(!ref) issue(issues,"REVIEW","EVIDENCE_REFERENCE_MISSING",e.id,"Evidence reference is missing.");
    else if(evidenceRefs.has(ref)) issue(issues,"REVIEW","EVIDENCE_REFERENCE_DUPLICATE",e.id,"Evidence reference is duplicated.");
    else evidenceRefs.add(ref);
    if(!date(e.capturedAt)) issue(issues,"REVIEW","EVIDENCE_DATE_INVALID",e.id,"Evidence capture date is missing or invalid.");
    else if(date(e.capturedAt)>now) issue(issues,"REVIEW","EVIDENCE_DATE_FUTURE",e.id,"Evidence capture date is in the future.");
  }
  const reviewsByAction=new Map();
  for(const r of reviews){
    const aid=str(r.actionId);
    if(!actionMap.has(aid)) issue(issues,"BLOCKER","REVIEW_ACTION_UNKNOWN",r.id,"Effectiveness review references an unknown corrective action.");
    if(!str(r.reviewer)) issue(issues,"REVIEW","EFFECTIVENESS_REVIEWER_MISSING",r.id,"Effectiveness review has no reviewer.");
    const due=date(r.dueAt), completed=date(r.completedAt);
    if(due===null) issue(issues,"REVIEW","EFFECTIVENESS_DUE_INVALID",r.id,"Effectiveness review due date is missing or invalid.");
    if(completed===null && due!==null && due<now) issue(issues,"REVIEW","EFFECTIVENESS_REVIEW_OVERDUE",r.id,"Effectiveness review is overdue.");
    if(completed!==null && completed>now) issue(issues,"REVIEW","EFFECTIVENESS_COMPLETION_FUTURE",r.id,"Effectiveness review completion is in the future.");
    if(completed!==null && !str(r.outcome)) issue(issues,"REVIEW","EFFECTIVENESS_OUTCOME_MISSING",r.id,"Completed effectiveness review has no outcome.");
    if(completed!==null && !str(r.evidenceRef)) issue(issues,"REVIEW","EFFECTIVENESS_EVIDENCE_MISSING",r.id,"Completed effectiveness review has no evidence reference.");
    if(str(r.evidenceRef) && !evidenceRefs.has(str(r.evidenceRef))) issue(issues,"REVIEW","EFFECTIVENESS_EVIDENCE_UNREGISTERED",r.id,"Effectiveness review evidence is not registered.");
    const bucket=reviewsByAction.get(aid)||[]; bucket.push(r); reviewsByAction.set(aid,bucket);
  }
  const incidentsByCause=new Map();
  for(const inc of incidents){
    const id=str(inc.id), cause=str(inc.rootCauseKey);
    if(!str(inc.status)) issue(issues,"REVIEW","INCIDENT_STATUS_MISSING",id,"Incident status is missing.");
    if(!date(inc.openedAt)) issue(issues,"REVIEW","INCIDENT_OPEN_DATE_INVALID",id,"Incident openedAt is missing or invalid.");
    if(cause){const bucket=incidentsByCause.get(cause)||[];bucket.push(inc);incidentsByCause.set(cause,bucket);}
    if(inc.reopened===true) issue(issues,"REVIEW","INCIDENT_REOPENED",id,"Incident is explicitly marked as reopened; review corrective-action effectiveness.");
  }
  const actionResults=[];
  for(const action of actions){
    const id=str(action.id), iid=str(action.incidentId), status=str(action.status).toUpperCase();
    if(!incidentIds.has(iid)) issue(issues,"BLOCKER","ACTION_INCIDENT_UNKNOWN",id,"Corrective action references an unknown incident.");
    if(!str(action.owner)) issue(issues,"REVIEW","ACTION_OWNER_MISSING",id,"Corrective action has no accountable owner.");
    const completed=date(action.completedAt);
    const isClosed=["CLOSED","COMPLETE"].includes(status);
    if(isClosed && completed===null) issue(issues,"REVIEW","ACTION_COMPLETION_DATE_MISSING",id,"Closed corrective action has no valid completion date.");
    if(isClosed && !str(action.closureEvidenceRef)) issue(issues,"REVIEW","ACTION_CLOSURE_EVIDENCE_MISSING",id,"Closed corrective action has no closure evidence reference.");
    if(isClosed && str(action.closureEvidenceRef) && !evidenceRefs.has(str(action.closureEvidenceRef)))
      issue(issues,"REVIEW","ACTION_CLOSURE_EVIDENCE_UNREGISTERED",id,"Corrective-action closure evidence is not registered.");
    const linked=(reviewsByAction.get(id)||[]).filter(r=>date(r.completedAt)!==null&&date(r.completedAt)<=now);
    if(isClosed && linked.length===0) issue(issues,"REVIEW","EFFECTIVENESS_REVIEW_MISSING",id,"Closed corrective action has no completed effectiveness review.");
    const outcomes=linked.map(r=>str(r.outcome).toUpperCase());
    if(outcomes.some(x=>["INEFFECTIVE","FAILED","NOT_EFFECTIVE"].includes(x)))
      issue(issues,"REVIEW","ACTION_FOUND_INEFFECTIVE",id,"A completed effectiveness review found the corrective action ineffective.");
    if(outcomes.some(x=>["PARTIAL","PARTIALLY_EFFECTIVE","NEEDS_IMPROVEMENT"].includes(x)))
      issue(issues,"REVIEW","ACTION_PARTIALLY_EFFECTIVE",id,"A completed effectiveness review found only partial effectiveness.");
    actionResults.push({actionId:id,incidentId:iid||null,status:status||null,closed:isClosed,completedAt:completed===null?null:new Date(completed).toISOString(),completedEffectivenessReviews:linked.length,outcomes});
  }
  const recurrence=[];
  for(const [cause,group] of incidentsByCause){
    if(group.length<2) continue;
    const ordered=[...group].sort((a,b)=>(date(a.openedAt)||0)-(date(b.openedAt)||0)||str(a.id).localeCompare(str(b.id)));
    const item={rootCauseKey:cause,incidentIds:ordered.map(x=>str(x.id)),count:ordered.length};
    recurrence.push(item);
    issue(issues,"REVIEW","ROOT_CAUSE_RECURRENCE",cause,"Multiple incidents share the same root-cause key; assess recurrence and prior corrective-action effectiveness.");
    const earlierIds=new Set(ordered.slice(0,-1).map(x=>str(x.id)));
    const earlierActions=actions.filter(a=>earlierIds.has(str(a.incidentId))&&["CLOSED","COMPLETE"].includes(str(a.status).toUpperCase()));
    if(earlierActions.length===0) issue(issues,"REVIEW","RECURRENCE_WITHOUT_PRIOR_CLOSED_ACTION",cause,"Recurring root cause has no prior closed corrective action to evaluate.");
  }
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {
    schemaVersion:1,phase:406,audit:"corrective-action-effectiveness-and-incident-recurrence",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
    summary:{
      incidents:incidents.length,correctiveActions:actions.length,effectivenessReviews:reviews.length,evidenceRecords:evidence.length,
      closedActions:actionResults.filter(x=>x.closed).length,
      closedActionsWithoutCompletedEffectivenessReview:actionResults.filter(x=>x.closed&&x.completedEffectivenessReviews===0).length,
      recurringRootCauses:recurrence.length,blockers,reviewItems:issues.length-blockers
    },
    actions:actionResults,recurrence
  };
}

export function selfTest(){
  const base={
    incidents:[{id:"I1",status:"CLOSED",openedAt:"2026-12-01T00:00:00Z",rootCauseKey:"CAUSE-A"}],
    correctiveActions:[{id:"A1",incidentId:"I1",owner:"owner",status:"CLOSED",completedAt:"2026-12-10T00:00:00Z",closureEvidenceRef:"EV1"}],
    effectivenessReviews:[{id:"R1",actionId:"A1",reviewer:"reviewer",dueAt:"2026-12-20T00:00:00Z",completedAt:"2026-12-21T00:00:00Z",outcome:"EFFECTIVE",evidenceRef:"EV2"}],
    evidence:[{id:"E1",reference:"EV1",capturedAt:"2026-12-10T00:00:00Z",kind:"closure"},{id:"E2",reference:"EV2",capturedAt:"2026-12-21T00:00:00Z",kind:"effectiveness"}]
  };
  const a=evaluate(base),b=evaluate(base);
  if(a.status!=="PASS"||JSON.stringify(a)!==JSON.stringify(b)||a.mutated!==false) throw new Error("clean deterministic fixture failed");
  const recurrence=evaluate({...base,incidents:[...base.incidents,{id:"I2",status:"OPEN",openedAt:"2027-01-01T00:00:00Z",rootCauseKey:"CAUSE-A"}]});
  if(!recurrence.issues.some(x=>x.code==="ROOT_CAUSE_RECURRENCE")) throw new Error("recurrence not detected");
  const ineffective=evaluate({...base,effectivenessReviews:[{...base.effectivenessReviews[0],outcome:"INEFFECTIVE"}]});
  if(!ineffective.issues.some(x=>x.code==="ACTION_FOUND_INEFFECTIVE")) throw new Error("ineffective action not detected");
  const missing=evaluate({...base,effectivenessReviews:[]});
  if(!missing.issues.some(x=>x.code==="EFFECTIVENESS_REVIEW_MISSING")) throw new Error("missing effectiveness review not detected");
  let invalidClock=false;try{evaluate({},"invalid")}catch(e){invalidClock=e instanceof TypeError}
  if(!invalidClock) throw new Error("invalid clock accepted");
  return {phase:406,clean:a.status,recurrence:recurrence.status,ineffective:ineffective.status,missingReview:missing.status,assertions:8,deterministic:true,readOnly:true};
}

const entry=process.argv[1]||"";
if(entry.endsWith("phase406-corrective-action-effectiveness-and-incident-recurrence-audit.mjs")){
  if(process.argv.includes("--self-test")) process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
  else {
    const args=process.argv.slice(2),i=args.indexOf("--input");
    if(i<0||!args[i+1]){process.stderr.write("Usage: node scripts/phase406-corrective-action-effectiveness-and-incident-recurrence-audit.mjs --input register.json [--output report.json] [--self-test]\n");process.exitCode=2;}
    else {
      const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";
      if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);
      if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
    }
  }
}

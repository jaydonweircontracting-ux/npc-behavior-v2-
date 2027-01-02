#!/usr/bin/env node
/** Phase 407 — Incident Trend Intelligence, Root-Cause Clustering and Preventive Risk Audit. */
import fs from "node:fs";

const str=v=>typeof v==="string"?v.trim():"";
const arr=v=>Array.isArray(v)?v:[];
const date=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(issues,severity,code,id,message)=>issues.push({severity,code,entityId:str(id)||null,message});
const severityRank={CRITICAL:5,SEV1:5,HIGH:4,SEV2:4,MEDIUM:3,MODERATE:3,SEV3:3,LOW:2,SEV4:2,INFO:1,INFORMATIONAL:1};

export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z",options={}) {
  const now=date(nowValue);
  if(now===null)throw new TypeError("nowValue must be a valid ISO date");
  const windowDays=options.windowDays??90;
  if(!Number.isInteger(windowDays)||windowDays<1||windowDays>3650)throw new RangeError("windowDays must be an integer from 1 to 3650");
  const cutoff=now-windowDays*86400000,issues=[];
  const incidents=arr(input.incidents),controls=arr(input.preventiveControls),evidence=arr(input.evidence);
  const unique=(items,label)=>{const seen=new Set();for(const item of items){const id=str(item?.id);if(!id)add(issues,"BLOCKER",label+"_ID_MISSING",null,label+" record has no ID.");else if(seen.has(id))add(issues,"BLOCKER",label+"_ID_DUPLICATE",id,"Duplicate "+label+" ID.");else seen.add(id);}};
  unique(incidents,"INCIDENT");unique(controls,"CONTROL");unique(evidence,"EVIDENCE");
  const evidenceRefs=new Set();
  for(const e of evidence){
    const ref=str(e.reference);
    if(!ref)add(issues,"REVIEW","EVIDENCE_REFERENCE_MISSING",e.id,"Evidence reference is missing.");
    else if(evidenceRefs.has(ref))add(issues,"REVIEW","EVIDENCE_REFERENCE_DUPLICATE",e.id,"Evidence reference is duplicated.");
    else evidenceRefs.add(ref);
    const captured=date(e.capturedAt);
    if(captured===null)add(issues,"REVIEW","EVIDENCE_DATE_INVALID",e.id,"Evidence capture date is missing or invalid.");
    else if(captured>now)add(issues,"REVIEW","EVIDENCE_DATE_FUTURE",e.id,"Evidence capture date is in the future.");
  }
  const clusters=new Map();
  for(const incident of incidents){
    const id=str(incident.id),key=str(incident.rootCauseKey),opened=date(incident.openedAt);
    if(!key){add(issues,"REVIEW","ROOT_CAUSE_KEY_MISSING",id,"Incident has no supplied root-cause key; it cannot be clustered.");continue;}
    if(opened===null){add(issues,"REVIEW","INCIDENT_DATE_INVALID",id,"Incident openedAt is missing or invalid.");continue;}
    if(opened>now){add(issues,"REVIEW","INCIDENT_DATE_FUTURE",id,"Incident openedAt is in the future.");continue;}
    const severity=str(incident.severity).toUpperCase();
    if(!severityRank[severity])add(issues,"REVIEW","SEVERITY_UNRECOGNIZED",id,"Incident severity is missing or outside the documented severity mapping.");
    const group=clusters.get(key)||[];
    group.push({id,openedAt:opened,severity,severityRank:severityRank[severity]||0,status:str(incident.status).toUpperCase()||"UNKNOWN"});
    clusters.set(key,group);
  }
  const controlsByKey=new Map();
  for(const control of controls){
    const key=str(control.rootCauseKey);
    if(!key){add(issues,"REVIEW","CONTROL_ROOT_CAUSE_MISSING",control.id,"Preventive control has no root-cause key.");continue;}
    const group=controlsByKey.get(key)||[];group.push(control);controlsByKey.set(key,group);
    if(!str(control.owner))add(issues,"REVIEW","CONTROL_OWNER_MISSING",control.id,"Preventive control has no accountable owner.");
    const status=str(control.status).toUpperCase();
    if(!status)add(issues,"REVIEW","CONTROL_STATUS_MISSING",control.id,"Preventive control status is missing.");
    const reviewAt=date(control.nextReviewAt);
    if(reviewAt===null)add(issues,"REVIEW","CONTROL_REVIEW_DATE_INVALID",control.id,"Preventive control nextReviewAt is missing or invalid.");
    else if(reviewAt<now&&!["RETIRED","CANCELLED"].includes(status))add(issues,"REVIEW","CONTROL_REVIEW_OVERDUE",control.id,"Preventive control review date has passed.");
    if(["ACTIVE","IMPLEMENTED"].includes(status)&&!str(control.evidenceRef))add(issues,"REVIEW","CONTROL_EVIDENCE_MISSING",control.id,"Active preventive control has no evidence reference.");
    if(str(control.evidenceRef)&&!evidenceRefs.has(str(control.evidenceRef)))add(issues,"REVIEW","CONTROL_EVIDENCE_UNREGISTERED",control.id,"Preventive control evidence reference is not registered.");
  }
  const clusterResults=[];
  for(const [key,items] of clusters){
    const ordered=[...items].sort((a,b)=>a.openedAt-b.openedAt||a.id.localeCompare(b.id));
    const recent=ordered.filter(x=>x.openedAt>=cutoff);
    const maxSeverity=ordered.reduce((m,x)=>Math.max(m,x.severityRank),0);
    const linkedControls=controlsByKey.get(key)||[];
    const recurrent=ordered.length>1;
    const cluster={
      rootCauseKey:key,incidentCount:ordered.length,recentIncidentCount:recent.length,
      firstObservedAt:new Date(ordered[0].openedAt).toISOString(),
      latestObservedAt:new Date(ordered[ordered.length-1].openedAt).toISOString(),
      maxSeverityRank:maxSeverity,
      severityLabels:[...new Set(ordered.map(x=>x.severity).filter(Boolean))].sort(),
      incidentIds:ordered.map(x=>x.id),
      medianGapDays:ordered.length<2?null:(()=>{
        const gaps=[];for(let i=1;i<ordered.length;i++)gaps.push((ordered[i].openedAt-ordered[i-1].openedAt)/86400000);
        gaps.sort((a,b)=>a-b);const mid=Math.floor(gaps.length/2);return gaps.length%2?Number(gaps[mid].toFixed(2)):Number(((gaps[mid-1]+gaps[mid])/2).toFixed(2));
      })(),
      preventiveControlCount:linkedControls.length,
      activePreventiveControlCount:linkedControls.filter(c=>["ACTIVE","IMPLEMENTED"].includes(str(c.status).toUpperCase())).length
    };
    if(recurrent)add(issues,"REVIEW","ROOT_CAUSE_CLUSTER_RECURRENT",key,"Multiple incidents share this supplied root-cause key; review recurrence and preventive coverage.");
    if(recent.length>=3)add(issues,"REVIEW","ROOT_CAUSE_RECENT_CLUSTER",key,"At least three incidents with this root-cause key occurred within the selected lookback window.");
    if(maxSeverity>=4&&recurrent)add(issues,"REVIEW","HIGH_SEVERITY_RECURRENCE",key,"A high-severity incident category has recurred.");
    if(recurrent&&linkedControls.length===0)add(issues,"REVIEW","PREVENTIVE_CONTROL_MISSING",key,"Recurring root cause has no linked preventive control.");
    if(recurrent&&linkedControls.length>0&&!linkedControls.some(c=>["ACTIVE","IMPLEMENTED"].includes(str(c.status).toUpperCase())))
      add(issues,"REVIEW","NO_ACTIVE_PREVENTIVE_CONTROL",key,"Recurring root cause has no active or implemented preventive control.");
    clusterResults.push(cluster);
  }
  const orphanControls=controls.filter(c=>!clusters.has(str(c.rootCauseKey))).map(c=>str(c.id));
  for(const id of orphanControls)add(issues,"REVIEW","CONTROL_WITHOUT_INCIDENT_CLUSTER",id,"Preventive control root-cause key has no incident cluster in the supplied dataset.");
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  const recentIncidentCount=[...clusters.values()].flat().filter(x=>x.openedAt>=cutoff).length;
  return {
    schemaVersion:1,phase:407,audit:"incident-trend-intelligence-root-cause-clustering-preventive-risk",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),lookbackDays:windowDays,
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
    summary:{
      incidents:incidents.length,clusteredIncidents:[...clusters.values()].flat().length,
      rootCauseClusters:clusterResults.length,recurrentClusters:clusterResults.filter(x=>x.incidentCount>1).length,
      recentIncidentCount,preventiveControls:controls.length,clustersWithoutActivePreventiveControl:clusterResults.filter(x=>x.incidentCount>1&&x.activePreventiveControlCount===0).length,
      blockers,reviewItems:issues.length-blockers
    },
    clusters:clusterResults.sort((a,b)=>b.incidentCount-a.incidentCount||b.maxSeverityRank-a.maxSeverityRank||a.rootCauseKey.localeCompare(b.rootCauseKey))
  };
}

export function selfTest(){
  const base={
    incidents:[
      {id:"I1",rootCauseKey:"CAUSE-A",openedAt:"2026-10-01T00:00:00Z",severity:"HIGH",status:"CLOSED"},
      {id:"I2",rootCauseKey:"CAUSE-A",openedAt:"2026-12-15T00:00:00Z",severity:"MEDIUM",status:"OPEN"}
    ],
    preventiveControls:[{id:"C1",rootCauseKey:"CAUSE-A",owner:"owner",status:"ACTIVE",nextReviewAt:"2027-02-01T00:00:00Z",evidenceRef:"EV1"}],
    evidence:[{id:"E1",reference:"EV1",capturedAt:"2026-12-20T00:00:00Z",kind:"control-test"}]
  };
  const a=evaluate(base),b=evaluate(base);
  if(a.status!=="REVIEW"||JSON.stringify(a)!==JSON.stringify(b)||a.mutated!==false)throw new Error("deterministic recurrent fixture failed");
  if(!a.issues.some(x=>x.code==="ROOT_CAUSE_CLUSTER_RECURRENT"))throw new Error("recurrence cluster not detected");
  const missing=evaluate({...base,preventiveControls:[]});
  if(!missing.issues.some(x=>x.code==="PREVENTIVE_CONTROL_MISSING"))throw new Error("missing preventive control not detected");
  const overdue=evaluate({...base,preventiveControls:[{...base.preventiveControls[0],nextReviewAt:"2026-12-01T00:00:00Z"}]});
  if(!overdue.issues.some(x=>x.code==="CONTROL_REVIEW_OVERDUE"))throw new Error("overdue preventive review not detected");
  const high=evaluate({...base,incidents:[...base.incidents,{id:"I3",rootCauseKey:"CAUSE-A",openedAt:"2026-12-28T00:00:00Z",severity:"CRITICAL",status:"OPEN"}]});
  if(!high.issues.some(x=>x.code==="HIGH_SEVERITY_RECURRENCE"))throw new Error("high severity recurrence not detected");
  let badClock=false;try{evaluate({},"bad-clock")}catch(e){badClock=e instanceof TypeError}
  if(!badClock)throw new Error("invalid clock accepted");
  let badWindow=false;try{evaluate({}, "2027-01-02T00:00:00Z",{windowDays:0})}catch(e){badWindow=e instanceof RangeError}
  if(!badWindow)throw new Error("invalid lookback window accepted");
  const empty=evaluate({incidents:[],preventiveControls:[],evidence:[]});
  if(empty.status!=="PASS")throw new Error("empty dataset should pass");
  return {phase:407,cleanEmpty:empty.status,recurrent:a.status,missingControl:missing.status,overdueControl:overdue.status,highSeverity:high.status,assertions:10,deterministic:true,readOnly:true};
}

const entry=process.argv[1]||"";
if(entry.endsWith("phase407-incident-trend-intelligence-root-cause-clustering-preventive-risk-audit.mjs")){
  if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
  else{
    const args=process.argv.slice(2),i=args.indexOf("--input");
    if(i<0||!args[i+1]){process.stderr.write("Usage: node scripts/phase407-incident-trend-intelligence-root-cause-clustering-preventive-risk-audit.mjs --input register.json [--output report.json] [--lookback-days N] [--self-test]\n");process.exitCode=2;}
    else{
      const w=args.indexOf("--lookback-days"),windowDays=w>=0?Number(args[w+1]):90;
      const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8")), "2027-01-02T00:00:00.000Z",{windowDays});
      const o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";
      if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);
      if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
    }
  }
}

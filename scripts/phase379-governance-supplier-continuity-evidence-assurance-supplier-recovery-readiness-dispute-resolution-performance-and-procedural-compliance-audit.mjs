#!/usr/bin/env node
/**
 * Phase 379 — Dispute Resolution Performance and Procedural Compliance
 * Deterministic, read-only register audit. Metadata checks do not authenticate evidence.
 */
import fs from "node:fs";

const iso = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const days = (a, b) => Math.max(0, (b.getTime() - a.getTime()) / 86400000);
const text = (v) => typeof v === "string" ? v.trim() : "";
const arr = (v) => Array.isArray(v) ? v : [];
const add = (issues, severity, code, path, message) => issues.push({severity,code,path,message});

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = iso(nowValue);
  if (!now) throw new TypeError("nowValue must be a valid date");
  const issues = [];
  const disputes = arr(input?.disputes);
  const policy = input?.policy && typeof input.policy === "object" ? input.policy : {};
  const sla = {
    acknowledgementDays: Number.isFinite(policy.acknowledgementDays) ? policy.acknowledgementDays : null,
    responseDays: Number.isFinite(policy.responseDays) ? policy.responseDays : null,
    resolutionDays: Number.isFinite(policy.resolutionDays) ? policy.resolutionDays : null,
    appealDays: Number.isFinite(policy.appealDays) ? policy.appealDays : null
  };
  for (const [key,value] of Object.entries(sla)) {
    if (value !== null && value < 0) add(issues,"BLOCKER","INVALID_SLA",`policy.${key}`,"SLA duration cannot be negative.");
  }
  if (!disputes.length) add(issues,"REVIEW","NO_DISPUTES","disputes","No dispute records were supplied; performance and compliance cannot be assessed.");

  const seen = new Set();
  const rows = [];
  const outcomeGroups = new Map();
  for (let i=0;i<disputes.length;i++) {
    const d = disputes[i] ?? {};
    const p = `disputes[${i}]`;
    const id = text(d.id);
    if (!id) add(issues,"BLOCKER","MISSING_ID",p+".id","Dispute identifier is missing.");
    else if (seen.has(id)) add(issues,"BLOCKER","DUPLICATE_ID",p+".id",`Duplicate dispute identifier: ${id}.`);
    else seen.add(id);

    const opened=iso(d.openedAt), acknowledged=iso(d.acknowledgedAt), firstResponse=iso(d.firstResponseAt);
    const resolved=iso(d.resolvedAt), appealFiled=iso(d.appealFiledAt), appealDecided=iso(d.appealDecidedAt);
    for (const [field,value] of [["openedAt",opened],["acknowledgedAt",acknowledged],["firstResponseAt",firstResponse],["resolvedAt",resolved],["appealFiledAt",appealFiled],["appealDecidedAt",appealDecided]]) {
      if (d[field] && !value) add(issues,"BLOCKER","INVALID_DATE",p+"."+field,"Date is not parseable.");
      if (value && value > now) add(issues,"REVIEW","FUTURE_DATE",p+"."+field,"Recorded event date is later than the audit clock.");
      if (value && opened && value < opened) add(issues,"BLOCKER","EVENT_BEFORE_OPEN",p+"."+field,"Event predates dispute opening.");
    }
    if (!opened) add(issues,"BLOCKER","MISSING_OPEN_DATE",p+".openedAt","Opening date is required for aging and cycle-time measures.");
    const status=text(d.status).toLowerCase();
    const closed=["resolved","closed","rejected","withdrawn"].includes(status);
    const age=opened ? days(opened,resolved ?? now) : null;
    const ack=opened && acknowledged ? days(opened,acknowledged) : null;
    const response=acknowledged && firstResponse ? days(acknowledged,firstResponse) : null;
    const resolution=opened && resolved ? days(opened,resolved) : null;
    const appeal=appealFiled && appealDecided ? days(appealFiled,appealDecided) : null;

    if (!acknowledged && !closed) add(issues,"REVIEW","UNACKNOWLEDGED",p,"Open dispute has no acknowledgement timestamp.");
    if (sla.acknowledgementDays !== null && ack !== null && ack > sla.acknowledgementDays)
      add(issues,"REVIEW","ACK_SLA_BREACH",p+".acknowledgedAt",`Acknowledgement took ${ack.toFixed(2)} days against ${sla.acknowledgementDays} days.`);
    if (sla.responseDays !== null && acknowledged && !firstResponse && !closed)
      add(issues,"REVIEW","RESPONSE_MISSING",p+".firstResponseAt","No first response is recorded for an open acknowledged dispute.");
    if (sla.responseDays !== null && response !== null && response > sla.responseDays)
      add(issues,"REVIEW","RESPONSE_SLA_BREACH",p+".firstResponseAt",`First response took ${response.toFixed(2)} days against ${sla.responseDays} days.`);
    if (sla.resolutionDays !== null && resolution !== null && resolution > sla.resolutionDays)
      add(issues,"REVIEW","RESOLUTION_SLA_BREACH",p+".resolvedAt",`Resolution took ${resolution.toFixed(2)} days against ${sla.resolutionDays} days.`);
    if (!closed && sla.resolutionDays !== null && age !== null && age > sla.resolutionDays)
      add(issues,"REVIEW","AGING_OVER_RESOLUTION_SLA",p,"Unresolved dispute has aged beyond the resolution target.");
    if (appealFiled && !appealDecided && sla.appealDays !== null && days(appealFiled,now)>sla.appealDays)
      add(issues,"REVIEW","APPEAL_OVERDUE",p,"Appeal is undecided beyond the appeal target.");
    if (sla.appealDays !== null && appeal !== null && appeal > sla.appealDays)
      add(issues,"REVIEW","APPEAL_SLA_BREACH",p+".appealDecidedAt",`Appeal took ${appeal.toFixed(2)} days against ${sla.appealDays} days.`);

    const milestones=arr(d.milestones);
    const required=arr(policy.requiredMilestones).map(text).filter(Boolean);
    const completed=new Set(milestones.filter(m=>m && m.completed===true).map(m=>text(m.name)));
    for (const name of required) if (!completed.has(name))
      add(issues,"REVIEW","MILESTONE_INCOMPLETE",p+".milestones",`Required procedural milestone not completed: ${name}.`);
    if (!text(d.owner)) add(issues,"REVIEW","NO_OWNER",p+".owner","No accountable dispute owner is recorded.");
    if (!text(d.outcome) && closed) add(issues,"REVIEW","CLOSED_WITHOUT_OUTCOME",p+".outcome","Closed dispute has no recorded outcome.");
    if (d.escalationRequired===true && !iso(d.escalatedAt))
      add(issues,"REVIEW","ESCALATION_NOT_EVIDENCED",p+".escalatedAt","Escalation is required but no escalation timestamp is recorded.");
    if (text(d.outcome)) {
      const key=[text(d.category).toLowerCase(),text(d.outcome).toLowerCase()].join("|");
      outcomeGroups.set(key,(outcomeGroups.get(key)??0)+1);
    }
    rows.push({id:id||null,status:status||"unspecified",ageDays:age===null?null:Number(age.toFixed(2)),
      acknowledgementDays:ack===null?null:Number(ack.toFixed(2)),responseDays:response===null?null:Number(response.toFixed(2)),
      resolutionDays:resolution===null?null:Number(resolution.toFixed(2)),appealDays:appeal===null?null:Number(appeal.toFixed(2)),
      open:!closed,appealed:Boolean(appealFiled)});
  }

  const openRows=rows.filter(r=>r.open);
  const completedResolution=rows.map(r=>r.resolutionDays).filter(v=>v!==null);
  const mean = values => values.length ? Number((values.reduce((a,b)=>a+b,0)/values.length).toFixed(2)) : null;
  const oldest=[...openRows].filter(r=>r.ageDays!==null).sort((a,b)=>b.ageDays-a.ageDays).slice(0,10);
  const severity=issues.some(x=>x.severity==="BLOCKER")?"BLOCKED":issues.length?"REVIEW":"PASS";
  return {schemaVersion:1,phase:379,audit:"dispute-resolution-performance-and-procedural-compliance",readOnly:true,mutated:false,
    evaluatedAt:now.toISOString(),status:severity,summary:{disputes:rows.length,open:openRows.length,
      closed:rows.length-openRows.length,issues:issues.length,blockers:issues.filter(x=>x.severity==="BLOCKER").length,
      averageResolutionDays:mean(completedResolution),oldestOpenDisputeDays:oldest[0]?.ageDays??null},
    sla,backlogOldestFirst:oldest,records:rows,recurringOutcomeCategories:[...outcomeGroups].map(([key,count])=>({key,count})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key)),
    issues};
}

function selfTest() {
  const result=evaluate({policy:{acknowledgementDays:1,resolutionDays:5,requiredMilestones:["notice","review"]},
    disputes:[{id:"D-1",openedAt:"2026-12-01",acknowledgedAt:"2026-12-04",status:"open",owner:"team",
      milestones:[{name:"notice",completed:true}]}]});
  if (!result.readOnly || result.mutated || result.status!=="REVIEW" ||
      !result.issues.some(x=>x.code==="ACK_SLA_BREACH") ||
      !result.issues.some(x=>x.code==="MILESTONE_INCOMPLETE")) throw new Error("Phase 379 self-test failed");
  const empty=evaluate({disputes:[]});
  if (empty.summary.disputes!==0 || empty.status!=="REVIEW") throw new Error("Empty-register self-test failed");
  return {passed:2,readOnly:true};
}

if (process.argv.includes("--self-test")) {
  process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
} else {
  const args=process.argv.slice(2), at=args.indexOf("--input");
  if (at<0 || !args[at+1]) { console.error("Usage: node phase379-...mjs --input register.json [--output report.json] [--self-test]"); process.exit(2); }
  const input=JSON.parse(fs.readFileSync(args[at+1],"utf8"));
  const report=evaluate(input);
  const out=args.indexOf("--output");
  const serialized=JSON.stringify(report,null,2)+"\n";
  if (out>=0 && args[out+1]) fs.writeFileSync(args[out+1],serialized);
  else process.stdout.write(serialized);
  if (report.status==="BLOCKED") process.exitCode=2;
}

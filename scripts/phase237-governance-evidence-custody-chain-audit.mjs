#!/usr/bin/env node
/**
 * Phase237 — Governance Evidence Provenance and Custody-Chain Audit.
 * Read-only; validates supplied custody events without modifying evidence.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arr = v => Array.isArray(v) ? v : [];
const s = v => typeof v === "string" ? v.trim() : "";
const iso = v => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };
const sha = /^[a-f0-9]{64}$/i;
const hash = x => crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");

function checkRegister(name, r) {
  const out = [];
  if (r?.schemaVersion !== 1 || r?.missingCount !== 0 || r?.mutated !== false || !Array.isArray(r?.records))
    out.push({severity:"BLOCK",code:"REGISTER_INTEGRITY_INVALID",message:name+" register must use schemaVersion 1, missingCount 0, mutated false and records array."});
  return out;
}
export function evaluate({ evidence, custody, policy, now = new Date().toISOString() }) {
  const findings = [
    ...checkRegister("evidence", evidence),
    ...checkRegister("custody", custody),
    ...checkRegister("policy", policy)
  ];
  const add = (code, message, id = null) => findings.push({severity:"BLOCK",code,message,recordId:id});
  const nowMs = iso(now);
  if (nowMs === null) add("AUDIT_TIME_INVALID","Audit timestamp is invalid.");
  const evidenceById = new Map();
  for (const e of arr(evidence?.records)) {
    const id=s(e.id);
    if (!id) { add("EVIDENCE_ID_MISSING","Evidence id is missing."); continue; }
    if (evidenceById.has(id)) add("EVIDENCE_ID_DUPLICATE","Evidence id is duplicated.",id);
    evidenceById.set(id,e);
    if (!sha.test(s(e.sha256))) add("EVIDENCE_DIGEST_INVALID","Evidence digest must be SHA-256.",id);
  }
  const eventsByEvidence = new Map();
  const eventIds = new Set();
  for (const event of arr(custody?.records)) {
    const id=s(event.id), evidenceId=s(event.evidenceId);
    if (!id) { add("CUSTODY_EVENT_ID_MISSING","Custody event id is missing."); continue; }
    if (eventIds.has(id)) add("CUSTODY_EVENT_ID_DUPLICATE","Custody event id is duplicated.",id);
    eventIds.add(id);
    if (!evidenceById.has(evidenceId)) add("CUSTODY_EVENT_ORPHAN","Custody event references unknown evidence.",id);
    if (!eventsByEvidence.has(evidenceId)) eventsByEvidence.set(evidenceId,[]);
    eventsByEvidence.get(evidenceId).push(event);
    if (!s(event.actorId) || !s(event.action)) add("CUSTODY_ACTOR_OR_ACTION_MISSING","Custody event needs actorId and action.",id);
    if (iso(event.at) === null) add("CUSTODY_TIME_INVALID","Custody event timestamp is invalid.",id);
    else if (nowMs !== null && iso(event.at) > nowMs) add("CUSTODY_EVENT_IN_FUTURE","Custody event occurs after audit time.",id);
    if (!sha.test(s(event.objectDigest))) add("CUSTODY_OBJECT_DIGEST_INVALID","Custody event must bind to a SHA-256 object digest.",id);
    if (!s(event.reason)) add("CUSTODY_REASON_MISSING","Custody event reason is missing.",id);
  }
  const rules=policy?.rules ?? {};
  const allowedActions=new Set(arr(rules.allowedActions));
  const requireInitial=rules.requireInitialCapture === true;
  const requireContinuous=rules.requireContinuousSequence === true;
  const maxGap=Number(rules.maxCustodyGapHours);
  for (const [evidenceId, e] of evidenceById) {
    const events=(eventsByEvidence.get(evidenceId) ?? []).slice().sort((a,b)=>(iso(a.at)??0)-(iso(b.at)??0));
    if (requireInitial && (!events.length || events[0].action!=="CAPTURE"))
      add("INITIAL_CAPTURE_MISSING","Evidence custody chain must begin with CAPTURE.",evidenceId);
    if (events.length && events[0].objectDigest && s(events[0].objectDigest).toLowerCase()!==s(e.sha256).toLowerCase())
      add("CAPTURE_DIGEST_MISMATCH","Initial custody event does not match evidence digest.",evidenceId);
    for (let i=0;i<events.length;i++) {
      const ev=events[i];
      if (allowedActions.size && !allowedActions.has(ev.action))
        add("CUSTODY_ACTION_UNRECOGNIZED","Custody action is not allowed by policy.",ev.id);
      if (i>0) {
        const prev=events[i-1];
        if (iso(ev.at)!==null && iso(prev.at)!==null && iso(ev.at)<iso(prev.at))
          add("CUSTODY_ORDER_INVALID","Custody events are not chronologically ordered.",evidenceId);
        if (requireContinuous && s(ev.previousEventId)!==s(prev.id))
          add("CUSTODY_CHAIN_LINK_BROKEN","Custody event does not link to the immediately preceding event.",ev.id);
        if (s(ev.previousDigest) && s(ev.previousDigest).toLowerCase()!==s(prev.objectDigest).toLowerCase())
          add("CUSTODY_PREVIOUS_DIGEST_MISMATCH","Custody event previousDigest does not match prior event.",ev.id);
        if (Number.isFinite(maxGap) && maxGap>=0 && iso(ev.at)!==null && iso(prev.at)!==null && iso(ev.at)-iso(prev.at)>maxGap*3600000)
          add("CUSTODY_GAP_EXCEEDED","Time between custody events exceeds policy limit.",evidenceId);
      }
    }
    if (rules.requireCustodianChangeOnTransfer===true) {
      for(let i=1;i<events.length;i++) if(events[i].action==="TRANSFER" && s(events[i].actorId)===s(events[i-1].actorId))
        add("TRANSFER_NOT_INDEPENDENT","Transfer event does not identify a different custodian.",events[i].id);
    }
  }
  const blockers=findings.filter(x=>x.severity==="BLOCK").length;
  return {
    phase:237,
    audit:"GOVERNANCE_EVIDENCE_PROVENANCE_CUSTODY_CHAIN",
    status:blockers?"BLOCKED":"PASS",
    readOnly:true,
    summary:{blockers,findings:findings.length,evidenceRecords:arr(evidence?.records).length,custodyEvents:arr(custody?.records).length},
    findings,
    outputDigest:hash({findings,blockers})
  };
}
function selfTest(){
  const evidence={schemaVersion:1,missingCount:0,mutated:false,records:[{id:"ev-1",sha256:"a".repeat(64)}]};
  const custody={schemaVersion:1,missingCount:0,mutated:false,records:[
    {id:"c1",evidenceId:"ev-1",actorId:"a",action:"CAPTURE",at:"2027-01-01T10:00:00Z",objectDigest:"a".repeat(64),reason:"source capture"},
    {id:"c2",evidenceId:"ev-1",actorId:"b",action:"TRANSFER",at:"2027-01-01T10:10:00Z",objectDigest:"a".repeat(64),previousEventId:"c1",previousDigest:"a".repeat(64),reason:"independent custody"}
  ]};
  const policy={schemaVersion:1,missingCount:0,mutated:false,rules:{allowedActions:["CAPTURE","TRANSFER"],requireInitialCapture:true,requireContinuousSequence:true,requireCustodianChangeOnTransfer:true,maxCustodyGapHours:24}};
  if(evaluate({evidence,custody,policy,now:"2027-01-01T12:00:00Z"}).status!=="PASS") throw new Error("valid custody fixture failed");
  const broken=structuredClone(custody); broken.records[1].previousEventId="missing";
  if(!evaluate({evidence,custody:broken,policy,now:"2027-01-01T12:00:00Z"}).findings.some(x=>x.code==="CUSTODY_CHAIN_LINK_BROKEN")) throw new Error("broken custody link not blocked");
  const sameActor=structuredClone(custody); sameActor.records[1].actorId="a";
  if(!evaluate({evidence,custody:sameActor,policy,now:"2027-01-01T12:00:00Z"}).findings.some(x=>x.code==="TRANSFER_NOT_INDEPENDENT")) throw new Error("same-actor transfer not blocked");
  return {status:"PASS",cases:3};
}
function readJson(file){
  const p=path.resolve(ROOT,file);
  if(p!==ROOT&&!p.startsWith(ROOT+path.sep)) throw new Error("input path must remain inside repository");
  return JSON.parse(fs.readFileSync(p,"utf8"));
}
function arg(name,fallback){const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;}
if(process.argv.includes("--self-test")){
  try{process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");}
  catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}
}else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const report=evaluate({
      evidence:readJson(arg("--evidence","governance/phase237-evidence.json")),
      custody:readJson(arg("--custody","governance/phase237-custody.json")),
      policy:readJson(arg("--policy","governance/phase237-policy.json")),
      now:arg("--now",new Date().toISOString())
    });
    const out=arg("--out","");
    if(out){
      const p=path.resolve(ROOT,out);
      if(p!==ROOT&&!p.startsWith(ROOT+path.sep)) throw new Error("output path must remain inside repository");
      fs.writeFileSync(p,JSON.stringify(report,null,2)+"\n");
    }else process.stdout.write(JSON.stringify(report,null,2)+"\n");
    if(report.status!=="PASS") process.exitCode=2;
  }catch(e){process.stderr.write(String(e.stack||e)+"\n");process.exitCode=1;}
}

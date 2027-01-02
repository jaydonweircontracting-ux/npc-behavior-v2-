#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ISO=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const ts=v=>typeof v==="string"&&ISO.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const s=v=>typeof v==="string"?v.trim():"";
const a=v=>Array.isArray(v)?v:[];
export function evaluate(input){
 const findings=[],add=(code,severity,at,message)=>findings.push({code,severity,path:at,message});
 const d=input&&typeof input==="object"&&!Array.isArray(input)?input:{};
 if(d.schemaVersion!==1)add("SCHEMA_VERSION_UNSUPPORTED","BLOCKER","schemaVersion","Expected schemaVersion 1.");
 for(const k of ["incidents","events","owners"])if(!Array.isArray(d[k]))add("SECTION_MISSING","BLOCKER",k,`Expected ${k} array.`);
 const incidents=a(d.incidents),events=a(d.events),owners=a(d.owners),ids=new Map();
 incidents.forEach((x,i)=>{const id=s(x?.id);if(!id)add("INCIDENT_ID_MISSING","BLOCKER",`incidents[${i}].id`,"Stable incident id required.");else if(ids.has(id))add("INCIDENT_ID_DUPLICATE","BLOCKER",`incidents[${i}].id`,"Duplicate incident id.");else ids.set(id,x);
  if(!s(x?.severity)||!s(x?.status))add("INCIDENT_CLASSIFICATION_MISSING","BLOCKER",`incidents[${i}]`,"Severity and status required.");
  if(!s(x?.summary))add("INCIDENT_SUMMARY_MISSING","WARNING",`incidents[${i}].summary`,"Add a concise incident summary.");
  if(!s(x?.commander))add("INCIDENT_COMMANDER_MISSING","BLOCKER",`incidents[${i}].commander`,"Incident commander/owner required.");
  if(!Number.isFinite(ts(x?.detectedAt)))add("DETECTION_TIME_INVALID","BLOCKER",`incidents[${i}].detectedAt`,"detectedAt must be UTC ISO-8601.");
  if(x?.status==="resolved"&&!Number.isFinite(ts(x?.resolvedAt)))add("RESOLUTION_TIME_MISSING","BLOCKER",`incidents[${i}].resolvedAt`,"Resolved incident requires resolvedAt.");
  if(x?.status==="resolved"&&!s(x?.resolutionEvidence))add("RESOLUTION_EVIDENCE_MISSING","BLOCKER",`incidents[${i}].resolutionEvidence`,"Resolved incident requires evidence reference.");
  if(x?.status!=="resolved"&&x?.resolvedAt)add("OPEN_INCIDENT_HAS_RESOLUTION_TIME","WARNING",`incidents[${i}]`,"Non-resolved incident carries resolvedAt.");
 });
 const ownerIds=new Set();owners.forEach((o,i)=>{const id=s(o?.id);if(!id||ownerIds.has(id))add("OWNER_ID_INVALID","BLOCKER",`owners[${i}].id`,"Owner ids must be present and unique.");ownerIds.add(id);if(!s(o?.name)||!s(o?.role))add("OWNER_PROFILE_INCOMPLETE","WARNING",`owners[${i}]`,"Owner name and role should be recorded.");});
 const eventIds=new Set(),byIncident=new Map();
 events.forEach((e,i)=>{const at=`events[${i}]`,id=s(e?.id),incidentId=s(e?.incidentId),when=ts(e?.occurredAt);
  if(!id||eventIds.has(id))add("EVENT_ID_INVALID","BLOCKER",`${at}.id`,"Event ids must be present and unique.");eventIds.add(id);
  if(!ids.has(incidentId))add("EVENT_INCIDENT_ORPHAN","BLOCKER",`${at}.incidentId`,"Event references unknown incident.");
  if(!Number.isFinite(when))add("EVENT_TIME_INVALID","BLOCKER",`${at}.occurredAt`,"Event time must be UTC ISO-8601.");
  if(!s(e?.type))add("EVENT_TYPE_MISSING","BLOCKER",`${at}.type`,"Event type required.");
  if(!s(e?.actor))add("EVENT_ACTOR_MISSING","BLOCKER",`${at}.actor`,"Event actor required.");
  if(!s(e?.evidenceReference))add("EVENT_EVIDENCE_MISSING","WARNING",`${at}.evidenceReference`,"Attach an evidence reference.");
  if(!byIncident.has(incidentId))byIncident.set(incidentId,[]);byIncident.get(incidentId).push(e);
  if(s(e?.ownerId)&&!ownerIds.has(s(e.ownerId)))add("EVENT_OWNER_ORPHAN","BLOCKER",`${at}.ownerId`,"Event ownerId does not resolve to owners register.");
 });
 for(const [id,incident] of ids){
  const rows=(byIncident.get(id)||[]).slice().sort((x,y)=>ts(x.occurredAt)-ts(y.occurredAt));
  const detected=ts(incident.detectedAt);
  if(rows.length===0)add("INCIDENT_EVENT_TRAIL_MISSING","BLOCKER",`incidents[${id}]`,"Incident has no linked event trail.");
  if(rows.some(e=>Number.isFinite(ts(e.occurredAt))&&Number.isFinite(detected)&&ts(e.occurredAt)<detected))add("EVENT_PRECEDES_DETECTION","BLOCKER",`incidents[${id}]`,"Linked event predates incident detection.");
  const types=new Set(rows.map(e=>s(e.type)));
  if(!types.has("acknowledged"))add("INCIDENT_ACK_EVENT_MISSING","WARNING",`incidents[${id}]`,"No explicit acknowledgement event recorded.");
  if(!types.has("containment_started"))add("CONTAINMENT_START_MISSING","WARNING",`incidents[${id}]`,"No containment-start event recorded.");
  if(incident.status==="resolved"&&!types.has("resolved"))add("RESOLUTION_EVENT_MISSING","BLOCKER",`incidents[${id}]`,"Resolved incident lacks a resolved event.");
  if(incident.status==="resolved"&&Number.isFinite(ts(incident.resolvedAt))&&rows.some(e=>s(e.type)==="resolved"&&ts(e.occurredAt)>ts(incident.resolvedAt)))add("RESOLUTION_EVENT_CHRONOLOGY_INVALID","BLOCKER",`incidents[${id}]`,"Resolution event occurs after resolvedAt.");
  if(incident.status==="resolved"&&rows.some(e=>Number.isFinite(ts(e.occurredAt))&&ts(e.occurredAt)>ts(incident.resolvedAt)))add("POST_RESOLUTION_EVENT_PRESENT","WARNING",`incidents[${id}]`,"Events exist after the recorded resolution time; confirm whether incident was reopened.");
 }
 const blockers=findings.filter(f=>f.severity==="BLOCKER").length,warnings=findings.filter(f=>f.severity==="WARNING").length;
 return {schemaVersion:1,audit:"GOVERNANCE_INCIDENT_RESPONSE_TIMELINE_OWNERSHIP_AND_RESOLUTION_AUDIT",status:blockers?"BLOCKED":"PASS",summary:{incidentCount:incidents.length,eventCount:events.length,ownerCount:owners.length,blockerCount:blockers,warningCount:warnings},findings,mutated:false,missingCount:0};
}
function rootPath(v){const p=path.resolve(ROOT,v);if(p!==ROOT&&!p.startsWith(ROOT+path.sep))throw new Error("Path must remain inside repository root.");return p;}
function selfTest(){
 const good={schemaVersion:1,owners:[{id:"o1",name:"On-call",role:"commander"}],incidents:[{id:"i1",severity:"high",status:"resolved",summary:"Test",commander:"o1",detectedAt:"2027-01-01T00:00:00Z",resolvedAt:"2027-01-01T00:20:00Z",resolutionEvidence:"EV-R"}],events:[{id:"e1",incidentId:"i1",occurredAt:"2027-01-01T00:01:00Z",type:"acknowledged",actor:"o1",ownerId:"o1",evidenceReference:"EV-A"},{id:"e2",incidentId:"i1",occurredAt:"2027-01-01T00:05:00Z",type:"containment_started",actor:"o1",ownerId:"o1",evidenceReference:"EV-C"},{id:"e3",incidentId:"i1",occurredAt:"2027-01-01T00:20:00Z",type:"resolved",actor:"o1",ownerId:"o1",evidenceReference:"EV-R"}]};
 if(evaluate(good).status!=="PASS")throw new Error("Valid fixture should PASS.");
 const bad=structuredClone(good);bad.events=[];if(evaluate(bad).status!=="BLOCKED")throw new Error("Missing event trail should BLOCK.");
 process.stdout.write(JSON.stringify({status:"PASS",cases:2})+"\\n");
}
if(process.argv.includes("--self-test"))selfTest();
else if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),ii=args.indexOf("--input"),oi=args.indexOf("--output");
 if(ii<0||!args[ii+1]){process.stderr.write("Usage: node scripts/phase252-governance-incident-response-audit.mjs --input <register.json> [--output <report.json>]\\n");process.exit(2);}
 try{const result=evaluate(JSON.parse(fs.readFileSync(rootPath(args[ii+1]),"utf8"))),out=JSON.stringify(result,null,2)+"\\n";if(oi>=0&&args[oi+1])fs.writeFileSync(rootPath(args[oi+1]),out);else process.stdout.write(out);if(result.status!=="PASS")process.exitCode=1;}
 catch(e){process.stderr.write(String(e.message||e)+"\\n");process.exit(2);}
}

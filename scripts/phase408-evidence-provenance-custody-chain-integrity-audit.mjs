#!/usr/bin/env node
/** Phase 408 — Evidence Provenance, Custody Chain and Integrity Metadata Audit. */
import fs from "node:fs";

const str=v=>typeof v==="string"?v.trim():"";
const arr=v=>Array.isArray(v)?v:[];
const date=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const add=(issues,severity,code,id,message)=>issues.push({severity,code,entityId:str(id)||null,message});
const sha256=v=>/^[a-f0-9]{64}$/i.test(str(v));

export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z"){
  const now=date(nowValue);if(now===null)throw new TypeError("nowValue must be a valid ISO date");
  const issues=[],records=arr(input.evidence),custody=arr(input.custodyEvents);
  const seenIds=new Set(),seenHashes=new Map(),recordMap=new Map(),eventIds=new Set();
  for(const r of records){
    const id=str(r.id);
    if(!id)add(issues,"BLOCKER","EVIDENCE_ID_MISSING",null,"Evidence record has no ID.");
    else if(seenIds.has(id))add(issues,"BLOCKER","EVIDENCE_ID_DUPLICATE",id,"Duplicate evidence ID.");
    else{seenIds.add(id);recordMap.set(id,r);}
    if(!str(r.sourceSystem))add(issues,"REVIEW","SOURCE_SYSTEM_MISSING",id,"Evidence source system is missing.");
    if(!str(r.collectedBy))add(issues,"REVIEW","COLLECTOR_MISSING",id,"Evidence collector is missing.");
    const captured=date(r.collectedAt);
    if(captured===null)add(issues,"REVIEW","COLLECTION_DATE_INVALID",id,"Evidence collection date is missing or invalid.");
    else if(captured>now)add(issues,"REVIEW","COLLECTION_DATE_FUTURE",id,"Evidence collection date is in the future.");
    const digest=str(r.sha256).toLowerCase();
    if(!sha256(digest))add(issues,"REVIEW","SHA256_FORMAT_INVALID",id,"Evidence SHA-256 must be 64 hexadecimal characters.");
    else if(seenHashes.has(digest))add(issues,"REVIEW","DUPLICATE_CONTENT_DIGEST",id,"Evidence digest duplicates another record; determine whether this is an expected duplicate.");
    else seenHashes.set(digest,id);
    if(!str(r.mediaType))add(issues,"REVIEW","MEDIA_TYPE_MISSING",id,"Evidence media type is missing.");
    if(!str(r.storageRef))add(issues,"REVIEW","STORAGE_REFERENCE_MISSING",id,"Evidence storage reference is missing.");
    if(r.chainIndex!==undefined&&(!Number.isInteger(r.chainIndex)||r.chainIndex<0))add(issues,"REVIEW","CHAIN_INDEX_INVALID",id,"Evidence chainIndex must be a non-negative integer.");
    if(r.previousEvidenceId&&!recordMap.has(str(r.previousEvidenceId))&&!records.some(x=>str(x.id)===str(r.previousEvidenceId)))
      add(issues,"BLOCKER","PREVIOUS_EVIDENCE_UNKNOWN",id,"Evidence references an unknown previous evidence record.");
    if(r.previousEvidenceId===id)add(issues,"BLOCKER","EVIDENCE_SELF_LINK",id,"Evidence cannot reference itself as its predecessor.");
  }
  const eventsByEvidence=new Map();
  for(const e of custody){
    const id=str(e.id),eid=str(e.evidenceId);
    if(!id)add(issues,"BLOCKER","CUSTODY_EVENT_ID_MISSING",null,"Custody event has no ID.");
    else if(eventIds.has(id))add(issues,"BLOCKER","CUSTODY_EVENT_ID_DUPLICATE",id,"Duplicate custody event ID.");
    else eventIds.add(id);
    if(!recordMap.has(eid))add(issues,"BLOCKER","CUSTODY_EVIDENCE_UNKNOWN",id,"Custody event references an unknown evidence record.");
    if(!str(e.actor))add(issues,"REVIEW","CUSTODY_ACTOR_MISSING",id,"Custody event actor is missing.");
    if(!str(e.action))add(issues,"REVIEW","CUSTODY_ACTION_MISSING",id,"Custody event action is missing.");
    const at=date(e.at);
    if(at===null)add(issues,"REVIEW","CUSTODY_TIMESTAMP_INVALID",id,"Custody event timestamp is missing or invalid.");
    else if(at>now)add(issues,"REVIEW","CUSTODY_TIMESTAMP_FUTURE",id,"Custody event timestamp is in the future.");
    if(!str(e.locationRef))add(issues,"REVIEW","CUSTODY_LOCATION_MISSING",id,"Custody event location or system reference is missing.");
    const bucket=eventsByEvidence.get(eid)||[];bucket.push(e);eventsByEvidence.set(eid,bucket);
  }
  const chainResults=[];
  for(const [id,r] of recordMap){
    const events=(eventsByEvidence.get(id)||[]).map(e=>({...e,_at:date(e.at)})).sort((a,b)=>(a._at??0)-(b._at??0)||str(a.id).localeCompare(str(b.id)));
    for(let i=1;i<events.length;i++){
      if(events[i]._at!==null&&events[i-1]._at!==null&&events[i]._at<events[i-1]._at)
        add(issues,"REVIEW","CUSTODY_ORDER_INVALID",id,"Custody event ordering is inconsistent.");
    }
    if(events.length===0)add(issues,"REVIEW","CUSTODY_HISTORY_MISSING",id,"Evidence has no custody events.");
    const predecessor=str(r.previousEvidenceId);
    if(predecessor&&recordMap.has(predecessor)){
      const previous=recordMap.get(predecessor);
      const previousDate=date(previous.collectedAt),currentDate=date(r.collectedAt);
      if(previousDate!==null&&currentDate!==null&&currentDate<previousDate)
        add(issues,"REVIEW","EVIDENCE_CHAIN_TIME_REVERSAL",id,"Evidence collection predates its declared predecessor.");
      if(Number.isInteger(previous.chainIndex)&&Number.isInteger(r.chainIndex)&&r.chainIndex!==previous.chainIndex+1)
        add(issues,"REVIEW","EVIDENCE_CHAIN_INDEX_GAP",id,"Evidence chainIndex is not exactly one greater than its predecessor.");
    }
    chainResults.push({evidenceId:id,previousEvidenceId:predecessor||null,chainIndex:Number.isInteger(r.chainIndex)?r.chainIndex:null,custodyEventCount:events.length,sha256FormatValid:sha256(r.sha256)});
  }
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
  return {
    schemaVersion:1,phase:408,audit:"evidence-provenance-custody-chain-integrity-metadata",
    readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),
    status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,
    summary:{evidenceRecords:records.length,custodyEvents:custody.length,recordsWithCustodyHistory:chainResults.filter(x=>x.custodyEventCount>0).length,invalidDigestRecords:chainResults.filter(x=>!x.sha256FormatValid).length,blockers,reviewItems:issues.length-blockers},
    evidence:chainResults
  };
}

export function selfTest(){
  const base={
    evidence:[{id:"E1",sourceSystem:"archive",collectedBy:"auditor",collectedAt:"2026-12-01T00:00:00Z",sha256:"a".repeat(64),mediaType:"application/json",storageRef:"vault://e1",chainIndex:0},{id:"E2",sourceSystem:"archive",collectedBy:"auditor",collectedAt:"2026-12-02T00:00:00Z",sha256:"b".repeat(64),mediaType:"application/json",storageRef:"vault://e2",chainIndex:1,previousEvidenceId:"E1"}],
    custodyEvents:[{id:"C1",evidenceId:"E1",actor:"auditor",action:"COLLECTED",at:"2026-12-01T00:00:00Z",locationRef:"vault-a"},{id:"C2",evidenceId:"E2",actor:"auditor",action:"TRANSFERRED",at:"2026-12-02T00:00:00Z",locationRef:"vault-b"}]
  };
  const a=evaluate(base),b=evaluate(base);
  if(a.status!=="PASS"||JSON.stringify(a)!==JSON.stringify(b)||a.mutated!==false)throw new Error("clean deterministic fixture failed");
  const bad=evaluate({...base,evidence:[{...base.evidence[0],sha256:"bad"}]});
  if(!bad.issues.some(x=>x.code==="SHA256_FORMAT_INVALID"))throw new Error("invalid digest not detected");
  const broken=evaluate({...base,evidence:[...base.evidence,{...base.evidence[1],id:"E3",previousEvidenceId:"UNKNOWN",chainIndex:2}]});
  if(!broken.issues.some(x=>x.code==="PREVIOUS_EVIDENCE_UNKNOWN"))throw new Error("broken predecessor not detected");
  const missing=evaluate({...base,custodyEvents:[]});
  if(!missing.issues.some(x=>x.code==="CUSTODY_HISTORY_MISSING"))throw new Error("missing custody history not detected");
  let invalidClock=false;try{evaluate({},"bad-clock")}catch(e){invalidClock=e instanceof TypeError}
  if(!invalidClock)throw new Error("invalid clock accepted");
  const empty=evaluate({evidence:[],custodyEvents:[]});
  if(empty.status!=="PASS")throw new Error("empty dataset should pass");
  return {phase:408,clean:a.status,invalidDigest:bad.status,brokenChain:broken.status,missingCustody:missing.status,empty:empty.status,assertions:8,deterministic:true,readOnly:true};
}

const entry=process.argv[1]||"";
if(entry.endsWith("phase408-evidence-provenance-custody-chain-integrity-audit.mjs")){
  if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
  else{
    const args=process.argv.slice(2),i=args.indexOf("--input");
    if(i<0||!args[i+1]){process.stderr.write("Usage: node scripts/phase408-evidence-provenance-custody-chain-integrity-audit.mjs --input register.json [--output report.json] [--self-test]\n");process.exitCode=2;}
    else{
      const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";
      if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);
      if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
    }
  }
}

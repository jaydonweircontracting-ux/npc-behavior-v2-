#!/usr/bin/env node
/** Phase 412: deterministic, read-only portfolio concentration and cumulative exposure audit. */
import fs from "node:fs";
const str=v=>typeof v==="string"?v.trim():"";
const arr=v=>Array.isArray(v)?v:[];
const date=v=>{if(typeof v!=="string"||!v.trim())return null;const n=Date.parse(v);return Number.isFinite(n)?n:null};
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const nonneg=v=>finite(v)&&v>=0;
const add=(issues,severity,code,id,message)=>issues.push({severity,code,entityId:str(id)||null,message});
const key=v=>str(v)||"UNCLASSIFIED";
const day=86400000;
function aggregate(rows,field){
 const map=new Map();
 for(const row of rows){const k=key(row[field]);const x=map.get(k)||{group:k,count:0,exposureUnits:0,exposureDays:0,recordIds:new Set(),owners:new Set()};x.count++;x.exposureUnits+=row.exposureUnits;x.exposureDays+=row.exposureDays;if(row.recordId)x.recordIds.add(row.recordId);if(row.owner)x.owners.add(row.owner);map.set(k,x);}
 return [...map.values()].map(x=>({group:x.group,count:x.count,exposureUnits:x.exposureUnits,exposureDays:x.exposureDays,distinctRecords:x.recordIds.size,distinctOwners:x.owners.size})).sort((a,b)=>b.exposureUnits-a.exposureUnits||b.count-a.count||a.group.localeCompare(b.group));
}
export function evaluate(input={},nowValue="2027-01-02T00:00:00.000Z"){
 const now=date(nowValue);if(now===null)throw new TypeError("Invalid evaluation date");
 const issues=[],records=arr(input.records),exceptions=arr(input.exceptions),recordMap=new Map(),recordIds=new Set(),exceptionIds=new Set(),rows=[];
 for(const r of records){const id=str(r?.id);if(!id){add(issues,"BLOCKER","RECORD_ID_MISSING",null,"Retention record ID missing.");continue;}if(recordIds.has(id))add(issues,"BLOCKER","RECORD_ID_DUPLICATE",id,"Duplicate retention record ID.");recordIds.add(id);recordMap.set(id,r);}
 for(const e of exceptions){
  const id=str(e?.id),recordId=str(e?.recordId),status=str(e?.status).toUpperCase();
  if(!id)add(issues,"BLOCKER","EXCEPTION_ID_MISSING",recordId,"Exception ID missing.");
  else if(exceptionIds.has(id))add(issues,"BLOCKER","EXCEPTION_ID_DUPLICATE",id,"Duplicate exception ID.");else exceptionIds.add(id);
  if(recordId&&!recordMap.has(recordId))add(issues,"REVIEW","UNKNOWN_RETENTION_RECORD",id||recordId,"Exception references a retention record absent from the supplied register.");
  if(!recordId)add(issues,"REVIEW","RECORD_LINK_MISSING",id,"Exception has no retention record link.");
  const owner=str(e?.owner),record=recordMap.get(recordId)||{};
  const start=date(e?.approvedAt)||date(e?.requestedAt);
  if(!start)add(issues,"REVIEW","EXPOSURE_START_INVALID",id,"No valid approval or request date is available for exposure duration.");
  if(start&&start>now)add(issues,"REVIEW","EXPOSURE_START_FUTURE",id,"Exception exposure start is in the future.");
  const terminal=["CLOSED","REJECTED"].includes(status);
  const end=terminal?(date(e?.closedAt)||date(e?.rejectedAt)):Math.min(date(e?.expiresAt)||now,now);
  if(terminal&&!end)add(issues,"REVIEW","TERMINAL_DATE_MISSING",id,"Closed/rejected exception lacks a valid terminal date; duration is not calculated.");
  let exposureDays=0;
  if(start&&start<=now&&end!==null){if(end<start)add(issues,"REVIEW","NEGATIVE_EXPOSURE_INTERVAL",id,"Exposure end predates its start.");else exposureDays=(end-start)/day;}
  const units=e?.exposureUnits===undefined?1:e.exposureUnits;
  if(!nonneg(units))add(issues,"REVIEW","EXPOSURE_UNITS_INVALID",id,"Exposure units must be a finite non-negative number; zero is permitted.");
  rows.push({id,recordId,owner,recordClass:key(e?.recordClass??record.recordClass??record.classification),status,exposureUnits:nonneg(units)?units:0,exposureDays,active:!terminal&&["APPROVED","ACTIVE","RENEWAL_PENDING","EXPIRED"].includes(status)});
 }
 const active=rows.filter(x=>x.active),byRecord=new Map();
 for(const row of active){const list=byRecord.get(row.recordId)||[];list.push(row);byRecord.set(row.recordId,list);}
 for(const [rid,list] of byRecord)if(list.length>1)add(issues,"REVIEW","RECORD_EXCEPTION_CONCURRENCY",rid,"Multiple non-terminal exceptions overlap on one retention record.");
 const totalUnits=rows.reduce((n,x)=>n+x.exposureUnits,0),totalDays=rows.reduce((n,x)=>n+x.exposureDays,0);
 const concentration={
  byRecordClass:aggregate(rows.map(x=>({...x,recordClass:x.recordClass})), "recordClass"),
  byOwner:aggregate(rows,"owner"),
  byStatus:aggregate(rows,"status"),
  byRetentionRecord:aggregate(rows,"recordId")
 };
 const thresholds=input.thresholds&&typeof input.thresholds==="object"?input.thresholds:{};
 const checkShare=(groups,threshold,code,label)=>{
  if(threshold===undefined)return;
  if(!nonneg(threshold)||threshold>1){add(issues,"REVIEW","CONCENTRATION_THRESHOLD_INVALID",null,label+" concentration threshold must be between 0 and 1.");return;}
  for(const g of groups){const share=totalUnits>0?g.exposureUnits/totalUnits:0;if(share>threshold)add(issues,"REVIEW",code,g.group,label+" accounts for "+share.toFixed(4)+" of total exposure units, above configured threshold "+threshold+".");}
 };
 checkShare(concentration.byRecordClass,thresholds.maxRecordClassShare,"RECORD_CLASS_CONCENTRATION_HIGH","Record class");
 checkShare(concentration.byOwner,thresholds.maxOwnerShare,"OWNER_CONCENTRATION_HIGH","Owner");
 if(thresholds.maxExposureDays!==undefined){
  if(!nonneg(thresholds.maxExposureDays))add(issues,"REVIEW","EXPOSURE_DAYS_THRESHOLD_INVALID",null,"maxExposureDays must be a finite non-negative number.");
  else for(const row of rows)if(row.exposureDays>thresholds.maxExposureDays)add(issues,"REVIEW","CUMULATIVE_EXPOSURE_DAYS_HIGH",row.id,"Exception exposure duration exceeds configured maximum.");
 }
 if(thresholds.maxExceptionsPerRecord!==undefined){
  if(!Number.isInteger(thresholds.maxExceptionsPerRecord)||thresholds.maxExceptionsPerRecord<1)add(issues,"REVIEW","RECORD_COUNT_THRESHOLD_INVALID",null,"maxExceptionsPerRecord must be a positive integer.");
  else for(const [rid,list] of byRecord)if(list.length>thresholds.maxExceptionsPerRecord)add(issues,"REVIEW","REPEATED_EXCEPTION_COUNT_HIGH",rid,"Concurrent non-terminal exception count exceeds configured maximum.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviews=issues.length-blockers;
 return {schemaVersion:1,phase:412,audit:"evidence-retention-exception-portfolio-concentration-and-cumulative-exposure",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviews?"REVIEW":"PASS",issues,concentration,summary:{records:records.length,exceptions:exceptions.length,activeExceptions:active.length,exposureUnits:totalUnits,cumulativeExposureDays:totalDays,recordClasses:concentration.byRecordClass.length,owners:concentration.byOwner.length,blockers,reviews,thresholdsConfigured:Object.keys(thresholds).length}};
}
function selfTest(){
 const input={records:[{id:"R1",recordClass:"FINANCE"},{id:"R2",recordClass:"HR"}],exceptions:[
  {id:"E1",recordId:"R1",owner:"TeamA",status:"ACTIVE",approvedAt:"2026-12-01",exposureUnits:4},
  {id:"E2",recordId:"R1",owner:"TeamA",status:"ACTIVE",approvedAt:"2026-12-15",exposureUnits:2},
  {id:"E3",recordId:"R2",owner:"TeamB",status:"CLOSED",approvedAt:"2026-11-01",closedAt:"2026-11-10",exposureUnits:1}
 ],thresholds:{maxOwnerShare:0.5,maxExceptionsPerRecord:1}};
 const result=evaluate(input);
 for(const code of ["RECORD_EXCEPTION_CONCURRENCY","OWNER_CONCENTRATION_HIGH","REPEATED_EXCEPTION_COUNT_HIGH"])if(!result.issues.some(x=>x.code===code))throw Error("missing "+code);
 if(result.summary.activeExceptions!==2||result.summary.exceptions!==3)throw Error("incorrect aggregate counts");
 return {status:result.status,assertions:5,exposureDays:result.summary.cumulativeExposureDays};
}
if(process.argv.includes("--self-test"))process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");
else{const args=process.argv.slice(2),i=args.indexOf("--input");if(i<0||!args[i+1]){process.stderr.write("Usage: node phase412-evidence-retention-exception-portfolio-concentration-and-cumulative-exposure-audit.mjs --input register.json [--output report.json] [--self-test]\n");process.exitCode=2;}else{const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8"))),o=args.indexOf("--output"),json=JSON.stringify(report,null,2)+"\n";if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;}}

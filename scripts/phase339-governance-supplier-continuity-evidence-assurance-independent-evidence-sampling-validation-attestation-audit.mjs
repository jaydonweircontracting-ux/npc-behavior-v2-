#!/usr/bin/env node
/** Phase 339: independent supplier assurance evidence sampling and attestation audit. Read-only. */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const has=v=>typeof v==="string"&&v.trim().length>0;
const dt=v=>has(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue);if(!Number.isFinite(now))throw new TypeError("Invalid evaluation date");
 const samples=arr(input?.samples),issues=[],maxAge=Number.isFinite(input?.policy?.attestationMaxAgeDays)?input.policy.attestationMaxAgeDays:365;
 const add=(severity,code,id,message)=>issues.push({severity,code,sampleId:id??null,message});
 if(!Array.isArray(input?.samples))add("BLOCKER","SAMPLE_REGISTER_MISSING",null,"samples must be an array.");
 const ids=new Set();
 for(const [i,x] of samples.entries()){
  if(!x||typeof x!=="object"||Array.isArray(x)){add("BLOCKER","INVALID_SAMPLE",null,"Invalid sample at index "+i);continue;}
  const id=has(x.sampleId)?x.sampleId:null;
  if(!id)add("BLOCKER","SAMPLE_ID_MISSING",null,"sampleId is required.");else if(ids.has(id))add("BLOCKER","DUPLICATE_SAMPLE_ID",id,"sampleId must be unique.");else ids.add(id);
  if(!has(x.supplierId)||!has(x.assuranceDomain))add("REVIEW","SAMPLE_SCOPE_INCOMPLETE",id,"Supplier and assurance domain are required.");
  if(!has(x.samplingMethod)||!Number.isInteger(x.sampleSize)||x.sampleSize<1)add("REVIEW","SAMPLING_DESIGN_INCOMPLETE",id,"Sampling method and positive integer sample size are required.");
  if(!Number.isInteger(x.populationSize)||x.populationSize<1)add("REVIEW","POPULATION_SIZE_MISSING",id,"Positive population size is required.");
  else if(Number.isInteger(x.sampleSize)&&x.sampleSize>x.populationSize)add("BLOCKER","SAMPLE_EXCEEDS_POPULATION",id,"Sample size exceeds declared population.");
  if(!has(x.evidenceSetId))add("REVIEW","EVIDENCE_SET_LINK_MISSING",id,"Evidence set reference is missing.");
  if(!has(x.validator)||x.validator===x.evidencePreparer)add("REVIEW","INDEPENDENT_VALIDATOR_MISSING",id,"A validator distinct from the evidence preparer is required.");
  if(!["pass","fail","qualified"].includes(x.validationOutcome))add("REVIEW","VALIDATION_OUTCOME_MISSING",id,"Validation outcome must be pass, fail, or qualified.");
  if(x.validationOutcome==="fail"&&!has(x.findingId))add("BLOCKER","FAILED_SAMPLE_WITHOUT_FINDING",id,"Failed sample has no linked finding.");
  if(!has(x.validationEvidenceId))add("REVIEW","VALIDATION_EVIDENCE_MISSING",id,"Validation evidence reference is missing.");
  if(!has(x.attestationId)||!has(x.attestedBy))add("REVIEW","ATTESTATION_MISSING",id,"Attestation ID and attesting party are required.");
  const attested=dt(x.attestedAt);if(!attested)add("REVIEW","ATTESTATION_DATE_MISSING",id,"Valid attestedAt date is required.");else if(attested>now)add("REVIEW","ATTESTATION_DATE_FUTURE",id,"Attestation date is in the future.");else if(now-attested>maxAge*86400000)add("REVIEW","ATTESTATION_STALE",id,"Attestation exceeds configured freshness window.");
  if(x.attestationStatus==="revoked")add("BLOCKER","ATTESTATION_REVOKED",id,"Attestation has been revoked.");
  if(x.scopeChanged===true&&x.revalidationCompleted!==true)add("REVIEW","SCOPE_CHANGE_NOT_REVALIDATED",id,"Changed assurance scope has not been revalidated.");
 }
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return{schemaVersion:1,phase:339,audit:"independent-evidence-sampling-validation-attestation",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{samples:samples.length,blockers,reviewItems:issues.length-blockers,attestationMaxAgeDays:maxAge}};
}
function selfTest(){
 const good={samples:[{sampleId:"sm1",supplierId:"sup1",assuranceDomain:"continuity",samplingMethod:"risk-based",sampleSize:2,populationSize:10,evidenceSetId:"ev1",evidencePreparer:"analyst",validator:"independent-reviewer",validationOutcome:"pass",validationEvidenceId:"val1",attestationId:"att1",attestedBy:"supplier-control-owner",attestedAt:"2026-12-01T00:00:00Z",attestationStatus:"active"}]};
 if(evaluate(good).status!=="PASS")throw Error("complete independent sample should PASS");
 const bad=evaluate({samples:[{sampleId:"sm2",supplierId:"sup2",assuranceDomain:"security",samplingMethod:"random",sampleSize:2,populationSize:1,validationOutcome:"fail"}]});
 if(bad.status!=="BLOCKED")throw Error("invalid sample population should BLOCK");
 return{completeSample:"PASS",invalidPopulation:bad.status};
}
function main(argv){if(argv.includes("--self-test")){process.stdout.write(JSON.stringify({selfTest:"PASS",cases:selfTest()},null,2)+"\n");return;}const i=argv.indexOf("--input");if(i<0||!argv[i+1]){process.stderr.write("Usage: node phase339-...mjs --input samples.json [--output report.json]\n");process.exitCode=2;return;}const r=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(r,null,2)+"\n",o=argv.indexOf("--output");if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);if(r.status==="BLOCKED")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)main(process.argv.slice(2));

#!/usr/bin/env node
/**
 * Phase 299 — supplier continuity dependency mapping and recovery-test validation.
 * Read-only local audit; does not mutate registers or execute recovery actions.
 */
import fs from "node:fs";
const arr=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
const date=v=>Number.isFinite(Date.parse(v));
export function evaluate(input){
 const issues=[];const add=(code,severity,path,message)=>issues.push({code,severity,path,message});
 const suppliers=arr(input?.suppliers),dependencies=arr(input?.dependencies),tests=arr(input?.recoveryTests);
 const ids=new Set(suppliers.map(x=>s(x?.id)).filter(Boolean));
 if(!suppliers.length)add("SUPPLIER_REGISTER_EMPTY","REVIEW","suppliers","No supplier inventory supplied.");
 if(!dependencies.length)add("DEPENDENCY_REGISTER_EMPTY","REVIEW","dependencies","No service dependency map supplied.");
 if(!tests.length)add("RECOVERY_VALIDATION_REGISTER_EMPTY","REVIEW","recoveryTests","No recovery-test validation records supplied.");
 const depIds=new Set();
 for(const [i,d] of dependencies.entries()){
  const p=`dependencies[${i}]`,id=s(d?.id);
  if(!id)add("DEPENDENCY_ID_MISSING","BLOCKED",`${p}.id`,"Dependency requires a stable identifier.");
  else if(depIds.has(id))add("DEPENDENCY_ID_DUPLICATE","BLOCKED",`${p}.id`,"Dependency identifiers must be unique.");
  depIds.add(id);
  if(!s(d?.serviceId))add("DEPENDENT_SERVICE_MISSING","REVIEW",`${p}.serviceId`,"Record the internal service or business process relying on this dependency.");
  if(!ids.has(s(d?.supplierId)))add("DEPENDENCY_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Dependency must reference a supplier in the inventory.");
  if(!s(d?.dependencyType))add("DEPENDENCY_TYPE_MISSING","REVIEW",`${p}.dependencyType`,"Classify the dependency (technology, data, facility, people, logistics, fourth party, etc.).");
  if(!s(d?.criticality))add("DEPENDENCY_CRITICALITY_MISSING","REVIEW",`${p}.criticality`,"Record dependency criticality.");
  if(!s(d?.owner))add("DEPENDENCY_OWNER_MISSING","REVIEW",`${p}.owner`,"Assign an accountable dependency owner.");
  if(d?.singlePointOfFailure===true&&!s(d?.mitigation))add("SPOF_WITHOUT_MITIGATION","REVIEW",`${p}.mitigation`,"Document mitigation or explicit risk acceptance for a single point of failure.");
  if(!arr(d?.evidence).some(e=>s(e?.uri)||s(e?.reference)))add("DEPENDENCY_EVIDENCE_MISSING","REVIEW",`${p}.evidence`,"Attach traceable mapping or architecture evidence.");
 }
 const knownDepIds=new Set(depIds);
 for(const [i,t] of tests.entries()){
  const p=`recoveryTests[${i}]`;
  if(!s(t?.id))add("TEST_ID_MISSING","BLOCKED",`${p}.id`,"Recovery test needs a stable identifier.");
  if(!date(t?.testedAt))add("TEST_DATE_INVALID","BLOCKED",`${p}.testedAt`,"Recovery test requires a valid timestamp.");
  if(!s(t?.scenario)||!s(t?.scope)||!s(t?.result))add("TEST_SCOPE_OR_RESULT_MISSING","REVIEW",p,"Record scenario, scope, and result.");
  const linked=arr(t?.dependencyIds);
  if(!linked.length)add("TEST_DEPENDENCIES_UNLINKED","REVIEW",`${p}.dependencyIds`,"Link the dependencies exercised by the recovery test.");
  for(const [j,id] of linked.entries())if(!knownDepIds.has(s(id)))add("TEST_DEPENDENCY_UNRESOLVED","BLOCKED",`${p}.dependencyIds[${j}]`,"Recovery test references an unknown dependency.");
  if(!arr(t?.participants).length)add("TEST_PARTICIPANTS_MISSING","REVIEW",`${p}.participants`,"Record participants and supplier/customer representation.");
  if(!arr(t?.observations).length)add("TEST_OBSERVATIONS_MISSING","REVIEW",`${p}.observations`,"Record observations, limitations, and deviations.");
  if(!arr(t?.evidence).some(e=>s(e?.uri)||s(e?.reference)))add("TEST_EVIDENCE_MISSING","REVIEW",`${p}.evidence`,"Attach logs, results, approvals, or other test evidence references.");
  if(t?.result==="failed"&&!s(t?.actionReference))add("FAILED_TEST_ACTION_MISSING","REVIEW",`${p}.actionReference`,"Failed test must link to corrective action or documented risk acceptance.");
 }
 const graph=new Map();
 for(const d of dependencies){
  const from=s(d?.serviceId),to=s(d?.dependsOnServiceId);
  if(from&&to){if(!graph.has(from))graph.set(from,[]);graph.get(from).push(to);}
 }
 const visiting=new Set(),visited=new Set();
 function visit(node){
  if(visiting.has(node))return true;
  if(visited.has(node))return false;
  visiting.add(node);
  for(const next of graph.get(node)||[])if(visit(next))return true;
  visiting.delete(node);visited.add(node);return false;
 }
 let cycle=false;for(const node of graph.keys())if(visit(node)){cycle=true;break;}
 if(cycle)add("DEPENDENCY_CYCLE_DETECTED","REVIEW","dependencies","Dependency graph contains a cycle; validate directionality and whether it represents a real circular dependency.");
 const blocked=issues.some(x=>x.severity==="BLOCKED"),review=issues.some(x=>x.severity==="REVIEW");
 return {schemaVersion:1,phase:299,readOnly:true,mutated:false,status:blocked?"BLOCKED":review?"REVIEW":"PASS",
  summary:{suppliers:suppliers.length,dependencies:dependencies.length,recoveryTests:tests.length,issueCount:issues.length,
  blockedCount:issues.filter(x=>x.severity==="BLOCKED").length,reviewCount:issues.filter(x=>x.severity==="REVIEW").length},issues};
}
function selfTest(){
 const r=evaluate({suppliers:[{id:"s1"}],dependencies:[{id:"d1",serviceId:"payments",dependsOnServiceId:"identity",supplierId:"s1",dependencyType:"technology",criticality:"high",owner:"ops",singlePointOfFailure:false,evidence:[{reference:"map-1"}]}],
 recoveryTests:[{id:"t1",testedAt:"2026-01-01T00:00:00Z",scenario:"regional outage",scope:"payments",result:"passed",dependencyIds:["d1"],participants:["ops","supplier"],observations:["recovered"],evidence:[{reference:"test-1"}]}]});
 if(r.status!=="PASS"||r.issues.length)throw new Error("Phase 299 self-test failed");
 return {status:"PASS",checks:1};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
 const ip=get("--input"),op=get("--output");
 if(!ip)throw new Error("Usage: node phase299-...mjs --input <register.json> [--output <report.json>] | --self-test");
 const r=evaluate(JSON.parse(fs.readFileSync(ip,"utf8"))),out=JSON.stringify(r,null,2)+"\n";
 if(op)fs.writeFileSync(op,out);else process.stdout.write(out);
 if(r.status==="BLOCKED")process.exitCode=2;else if(r.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));

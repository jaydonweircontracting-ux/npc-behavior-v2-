#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),args=Object.fromEntries(argv.reduce((o,v,i,a)=>{if(v.startsWith('--'))o.push([v.slice(2),a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true]);return o;},[]));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},arr=v=>Array.isArray(v)?v:[],txt=v=>typeof v==='string'&&v.trim().length>0;
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export function evaluate({matrix}){
 const m=obj(matrix),controls=arr(m.controls),tests=arr(m.negativeTests),findings=[],add=(check,pass,detail)=>{if(!pass)findings.push({check,detail});};
 add('matrix_is_versioned_and_read_only',m.schemaVersion===1&&txt(m.matrixId)&&m.readOnlyAttested===true&&m.testsExecuted===false&&m.sourceMutated===false&&m.runtimeMutationPerformed===false,{matrixId:m.matrixId??null});
 add('control_ids_are_unique_and_described',controls.length>0&&controls.every(x=>txt(obj(x).controlId)&&txt(obj(x).description))&&new Set(controls.map(x=>obj(x).controlId)).size===controls.length,{controlCount:controls.length});
 add('negative_test_ids_are_unique',tests.length>0&&tests.every(x=>txt(obj(x).testId))&&new Set(tests.map(x=>obj(x).testId)).size===tests.length,{testCount:tests.length});
 const known=new Set(controls.map(x=>obj(x).controlId));
 const invalid=tests.filter(x=>!arr(obj(x).covers).length||arr(obj(x).covers).some(id=>!known.has(id)));
 add('tests_reference_known_controls',invalid.length===0,{invalidTestIds:invalid.map(x=>obj(x).testId??null)});
 const uncovered=controls.filter(c=>!tests.some(t=>arr(obj(t).covers).includes(obj(c).controlId)));
 add('every_control_has_negative_test_coverage',controls.length>0&&uncovered.length===0,{uncoveredControlIds:uncovered.map(x=>obj(x).controlId)});
 const notBlocking=tests.filter(t=>obj(t).expectedOutcome!=='BLOCKED'||obj(t).observedOutcome!=='BLOCKED'||obj(t).passed!==true);
 add('negative_tests_demonstrate_expected_blocking',tests.length>0&&notBlocking.length===0,{notBlockingTestIds:notBlocking.map(x=>obj(x).testId??null)});
 const noMutation=tests.filter(t=>obj(t).mutatedSource!==false||obj(t).performedWrite!==false||obj(t).sentNotification!==false);
 add('negative_tests_preserve_read_only_boundary',tests.length>0&&noMutation.length===0,{violatingTestIds:noMutation.map(x=>obj(x).testId??null)});
 const duplicateCoverage=tests.filter(t=>arr(obj(t).covers).length!==new Set(arr(obj(t).covers)).size);
 add('test_coverage_lists_have_no_duplicate_controls',duplicateCoverage.length===0,{testIds:duplicateCoverage.map(x=>obj(x).testId??null)});
 const pass=findings.length===0;
 return {schemaVersion:1,status:pass?'GOVERNANCE_AUDIT_COVERAGE_VERIFIED_READ_ONLY':'GOVERNANCE_AUDIT_COVERAGE_BLOCKED',matrixId:m.matrixId??null,controlsChecked:controls.length,negativeTestsChecked:tests.length,findings,summary:{failed:findings.length,uncoveredControls:uncovered.length},authority:{auditOnly:true,testsExecuted:false,sourceMutated:false,productionWritten:false,runtimeMutationAllowed:false}};
}
async function selfTest(){
 const controls=[{controlId:'digest',description:'digest integrity'},{controlId:'freshness',description:'evidence freshness'},{controlId:'read-only',description:'mutation boundary'}];
 const negativeTests=[
 {testId:'N-1',covers:['digest'],expectedOutcome:'BLOCKED',observedOutcome:'BLOCKED',passed:true,mutatedSource:false,performedWrite:false,sentNotification:false},
 {testId:'N-2',covers:['freshness'],expectedOutcome:'BLOCKED',observedOutcome:'BLOCKED',passed:true,mutatedSource:false,performedWrite:false,sentNotification:false},
 {testId:'N-3',covers:['read-only'],expectedOutcome:'BLOCKED',observedOutcome:'BLOCKED',passed:true,mutatedSource:false,performedWrite:false,sentNotification:false}
 ];
 const matrix={schemaVersion:1,matrixId:'COVERAGE-198',readOnlyAttested:true,testsExecuted:false,sourceMutated:false,runtimeMutationPerformed:false,controls,negativeTests};
 const base={matrix},good=evaluate(base);
 const uncovered=evaluate({...base,matrix:{...matrix,negativeTests:negativeTests.slice(0,2)}});
 const duplicate=evaluate({...base,matrix:{...matrix,negativeTests:[...negativeTests,{...negativeTests[0],testId:'N-1'}]}});
 const unknown=evaluate({...base,matrix:{...matrix,negativeTests:[{...negativeTests[0],covers:['missing']},...negativeTests.slice(1)]}});
 const failed=evaluate({...base,matrix:{...matrix,negativeTests:[{...negativeTests[0],observedOutcome:'PASS'},...negativeTests.slice(1)]}});
 const mutated=evaluate({...base,matrix:{...matrix,negativeTests:[{...negativeTests[0],performedWrite:true},...negativeTests.slice(1)]}});
 const pass=good.status==='GOVERNANCE_AUDIT_COVERAGE_VERIFIED_READ_ONLY'&&[uncovered,duplicate,unknown,failed,mutated].every(x=>x.status==='GOVERNANCE_AUDIT_COVERAGE_BLOCKED');
 console.log(JSON.stringify({selfTest:pass?'PASS':'FAIL',valid:good.status,negativeCases:[uncovered,duplicate,unknown,failed,mutated].map(x=>x.status)},null,2));process.exitCode=pass?0:1;
}
async function main(){
 if(args['self-test'])return selfTest();
 if(!args.matrix||!args.out){console.error('Usage: node scripts/phase198-governance-audit-coverage-matrix.mjs --matrix <coverage-matrix.json> --out <report.json>');process.exitCode=2;return;}
 const input=path.resolve(ROOT,String(args.matrix)),out=path.resolve(ROOT,String(args.out));
 if(!inside(ROOT,input)||!inside(ROOT,out))throw new Error('path_outside_repository');
 const report=evaluate({matrix:await read(input)});
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='GOVERNANCE_AUDIT_COVERAGE_VERIFIED_READ_ONLY'?0:2;
}
main().catch(error=>{console.error(JSON.stringify({status:'GOVERNANCE_AUDIT_COVERAGE_BLOCKED',error:String(error?.stack||error)},null,2));process.exitCode=2;});

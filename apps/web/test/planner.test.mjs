import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync}from'node:fs';
import vm from 'node:vm';
import {preparePlanner}from'../scripts/prepare-planner.mjs';
const original=readFileSync(new URL('../resources/planner-original.html',import.meta.url),'utf8').replaceAll('\r\n','\n');
const script=original.split('<script>')[1].split('</script>')[0];
function calculation(list){const prefix=script.slice(0,script.indexOf('/* Darstellung: Bauliste */'));return vm.runInNewContext(prefix+`;S.list=${JSON.stringify(list)};S.choice={};S.raw=[];S.opts.round=true;const result=plan();JSON.stringify({base:[...result.base],steps:result.steps.map(s=>({item:s.c,runs:s.runs,need:s.need,seconds:s.runs*s.r.t}))})`,{localStorage:{getItem:()=>null,setItem:()=>{}}});}
test('The supplied planner data is preserved exactly',()=>{const counts=preparePlanner();assert.deepEqual(counts,{items:192,recipes:164,structures:335,stamp:'02.11.2026'});const generated=readFileSync(new URL('../public/planner/index.html',import.meta.url),'utf8');const originalData=JSON.parse(script.slice(script.indexOf('const DATA = ')+13,script.indexOf('\nconst D = DATA')).trim().replace(/;$/,''));const generatedData=JSON.parse(generated.slice(generated.indexOf('const DATA=')+11,generated.indexOf('\nconst translations=')).trim().replace(/;$/,''));assert.deepEqual(generatedData,originalData);assert.ok(!generated.includes('fonts.googleapis.com'));new vm.Script(generated.split('<script>')[1].split('</script>')[0]);});
test('A simple crafting order shows the original ingredient and time requirements',()=>{const result=JSON.parse(calculation([{t:'i',id:'KnifeFlint',q:3}]));assert.deepEqual(Object.fromEntries(result.base),{ResourceBranches:6,ResourceFlint:3});assert.deepEqual(result.steps,[{item:'KnifeFlint',runs:3,need:3,seconds:45}]);});
test('Shared ingredient demand combines multiple entries without changing their costs',()=>{const result=JSON.parse(calculation([{t:'i',id:'KnifeFlint',q:3},{t:'i',id:'SpearFlint',q:2}]));assert.deepEqual(Object.fromEntries(result.base),{ResourceBranches:12,ResourceFlint:7});assert.equal(result.steps.reduce((sum,s)=>sum+s.seconds,0),75);});

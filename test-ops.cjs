'use strict';
const A=require('node:assert/strict'), G=require('./gcode-info'), C=require('./catalog-view'), W=require('./core');
async function test(){
 A.deepEqual(G.parse('; total filament used [g] = 56\n; estimated printing time (normal mode) = 1h 30m'),{grams:56,seconds:5400,multi:false});
 A.deepEqual(G.parse('; filament used [g] = 15.5, 10.5\n; model printing time: 30m; total estimated time: 39m\n; total filament used [g] = 26'),{grams:null,seconds:2340,multi:true});
 A.deepEqual(G.parse('; total filament used [g] = 56\n; total filament used [g] = 57\n;TIME:90'),{grams:null,seconds:90,multi:false});
 A.deepEqual(G.parse('G0 X10 ; total estimated time: 1h'),{grams:null,seconds:null,multi:false});
 const file=new Blob([';TIME:90\n','G1 X0\n'.repeat(100000),'; total filament used [g] = 56\n']);
 file.name='sample.gcode';A.deepEqual(await G.read(file),{grams:56,seconds:90,multi:false});
 file.name='sample.bgcode';await A.rejects(G.read(file));
 A.equal(C.orderDraft('تست',10,'مشکی',95000,true),null);
 A.equal(C.orderDraft('تست',11,'مشکی',95000,true).amount,1045000);
 A.equal(C.orderDraft('تست',1,'',undefined,false).amount,null);
 A.equal(W.quote(W.fresh(),{spool:'',grams:0,hours:0,extra:56000,retail:200}).wholesale,95000);
 console.log('PASS: G-code metadata, tail reading, no spool weight for multi-material, wholesale threshold, hidden price, same wholesale formula');
}
test().catch(e=>{console.error(e);process.exitCode=1});

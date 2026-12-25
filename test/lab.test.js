const test=require('node:test');
const assert=require('node:assert/strict');
const lab=require('../core');
const {verify}=require('../workers');
const sample=require('../examples/lost.json');
const {model}=lab.project(sample);
test('two serial successes among 20 ordered schedules',()=>{
 const all=lab.explore(model);
 assert.equal(all.total,20n);
 assert.equal(all.histogram.get(2),2n);
 assert.equal(all.histogram.get(1),18n);
 for(const x of [1,2])assert.equal(lab.replay(model,all.witness(x)).state.x,x);
});
test('partial prefix, both loads force failure',()=>{
 const {state}=lab.replay(model,['A:1','B:1']);
 const result=lab.explore(model,state);
 assert.equal(result.total,6n);
 assert.equal(result.histogram.has(2),false);
});
test('atomic result is invariant',()=>{
 const fixed=lab.parse({...sample,source:'A: atomic 1\nB: atomic 1'});
 assert.deepEqual([...lab.explore(fixed).histogram],[[2,2n]]);
});
test('custom three threads and negative increment',()=>{
 const m=lab.parse({...sample,source:'one: atomic 2\ntwo: atomic -3\nthree: load, add 5, store'});
 assert.equal(lab.explore(m).total,20n);
});
test('invalid ordering, duplicates and bad programs fail',()=>{
 for(const steps of [['A:2'],['A:1','A:1'],['X:1'],null])
   assert.throws(()=>lab.project({...sample,steps}));
 for(const source of ['A: add 1\nB: load','A: load\nA: load','A: atomic 1000001\nB: load'])
   assert.throws(()=>lab.parse({...sample,source}));
});
test('ten worker replays of the same lost update',async()=>{
 for(let i=0;i<10;i++)assert.deepEqual(await verify(sample),{steps:6,complete:true,x:1,target:2});
});

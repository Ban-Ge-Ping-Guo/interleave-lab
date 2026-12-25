'use strict';
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {readFileSync}=require('node:fs');
const {project,replay}=require('./core');

if(!isMainThread){
  const mem=new Int32Array(workerData);
  let local=null;
  parentPort.on('message',({kind,arg})=>{
    if(kind==='load')local=Atomics.load(mem,0);
    if(kind==='store')Atomics.store(mem,0,local);
    if(kind==='add')local+=arg;
    if(kind==='atomic')Atomics.add(mem,0,arg);
    parentPort.postMessage({x:Atomics.load(mem,0),local});
  });
}

// Release exactly one checkpoint at a time. Each worker retains its register.
async function verify(input){
  const {model,steps}=project(input);
  const {rows,state}=replay(model,steps);
  const memory=new SharedArrayBuffer(4);
  Atomics.store(new Int32Array(memory),0,model.initial);
  const threads=[];
  try{
    for(const t of model.threads)threads.push(new Worker(__filename,{workerData:memory}));
    for(const {i,op,id,after} of rows){
      const w=threads[i];
      const result=await new Promise((resolve,reject)=>{
        w.once('message',d=>{w.off('error',reject);resolve(d)});
        w.once('error',reject);
        w.postMessage(op);
      });
      if(result.x!==after.x||result.local!==after.local[i])throw Error(id+' mismatch');
    }
    return {steps:steps.length,complete:steps.length===model.size,x:state.x,target:model.target};
  }finally{
    await Promise.all(threads.map(w=>w.terminate()));
  }
}
if(isMainThread&&require.main===module){
  verify(JSON.parse(readFileSync(process.argv[2],'utf8'))).then(console.log).catch(e=>{
    console.error(e.message);process.exitCode=1;
  });
}
module.exports={verify};

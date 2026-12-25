'use strict';
const Lab=(()=>{
  function integer(x){
    if(!Number.isInteger(x)||Math.abs(x)>1000000)throw Error('初值、目标与操作数必须为 ±1,000,000 以内的整数');
    return x;
  }

  function parse({source,initial,target}){
    if(typeof source!=='string'||source.length>3000)throw Error('脚本必须为 3000 字符以内的文本');
    const ids=new Set();
    const threads=source.trim().split(/\r?\n/).map((line,i)=>{
      const m=/^\s*([A-Za-z]\w{0,11})\s*:(.+)$/.exec(line);
      if(!m||ids.has(m[1]))throw Error('第 '+(i+1)+' 行需要唯一线程名和冒号');
      ids.add(m[1]);
      let loaded=false;
      const ops=m[2].split(',').map(raw=>{
        const op=raw.trim();
        if(op==='load')loaded=true;
        if(op==='load'||op==='store'&&loaded)return {kind:op,op};
        const n=/^(add|atomic)\s+(-?\d+)$/.exec(op);
        if(!n||n[1]==='add'&&!loaded)throw Error(m[1]+' 的 '+op+' 无效。add / store 之前应先 load');
        return {kind:n[1],op,arg:integer(Number(n[2]))};
      });
      return {name:m[1],ops};
    });
    const size=threads.reduce((n,t)=>n+t.ops.length,0);
    if(threads.length<2||threads.length>4||size>24)throw Error('需要 2–4 个线程，合计不超过 24 条指令');
    return {source,initial:integer(initial),target:integer(target),threads,size};
  }

  function begin(model){
    return {x:model.initial,pc:model.threads.map(()=>0),local:model.threads.map(()=>null)};
  }
  function advance(model,state,i){
    const t=model.threads[i],op=t.ops[state.pc[i]];
    const next={x:state.x,pc:state.pc.slice(),local:state.local.slice()};
    next.pc[i]++;
    switch(op.kind){
      case 'load': next.local[i]=state.x;break;
      case 'add': next.local[i]+=op.arg;break;
      case 'store': next.x=state.local[i];break;
      case 'atomic': next.x+=op.arg;break;
    }
    return next;
  }
  function moves(model,state){
    return model.threads.flatMap((t,i)=>{
      const k=state.pc[i];
      return k<t.ops.length?[{id:t.name+':'+(k+1),i,op:t.ops[k]}]:[];
    });
  }
  function replay(model,steps){
    if(!Array.isArray(steps)||steps.length>model.size)throw Error('步骤格式或长度无效');
    const rows=[];
    let state=begin(model);
    for(const id of steps){
      const move=moves(model,state).find(m=>m.id===id);
      if(!move)throw Error('第 '+(rows.length+1)+' 步不满足线程内顺序');
      const next=advance(model,state,move.i);
      rows.push({...move,before:state,after:next});
      state=next;
    }
    return {rows,state};
  }

  // Cache counts, not prefixes. Distinct schedules can lead to the same state.
  function explore(model,from=begin(model)){
    const cache=new Map();
    let entries=0;
    function visit(state){
      const key=JSON.stringify(state);
      if(cache.has(key))return cache.get(key);
      if(cache.size>=50000)throw Error('超过 50,000 个状态，缩短程序后再试。未返回部分计数');
      const histogram=new Map();
      cache.set(key,histogram);
      const choices=moves(model,state);
      if(!choices.length)histogram.set(state.x,1n);
      for(const m of choices){
        const sub=visit(advance(model,state,m.i));
        for(const [x,count] of sub)histogram.set(x,(histogram.get(x)||0n)+count);
      }
      entries+=histogram.size;
      if(entries>180000)throw Error('结果分支过多，请缩短程序');
      return histogram;
    }
    const histogram=visit(from);
    function witness(x){
      if(!histogram.has(x))throw Error('目标不可达');
      const steps=[];
      let s=from;
      while(true){
        const move=moves(model,s).find(m=>visit(advance(model,s,m.i)).has(x));
        if(!move)return steps;
        steps.push(move.id);
        s=advance(model,s,move.i);
      }
    }
    const total=[...histogram.values()].reduce((x,y)=>x+y,0n);
    return {histogram,total,witness,states:cache.size};
  }

  function project(input){
    if(input?.format!=='interleave/v1')throw Error('请导入 interleave/v1 文件');
    const model=parse(input);
    replay(model,input.steps);
    return {model,steps:input.steps.slice()};
  }
  return {parse,begin,replay,explore,moves,project};
})();
if(typeof module!=='undefined')module.exports=Lab;

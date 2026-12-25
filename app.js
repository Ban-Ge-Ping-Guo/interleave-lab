'use strict';
const colors=['#86e3bf','#b0baff','#f9c37e','#ef9bc2'];
const sample='A: load, add 1, store\nB: load, add 1, store';
let model,steps,all,timer;
function stop(){
  clearInterval(timer);
  timer=null;
  $('play').textContent='回放';
}
function install(input){
  const next=Lab.project(input);
  const result=Lab.explore(next.model);
  stop();
  model=next.model;steps=next.steps;all=result;
  $('code').value=model.source;
  $('init').value=model.initial;$('target').value=model.target;
  $('draft').textContent='';
  $('total').textContent=String(all.total);
  $('bad').textContent=String(all.total-(all.histogram.get(model.target)||0n));
  $('states').textContent=all.states+' 个状态';
  $('distribution').replaceChildren();
  for(const [x,count] of [...all.histogram].sort((a,b)=>a[0]-b[0])){
    const btn=el('button','x = '+x+'　 ·　'+count+' 条　↗',x===model.target?'':'warn');
    const bar=el('i','');bar.style.width=Number(count*10000n/all.total)/100+'%';btn.append(bar);
    btn.onclick=()=>jump(all.witness(x));
    $('distribution').append(btn);
  }
  render();
}
function jump(path){
  stop();steps=path;render();
}
function render(){
  const {state,rows}=Lab.replay(model,steps);
  $('x').textContent=state.x;
  $('step').textContent=steps.length+' / '+model.size;
  $('lanes').replaceChildren();
  model.threads.forEach(({name,ops},i)=>{
    const lane=el('section','','lane');
    lane.style.setProperty('--tint',colors[i]);
    const header=el('div','','line');
    header.append(el('h3','线程 '+name),el('small','r = '+(state.local[i]??'—')));
    lane.append(header);
    ops.forEach(({op},k)=>{
      const done=k<state.pc[i],active=k===state.pc[i];
      const b=el('button','',done?'done':'');
      b.append(el('span',(k+1)+'  '+op),el('span',active?'▶':done?'✓':'·'));
      b.disabled=!active;b.onclick=()=>jump([...steps,name+':'+(k+1)]);
      lane.append(b);
    });
    $('lanes').append(lane);
  });
  const future=Lab.explore(model,state);
  const failure=[...future.histogram.keys()].find(x=>x!==model.target);
  const ok=future.histogram.get(model.target)||0n;
  $('future').textContent=steps.length===model.size?
    (ok?'达到目标值 ':'终值偏离目标 ')+model.target:
    '剩余 '+future.total+' 条路径，'+ok+' 条可达目标 '+model.target;
  $('future').className=ok?'':'warn';
  $('counter').disabled=failure===undefined||steps.length===model.size;
  $('counter').onclick=()=>jump([...steps,...future.witness(failure)]);
  $('back').disabled=!steps.length;
  $('play').disabled=!steps.length&&!timer;
  $('trail').replaceChildren();
  $('rows').replaceChildren();
  if(!rows.length)$('trail').append(el('p','点击任一亮起的指令，或从终值列表选择一次排程。'));
  rows.forEach(({id,i,op,before,after},j)=>{
    const chip=el('span',id);chip.style.background=colors[i];$('trail').append(chip);
    const tr=el('tr',''),idx=el('td',''),button=el('button',String(j+1));
    button.onclick=()=>jump(steps.slice(0,j+1));
    idx.append(button);
    tr.append(idx,el('td',id),el('td',op.op),el('td',(before.local[i]??'—')+' → '+after.local[i]),el('td',before.x+' → '+after.x));
    $('rows').append(tr);
  });
}
function reset(source){
  run(()=>install({format:'interleave/v1',source,initial:0,target:2,steps:[]}));
}
$('reset').onclick=()=>jump([]);
$('back').onclick=()=>jump(steps.slice(0,-1));
$('play').onclick=()=>{
  if(timer){stop();render();return}
  const path=steps.slice();steps=[];
  $('play').textContent='暂停并接管';
  timer=setInterval(()=>{
    steps.push(path[steps.length]);
    if(steps.length===path.length)stop();
    render();
  },480);
  render();
};
for(const id of ['code','init','target'])$(id).oninput=()=>$('draft').textContent='草稿尚未应用';
$('apply').onclick=()=>run(()=>install({format:'interleave/v1',source:$('code').value,initial:$('init').valueAsNumber,target:$('target').valueAsNumber,steps:[]}));
$('broken').onclick=()=>reset(sample);
$('atomic').onclick=()=>reset('A: atomic 1\nB: atomic 1');
$('open').onclick=()=>$('file').click();
onFile('file',100000,text=>install(JSON.parse(text)));
$('export').onclick=()=>run(()=>{
  if($('draft').textContent)throw Error('请先应用脚本，避免导出旧结果');
  const {initial,target,source}=model;
  save('replay.json',JSON.stringify({format:'interleave/v1',source,initial,target,steps},null,2));
});
reset(sample);

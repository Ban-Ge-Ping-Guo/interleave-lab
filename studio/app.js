const colors=['#6fddff','#ffab60','#ffe47a','#80cace'], presets=['A: load, add 1, store\nB: load, add 1, store','A: atomic 1\nB: atomic 1','A: load, add 2, store\nB: atomic 1\nC: atomic -1'];
let m,steps=[],future=[],report,state,timer,nodePaths=[];
begin('交错实验室','INTERLEAVE LAB',
 '<select id="preset" aria-label="程序样例"><option>分步加一</option><option>原子加一</option><option>三个线程</option><option disabled>自定程序</option></select>'+btn('edit','编写程序')+btn('load','导入回放')+btn('save','导出回放 ↓'),
 '<main><section><div class="bar"><div><h1 id="heading"></h1><p id="caption"></p></div><div class="row" id="key"></div></div><div id="tree"></div><button id="magnify">放大细看　＋</button><div class="bar"><small id="help">点圆点跳到那一步，点末端序列回放。亮线为可继续的分支。</small><span class="mono" id="hover"></span></div></section><aside><div class="bar" id="stats"></div><div id="ops"></div><div id="message" aria-live="polite"></div><div id="outcomes"></div></aside></main><footer><div class="row">'+btn('start','归零')+btn('back','← 后退')+btn('next','前进 →')+btn('play','▶ 回放')+'</div><div class="row" id="trace"></div><small id="count"></small></footer>',
 svg(40,30,line('M1 6 C20 6 20 24 39 24',colors[0],5)+line('M1 24 C20 24 20 6 39 6',colors[1],5)))
function install(model,seq=[],i=3){let r=Lab.explore(model);clearInterval(timer);timer=null;m=model;steps=seq;future=[];report=r;$('preset').selectedIndex=i;draw()}
function sample(i){install(Lab.parse({source:presets[i],initial:0,target:2}),[],i)}
$('preset').onchange=e=>sample(e.target.selectedIndex)
const starts=(a,b)=>a.length>=b.length&&b.every((id,i)=>id===a[i]);
function tree(){
 let total=report.total,root=total>32n?steps:[],depth=0,leaves=1,front=[root],truncated=false;
 while(depth+root.length<m.size){
  let expand=front.flatMap(p=>Lab.moves(m,Lab.replay(m,p).state).map(a=>p.concat(a.id)));
  if(expand.length>32||depth===9){truncated=true;break}
  front=expand;leaves=expand.length;depth++;
 }
 let W=960,H=Math.max(530,leaves*25+70),X=j=>38+(depth?j*730/depth:0),str='',end='',links='',nodes='',idx=0;
 nodePaths=[];
 for(let i=0;i<=depth;i++)str+=line('M'+X(i)+' 36V'+(H-16),'#2a3a4d',1,'stroke-dasharray="2 6"')+txt(X(i),23,i+root.length||'开始','#8298af',15)
 function branch(p,j=0){
  let s=Lab.replay(m,p).state,children=j===depth?[]:Lab.moves(m,s),x=X(j),first=idx,from=starts(steps,p),to=starts(p,steps),live=from||to;
  let list=children.map(a=>({...a,y:branch(p.concat(a.id),j+1)}))
  if(!list.length)idx++;
  let y=43+(H-55)*(first+idx)/2/leaves,id=nodePaths.push(p)-1;
  for(let a of list){
   let X2=X(j+1),mid=(x+X2)/2,col=colors[a.i],d='M'+x+' '+y+'C'+mid+' '+y+' '+mid+' '+a.y+' '+X2+' '+a.y,walk=from&&steps[p.length]===a.id,lit=walk||to;
   links+='<g opacity="'+(lit?1:.16)+'">'+(lit?line(d,col,walk?16:8,'opacity=".06"'):'')+line(d,col,walk?4:1.8)+(lit?line(d,'#fff',2,'class="current" stroke-linecap="round"'):'')+'</g>'
  }
  let cc=p.length?colors[m.threads.findIndex(t=>t.name===p.at(-1).split(':')[0])]:'#eefaff';
  let title='第 '+p.length+' 步 · x = '+s.x+' · 寄存器 '+s.local.map(n=>n??'—').join(' / ');
  if(!list.length){
   let label=truncated?'展开分支':p.length<11&&m.threads.every(t=>t.name.length===1)?p.map(v=>v[0]).join(''):'回放 '+p.length+' 步';
   end+=group((truncated?'jump':'watch')+'|'+id,title,'<g opacity="'+(live?1:.44)+'"><rect x="'+(x+13)+'" y="'+(y-12)+'" width="172" height="24" fill="transparent"/>'+txt(x+20,y+5,label,'#b0c6db',15,'start')+txt(x+179,y+5,(truncated?'x ':'')+s.x,s.x===m.target?colors[0]:colors[1],16,'end')+'</g>')
  }
  nodes+=group('jump|'+id,title,(from&&to?dot(x,y,16,cc+'26',cc):'')+dot(x,y,from&&to?7.5:from?5:3.6,from?'white':'#0b121b',cc,1.6)+dot(x,y,12,'transparent'))
  return y
 }
 branch(root)
 put('tree',svg(W,H,str+links+nodes+end))
 set('heading',truncated?'接下来的 '+depth+' 步':(root.length?'当前分支 · ':'')+leaves+' 种执行顺序')
 set('caption',truncated?'大程序逐层展开，末列是此步共享值。右侧计数涵盖所有后续路径。':'每条线执行一条指令，末列为最终共享值。蓝色数值表示命中目标。')
 set('help',truncated?'点圆点定位，点末列继续展开分支。':'点圆点跳到那一步，点末端序列回放。亮线为可继续的分支。')
 set('hover',report.states+' 个不同状态')
}
function label(op){return ({load:'读取 x',add:'本地加 '+op.arg,store:'写回 x',atomic:'原子加 '+op.arg})[op.kind]}
function draw(){
 const r=Lab.replay(m,steps);state=r.state;const here=steps.length?Lab.explore(m,state):report,hits=here.histogram.get(m.target)||0n,last=r.rows.at(-1);
 put('stats','<div><small>共享值 x</small><div id="num">'+state.x+'</div></div><div><em>'+hits+' / '+here.total+'</em><p>种后续顺序得到 '+m.target+'</p></div>')
 put('key',m.threads.map((t,i)=>'<span style="color:'+colors[i]+'">● '+t.name+'</span>').join('　'))
 put('ops',m.threads.map((t,i)=>{
  let pc=state.pc[i],op=t.ops[pc];return '<div class="thread" style="--c:'+colors[i]+'"><div class="bar"><b>'+t.name+'</b><span>寄存器　'+(state.local[i]??'—')+'</span>'+btn('go|'+i,op?'▸ '+label(op):'已结束','',!op)+'</div><div class="code">'+t.ops.map((a,j)=>'<span class="'+(j===pc?'here':j<pc?'done':'')+'">'+a.op+'</span>').join(' › ')+'</div></div>'
 }).join(''))
 let cause=last?m.threads[last.i].name+' '+label(last.op)+'，'+(last.op.kind==='store'||last.op.kind==='atomic'?'共享值从 '+last.before.x+' 变成 '+state.x:'寄存器为 '+state.local[last.i]+'，共享值不变')+'。':$('preset').selectedIndex===0?'两边各加一，为什么会只剩 1？先让 A 和 B 分别读取 x。':'点右侧指令单步推进，尝试不同线程执行顺序。'
 if(!hits)cause+=' 当前路径已无法得到 '+m.target+'。'
 if(steps.length===m.size&&hits)cause+=' 已达目标。'
 set('message',cause)
 put('outcomes','<small>从当前状态补全到终点</small><div class="row">'+[...here.histogram].map(([x,n])=>btn('fill|'+x,'▶　x = '+x+'　·　'+n+' 条',x===m.target?'on':'',steps.length===m.size)).join('')+'</div>')
 put('trace',arr(m.size,i=>{let a=steps[i]||future[i-steps.length];return a?btn('step|'+(i+1),a,'mono '+(steps[i]?'reached':'')):'<small>'+String(i+1).padStart(2,'0')+'</small>'}))
 set('count',steps.length+' / '+m.size+' 步')
 for(let k of ['back','start','next','play']){let b=document.querySelector('[data-do="'+k+'"]');b.disabled=k==='next'?!future.length:k==='play'?!steps.length&&!future.length:!steps.length;if(k==='play')b.textContent=timer?'Ⅱ 暂停':'▶ 回放'}
 tree()
}
function seek(p){let old=steps.concat(future);future=starts(old,p)?old.slice(p.length):[];steps=p}
function play(q,from=[]){if(!q.length)return;steps=from;future=q;timer=setInterval(()=>{steps.push(future.shift());if(!future.length){clearInterval(timer);timer=null}draw()},570);draw()}
function run(k,v){
 let playing=!!timer;clearInterval(timer);timer=null;
 if(k==='edit'){draw();return edit('编辑线程',m.source,'2–4 个线程，合计最多 24 步。load 读入寄存器，add n 加到寄存器，store 写回，atomic n 直接改变共享值。',source=>install(Lab.parse({source,initial:$('init').valueAsNumber,target:$('goal').valueAsNumber})),'<div class="row">初值 <input type="number" id="init" value="'+m.initial+'">目标 <input type="number" id="goal" value="'+m.target+'"></div>','应用并重新枚举')}
 if(k==='load'){draw();return edit('导入回放','','选择或粘贴 interleave/v1 的 JSON 记录。',s=>{let p=Lab.project(JSON.parse(s));install(p.model,p.steps)})}
 if(k==='save')save('trace.json',JSON.stringify({format:'interleave/v1',initial:m.initial,target:m.target,source:m.source,steps},null,2))
 if(k==='jump')seek(nodePaths[v])
 if(k==='watch'&&nodePaths[v].length)return play(nodePaths[v].slice())
 if(k==='step')seek(steps.concat(future).slice(0,+v))
 if(k==='start')seek([])
 if(k==='back')seek(steps.slice(0,-1))
 if(k==='next'&&future.length)steps.push(future.shift())
 if(k==='play'&&!playing)return play(steps.concat(future))
 if(k==='fill')return play(Lab.explore(m,state).witness(+v),steps.slice())
 if(k==='go'){let a=Lab.moves(m,state).find(x=>x.i===+v);if(a)seek(steps.concat(a.id))}
 draw()
}
act(run);sample(0)
$('tree').onpointerover=e=>{let t=e.target.closest('g[data-do]');set('hover',t?t.querySelector('title').textContent:report.states+' 个不同状态')}
$('tree').onpointerleave=()=>set('hover',report.states+' 个不同状态')
addEventListener('keydown',e=>{if($('modal').open||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT')return;if(e.key==='ArrowLeft')run('back');else if(e.key==='ArrowRight')run('next');else if(/^[a-d]$/i.test(e.key))run('go',e.key.toUpperCase().charCodeAt(0)-65)})
const canvasPanel=$('magnify').previousElementSibling;
$('magnify').onclick=()=>{
 let expanded=canvasPanel.classList.toggle('expanded')
 $('magnify').textContent=expanded?'适应窗口　−':'放大细看　＋'
}

const $ = (id) => document.getElementById(id);
const state = {initial: null, scenario: null, pricing: null, result: null, baseline: null, playing: false, progress: 0, lastFrame: 0, request: 0, positions: null};
const fieldIds = ['visitors','actions','duration','cache','retry','responseKb','uploadKb','cpuMs','memoryGb'];
const nodeNames = ['visitors','hosting','cache','ai'];
const edgePairs = [['visitors','hosting'],['hosting','cache'],['cache','ai']];
const meterNames = {hostingRequests:'Hosting requests',transferBytes:'Data transfer',aiOperations:'AI operations',cpuSeconds:'Active CPU time',provisionedGbSeconds:'Provisioned memory'};
const meterSymbols = {hostingRequests:'▣',transferBytes:'↗',aiOperations:'✳',cpuSeconds:'◉',provisionedGbSeconds:'◫'};
const inputNames = {visitors:'Visitors',actionsPerVisitor:'Actions per visitor',cacheHitRate:'Cache hit rate',retryRate:'AI retry rate',responseBytes:'Response size',uploadBytes:'Upload size',cpuMilliseconds:'Active CPU per action',provisionedGbSeconds:'Provisioned memory time',openingHostingRequests:'Earlier hosting requests',openingTransferBytes:'Earlier transfer',openingAiOperations:'Earlier AI operations',openingCpuSeconds:'Earlier CPU time',openingProvisionedGbSeconds:'Earlier memory time',seed:'Simulation seed'};
const formatNumber = (n) => Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const formatMoney = (n, compact=false) => '$' + Number(n).toLocaleString('en-US',{minimumFractionDigits:compact?2:2,maximumFractionDigits:compact?2:6});
const escapeHtml = (v) => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone = (v) => structuredClone(v);

function setStatus(message, error=false){$('status').textContent=message;$('status').classList.toggle('error',error)}
function readControls(){
  const s=state.scenario;
  const values={durationSeconds:Number($('duration').value),visitors:Number($('visitors').value),actionsPerVisitor:Number($('actions').value),cacheHitRate:Number($('cache').value)/100,retryRate:Number($('retry').value)/100,responseBytes:Number($('responseKb').value)*1000,uploadBytes:Number($('uploadKb').value)*1000,cpuMilliseconds:Number($('cpuMs').value),provisionedGbSeconds:Number($('memoryGb').value)};
  for(const [key,value] of Object.entries(values)) s[key].value=value;
  updateLabels();
}
function writeControls(){
  const s=state.scenario;
  $('duration').value=s.durationSeconds.value;$('visitors').value=s.visitors.value;$('actions').value=s.actionsPerVisitor.value;
  $('cache').value=s.cacheHitRate.value*100;$('retry').value=s.retryRate.value*100;
  $('responseKb').value=s.responseBytes.value/1000;$('uploadKb').value=s.uploadBytes.value/1000;
  $('cpuMs').value=s.cpuMilliseconds.value;$('memoryGb').value=s.provisionedGbSeconds.value;
  updateLabels();
}
function updateLabels(){
  $('visitorsValue').textContent=formatNumber($('visitors').value);
  $('cacheValue').textContent=$('cache').value+'%';$('retryValue').textContent=$('retry').value+'%';
  const seconds=Number($('duration').value);const label=seconds===900?'15 minutes':seconds===3600?'1 hour':seconds===21600?'6 hours':'1 day';
  $('statWindow').textContent=label;$('durationLabel').textContent=label.toUpperCase();$('chartEnd').textContent='AFTER '+label.toUpperCase();
}
function validateControls(){
  for(const id of fieldIds){const el=$(id);if(el.type==='number' && (!el.checkValidity() || !Number.isFinite(el.valueAsNumber)))return `Check ${el.closest('label').querySelector('span').textContent.toLowerCase()}.`;}
  if(state.scenario.visitors.value*state.scenario.actionsPerVisitor.value>100000)return 'This run exceeds 100,000 actions. Lower visitors or actions.';
  return null;
}
async function run(){
  if(!state.scenario)return;
  readControls();const problem=validateControls();if(problem){setStatus(problem,true);return;}
  const token=++state.request;$('runBtn').disabled=true;setStatus('Calculating this scenario…');
  try{
    const response=await fetch('/v1/simulate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenario:state.scenario,pricing:state.pricing})});
    const data=await response.json();if(token!==state.request)return;
    if(!response.ok)throw new Error(data.issues?.[0]?.message||data.message||'Simulation failed.');
    state.result=data;state.progress=0;state.playing=false;renderResult();renderPlayback();setStatus(`Run ready · ${formatNumber(data.counters.actions)} actions modeled`);
  }catch(error){if(token===state.request)setStatus(error.message||'Could not connect to the simulator.',true)}
  finally{if(token===state.request)$('runBtn').disabled=false}
}
let debounce;
function scheduleRun(){readControls();clearTimeout(debounce);debounce=setTimeout(run,450);setStatus('Inputs changed · updating estimate…')}
function inputIndex(){const s=state.result.scenario;const all=[s.durationSeconds,s.visitors,s.actionsPerVisitor,s.cacheHitRate,s.retryRate,s.responseBytes,s.uploadBytes,s.cpuMilliseconds,s.provisionedGbSeconds,...Object.values(s.openingUsage),{id:'seed',value:s.seed,unit:'seed',source:{kind:'user',explanation:'Reproduces the same random choices'}}];return Object.fromEntries(all.map(x=>[x.id,x]));}
function readableInput(x){return x.unit==='fraction'?`${Math.round(x.value*100)}%`:x.unit==='bytes/action'?`${formatNumber(x.value/1000)} KB / action`:`${formatNumber(x.value)} ${x.unit}`}
function renderResult(){
  const r=state.result;if(!r)return;
  $('totalAmount').textContent=formatMoney(r.bill.modeledSubtotal,true);
  $('totalSubtext').textContent=`${r.pricing.billingPeriod} · ${r.pricing.provider} · fictional sample rates`;
  $('statAi').textContent=formatNumber(r.usage.aiOperations);$('statCache').textContent=formatNumber(r.counters.cacheHits);
  $('coverageText').textContent=`Excludes ${r.bill.coverage.excluded.join(', ').toLowerCase()}. This is a modeled subtotal.`;
  const inputs=inputIndex();
  $('billLines').innerHTML=r.bill.lines.map(line=>{
    const assumptions=line.inputIds.map(id=>{const x=inputs[id];return x?`<dt>${escapeHtml(inputNames[id]||id)}</dt><dd>${escapeHtml(readableInput(x))} · ${escapeHtml(x.source.kind)}</dd>`:''}).join('');
    return `<details class="bill-line"><summary><span class="line-icon">${meterSymbols[line.meter]||'•'}</span><span class="line-main"><strong>${escapeHtml(meterNames[line.meter]||line.meter)}</strong><small>${escapeHtml(formatNumber(line.quantity))} ${escapeHtml(line.unit)}</small></span><span class="line-cost">${escapeHtml(formatMoney(line.netCharge))}</span><svg><use href="#i-chevron"></use></svg></summary><div class="line-detail"><dl><dt>Opening period usage</dt><dd>${escapeHtml(formatNumber(line.openingQuantity))}</dd><dt>Included in plan</dt><dd>${escapeHtml(formatNumber(line.includedQuantity))}</dd><dt>Allowance left</dt><dd>${escapeHtml(formatNumber(line.remainingAllowance))}</dd><dt>Billable usage</dt><dd>${escapeHtml(formatNumber(line.billableQuantity))}</dd><dt>Rate per ${escapeHtml(line.unit)}</dt><dd>$${escapeHtml(line.ratePerUnit)}</dd><dt>Credit allocated</dt><dd>−${escapeHtml(formatMoney(line.allocatedCredit))}</dd></dl><div class="formula">${escapeHtml(formatNumber(line.billableQuantity))} × $${escapeHtml(line.ratePerUnit)} = ${escapeHtml(formatMoney(line.grossCharge))} gross</div><div class="source">${escapeHtml(line.source.kind.toUpperCase())} · ${escapeHtml(line.source.explanation)}</div><dl>${assumptions}</dl></div></details>`;
  }).join('');
  drawChart();updateAtProgress();renderComparison();
}
function renderComparison(){
  const el=$('comparison');if(!state.baseline||!state.result){el.hidden=true;return}
  const a=Number(state.baseline.bill.modeledSubtotal),b=Number(state.result.bill.modeledSubtotal),delta=b-a;
  el.hidden=false;el.innerHTML=`Baseline <strong>${formatMoney(a,true)}</strong> · Current <strong>${formatMoney(b,true)}</strong><br>Difference <strong>${delta>=0?'+':'−'}${formatMoney(Math.abs(delta),true)}</strong> under these inputs.`;
}
function clock(seconds){const s=Math.floor(seconds);if(s>=3600)return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s%3600/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function updateAtProgress(){
  const r=state.result;if(!r)return;
  const idx=Math.max(0,Math.min(59,Math.ceil(state.progress*60)-1));const point=state.progress===0?null:r.timeline.series[idx];
  const actions=Number(point?.usage.hostingRequests||0);
  $('nodeVisitors').textContent=formatNumber(Math.ceil(actions/Math.max(1,r.scenario.actionsPerVisitor.value)));
  $('nodeHosting').textContent=formatNumber(actions);
  $('nodeCache').textContent=formatNumber(point?.cacheHits||0);
  $('nodeAi').textContent=formatNumber(point?.usage.aiOperations||0);
  $('chartCurrent').textContent=formatMoney(point?.modeledSubtotal||0,true);
  $('canvasTime').textContent=`${clock(state.progress*r.scenario.durationSeconds.value)} / ${clock(r.scenario.durationSeconds.value)}`;
  $('scrubber').value=Math.round(state.progress*1000);$('scrubber').style.background=`linear-gradient(90deg,#c7aa80 ${state.progress*100}%,#465047 ${state.progress*100}%)`;
  $('chartCursor').setAttribute('x1',String(state.progress*800));$('chartCursor').setAttribute('x2',String(state.progress*800));
  renderParticles();
}
function drawChart(){
  const series=state.result.timeline.series,values=series.map(x=>Number(x.modeledSubtotal));const max=Math.max(...values,0.01);
  const pts=[0,...values].map((v,i)=>[i/60*800,96-v/max*76]);
  const d=pts.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  $('chartLine').setAttribute('d',d);$('chartFill').setAttribute('d',`${d} L800 100 L0 100 Z`);
}
function renderPlayback(){const icon=$('playBtn').querySelector('use');icon.setAttribute('href',state.playing?'#i-pause':'#i-play');$('playBtn').setAttribute('aria-label',state.playing?'Pause simulation':'Play simulation');$('playbackLabel').textContent=state.playing?'PLAYING':'PAUSED';}
function tick(now){if(state.playing&&state.result){const delta=state.lastFrame?Math.min(100,now-state.lastFrame):0;state.progress=Math.min(1,state.progress+delta/18000*Number($('speed').value));updateAtProgress();if(state.progress>=1){state.playing=false;renderPlayback()}}state.lastFrame=now;requestAnimationFrame(tick)}

function defaultPositions(){const box=$('canvasWrap'),w=box.clientWidth,h=box.clientHeight,small=w<560;
  if(small)return {visitors:{x:14,y:70},hosting:{x:w-149,y:70},cache:{x:14,y:h-180},ai:{x:w-149,y:h-180}};
  const nodeWidth=document.querySelector('[data-node="hosting"]').offsetWidth;
  const visitorX=Math.max(28,w*.055),middleX=Math.max(visitorX+nodeWidth+25,w*.36-80),aiX=Math.max(middleX+nodeWidth+25,w-nodeWidth-45);
  return {visitors:{x:visitorX,y:h*.46-72},hosting:{x:middleX,y:h*.19},cache:{x:middleX,y:h*.61},ai:{x:aiX,y:h*.46-72}};
}
function constrain(name,pos){const el=document.querySelector(`[data-node="${name}"]`),box=$('canvasWrap');return {x:Math.max(8,Math.min(box.clientWidth-el.offsetWidth-8,pos.x)),y:Math.max(45,Math.min(box.clientHeight-el.offsetHeight-45,pos.y))}}
function positionNodes(reset=false){
  const saved=!reset&&localStorage.getItem('launchbill-node-layout');let positions=defaultPositions();
  if(saved){try{const parsed=JSON.parse(saved);for(const name of nodeNames)if(parsed[name])positions[name]={x:parsed[name].x*$('canvasWrap').clientWidth,y:parsed[name].y*$('canvasWrap').clientHeight}}catch{}}
  for(const name of nodeNames){const pos=constrain(name,positions[name]);const el=document.querySelector(`[data-node="${name}"]`);el.style.left=pos.x+'px';el.style.top=pos.y+'px'}
  if(reset)localStorage.removeItem('launchbill-node-layout');drawConnections();renderParticles();
}
function savePositions(){const box=$('canvasWrap'),positions={};for(const name of nodeNames){const el=document.querySelector(`[data-node="${name}"]`);positions[name]={x:parseFloat(el.style.left)/box.clientWidth,y:parseFloat(el.style.top)/box.clientHeight}}localStorage.setItem('launchbill-node-layout',JSON.stringify(positions))}
function nodeRect(name){const el=document.querySelector(`[data-node="${name}"]`),box=$('canvasWrap').getBoundingClientRect(),r=el.getBoundingClientRect();return {x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height}}
function pathFor(from,to){const a=nodeRect(from),b=nodeRect(to),ac={x:a.x+a.w/2,y:a.y+a.h/2},bc={x:b.x+b.w/2,y:b.y+b.h/2};let x1,y1,x2,y2,c1x,c1y,c2x,c2y;
  if(Math.abs(ac.x-bc.x)>Math.abs(ac.y-bc.y)*.8){const sign=ac.x<bc.x?1:-1;x1=ac.x+sign*a.w/2;y1=ac.y;x2=bc.x-sign*b.w/2;y2=bc.y;c1x=x1+sign*Math.max(36,Math.abs(x2-x1)*.45);c1y=y1;c2x=x2-sign*Math.max(36,Math.abs(x2-x1)*.45);c2y=y2}
  else{const sign=ac.y<bc.y?1:-1;x1=ac.x;y1=ac.y+sign*a.h/2;x2=bc.x;y2=bc.y-sign*b.h/2;c1x=x1;c1y=y1+sign*Math.max(36,Math.abs(y2-y1)*.45);c2x=x2;c2y=y2-sign*Math.max(36,Math.abs(y2-y1)*.45)}
  return `M${x1} ${y1} C${c1x} ${c1y} ${c2x} ${c2y} ${x2} ${y2}`;
}
const svgEl=(tag,attrs)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,val] of Object.entries(attrs))el.setAttribute(key,val);return el};
function drawConnections(){const group=$('connectionPaths');group.replaceChildren();for(const [from,to] of edgePairs){const d=pathFor(from,to);group.append(svgEl('path',{d,class:'connection-glow'}),svgEl('path',{d,class:'connection-path',id:`edge-${from}-${to}`}))}}
function renderParticles(){const group=$('particles');group.replaceChildren();const r=state.result;if(!r||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const time=state.progress*r.scenario.durationSeconds.value*1000,trail=Math.max(1000,r.scenario.durationSeconds.value*1000*.05);let count=0;
  for(const e of r.timeline.events){if(e.atMs>time||time-e.atMs>trail||count>=24)continue;const path=$(`edge-${e.from}-${e.to}`);if(!path)continue;const p=path.getPointAtLength(path.getTotalLength()*Math.min(1,(time-e.atMs)/trail));const color=e.event==='cache-hit'?'#94b39a':e.to==='ai'?'#d6b284':'#d0d7c9';group.append(svgEl('circle',{cx:p.x,cy:p.y,r:e.event==='cache-hit'?'4':'3.5',fill:color,class:'particle',style:`color:${color}`}));count++}
}
function enableDragging(){for(const name of nodeNames){const el=document.querySelector(`[data-node="${name}"]`);let start;
  el.addEventListener('pointerdown',e=>{if(e.button!==0)return;start={x:e.clientX,y:e.clientY,left:parseFloat(el.style.left),top:parseFloat(el.style.top)};el.setPointerCapture(e.pointerId);el.classList.add('dragging');e.preventDefault()});
  el.addEventListener('pointermove',e=>{if(!start)return;const p=constrain(name,{x:start.left+e.clientX-start.x,y:start.top+e.clientY-start.y});el.style.left=p.x+'px';el.style.top=p.y+'px';drawConnections();renderParticles()});
  const stop=()=>{if(!start)return;start=null;el.classList.remove('dragging');savePositions()};el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop);
  el.addEventListener('keydown',e=>{const step=e.shiftKey?20:5,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];if(!delta)return;e.preventDefault();const p=constrain(name,{x:parseFloat(el.style.left)+delta[0],y:parseFloat(el.style.top)+delta[1]});el.style.left=p.x+'px';el.style.top=p.y+'px';drawConnections();savePositions()});
}}
async function init(){
  for(const id of fieldIds)$(id).addEventListener('input',scheduleRun);
  $('runBtn').addEventListener('click',()=>{clearTimeout(debounce);run()});
  $('resetBtn').addEventListener('click',()=>{if(!state.initial)return;state.scenario=clone(state.initial.scenario);state.pricing=clone(state.initial.pricing);state.baseline=null;writeControls();run()});
  $('exportBtn').addEventListener('click',()=>{if(!state.result)return;const blob=new Blob([JSON.stringify(state.result,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`launchbill-${state.result.scenario.id}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
  $('pinBtn').addEventListener('click',()=>{if(!state.result)return;state.baseline=clone(state.result);$('pinBtn').textContent='Update baseline';renderComparison()});
  $('coverageBtn').addEventListener('click',()=>$('coverageDialog').showModal());
  $('playBtn').addEventListener('click',()=>{if(!state.result)return;if(state.progress>=1)state.progress=0;state.playing=!state.playing;renderPlayback()});
  $('restartBtn').addEventListener('click',()=>{state.playing=false;state.progress=0;renderPlayback();updateAtProgress()});
  $('scrubber').addEventListener('input',e=>{state.progress=Number(e.target.value)/1000;updateAtProgress()});
  $('centerBtn').addEventListener('click',()=>positionNodes(true));
  enableDragging();positionNodes();new ResizeObserver(()=>positionNodes()).observe($('canvasWrap'));requestAnimationFrame(tick);
  try{const response=await fetch('/v1/presets/ai-launch');if(!response.ok)throw new Error('Could not load the starting scenario.');state.initial=await response.json();state.scenario=clone(state.initial.scenario);state.pricing=clone(state.initial.pricing);writeControls();await run()}
  catch(error){setStatus(error.message||'Could not load the scenario.',true)}
}
init();

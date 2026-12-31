'use strict'
const $=s=>document.querySelector(s), work=$('#work'), side=$('#side'), board=$('#board'), video=$('video')
const tabs=['Live inspection','3D explorer','Health check','Simulation lab','Reports','Board library','Schematic','Diagnostics','Repair guide']
const symbols=['camera','box','activity','flask-conical','file-text','layers','workflow','search','wrench']
const descriptions=['Real-time board inspection with manual targets and guided measurements.','Rotate the reference board and inspect power rails. Illustrative geometry only.','Review recorded power rails for the selected source.','Explore an ideal RC divider and its step response.','Local readings from all boards and sources.','Choose the board on your workbench.','Functional power diagram • Verify wiring against the manufacturer drawing.','Compare saved checks against a ±5% demonstration window.','Review the latest result before repeating your test.']
let page=0,stream,target,source='Demo',last,stamp=0,port,reader,angle=28,tilt=34
const historyLog=(()=>{try{const x=JSON.parse(localStorage.obLog||'[]');return Array.isArray(x)?x.filter(y=>y&&Object.keys(Bench.boards).includes(y.board)&&['Demo','Manual','USB'].includes(y.source)&&Number.isFinite(y.volts)&&Number.isFinite(y.expected)&&['Within range','Outside range'].includes(y.result)&&Number.isFinite(Date.parse(y.time))):[]}catch{return []}})()
const profile=()=>Bench.boards[board.value]?.map(x=>x.v)||[3.3]
let step=0
const rail=()=>profile()[step]
const note=t=>$('#notice').textContent=t+' · '
const latest=v=>historyLog.find(x=>x.board===board.value&&x.expected===v&&x.source===source)
const fmt=v=>Number.isFinite(v)?v.toFixed(2)+' V':'—'
const box=(title,body)=>'<div class="box"><h3>'+title+'</h3>'+body+'</div>'
const metric=(k,v)=>'<div class="metric">'+k+'<b>'+v+'</b></div>'
const go=i=>{page=i;render()}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icons[el.dataset.icon])
function theme(mode){
 document.body.className=mode
 localStorage.obTheme=mode
 $('#theme').innerHTML=icons[mode==='dark'?'sun':'moon']
}
theme(localStorage.obTheme==='dark'?'dark':'light')
$('#theme').onclick=()=>theme(document.body.className==='dark'?'light':'dark')
$('#log').onclick=()=>go(4)
board.onchange=()=>{step=0;target=null;render()}
$('#source').onchange=e=>{source=e.target.value;render()}
for(const i of [5,2,0,1,6,3,7,8,4]){
 const el=document.createElement('button')
 el.title=tabs[i];el.setAttribute('aria-label',tabs[i])
 el.innerHTML=icons[symbols[i]]+'<span>'+tabs[i]+'</span>'
 el.onclick=()=>go(i);el.dataset.page=i
 $('nav').append(el)
}
function render(){
 side.oninput=null
 if(page!==0&&stream)stopCamera()
 $('#notice').textContent=''
 document.querySelectorAll('nav button').forEach(b=>b.className=+b.dataset.page===page?'active':'')
 $('#heading').innerHTML=icons[symbols[page]]+'<div><h2>'+(['Live AR Inspection','3D PCB Explorer'][page]||tabs[page])+'</h2><p>'+descriptions[page]+'</p></div>'
 work.innerHTML=side.innerHTML=$('#meters').innerHTML=''
 if(page===3)return simulatorV2()
 if(page===4)return reports()
 if(page===5){
  work.innerHTML=box('Supported profiles',Array.from(board.options,(o,i)=>'<article>'+o.text+'<button data-board="'+i+'">'+(i===board.selectedIndex?'Open current':'Select board')+'</button></article>').join(''))
  document.querySelectorAll('[data-board]').forEach(b=>b.onclick=()=>{board.selectedIndex=+b.dataset.board;step=0;target=null;go(0)})
  side.innerHTML=box('Current profile',board.value+'<p>Test rails · '+profile().map(fmt).join(' / ')+'</p>')
  return
 }
 const pick='<select aria-label="Power rail" id="rail">'+profile().map((v,i)=>'<option '+(i===step?'selected':'')+'>'+v+' V rail</option>').join('')+'</select>'
 if(page===0||page===1){
  work.innerHTML='<div class="stage '+(page?'explore':'')+'"><canvas></canvas><span class="tag">'+(page?'Drag to rotate':stream?'Camera on':'Illustration · Camera off')+'</span><button class="expand" title="Fullscreen">'+icons.maximize+'</button></div>'
  $('.expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('.stage').requestFullscreen?.()
 }
 if(page===1){
  side.innerHTML=box(icons.info+' Inspector','Selection<br>'+pick+metric('Type','Power')+metric('Expected',fmt(rail()))+metric('Last saved',fmt(latest(rail())?.volts))+'<p>'+source+' readings only</p>')+
  box('View controls','<label>Rotate<input id=yaw type=range min=-180 max=180 value='+angle+'></label><label>Tilt<input id=pitch type=range min=0 max=75 value='+tilt+'></label><button id=reset>'+icons['rotate-ccw']+' Reset view</button>')
  $('#yaw').oninput=e=>angle=+e.target.value
  $('#pitch').oninput=e=>tilt=+e.target.value
  $('#reset').onclick=()=>{angle=28;tilt=34;render()}
  const c=$('canvas')
  c.onpointerdown=e=>c.setPointerCapture(e.pointerId)
  c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId)){
   angle=(angle+e.movementX+540)%360-180;tilt=Math.max(0,Math.min(75,tilt-e.movementY))
   $('#yaw').value=angle;$('#pitch').value=tilt
  }}
 }else if(page===0){
  work.insertAdjacentHTML('beforeend','<div class=tools><button id=cam>'+icons.camera+(stream?'Stop camera':'Start camera')+'</button><button id=clear>Clear target</button><label><input id=red type=checkbox>Track red marker</label></div>')
  $('#cam').onclick=async()=>{if(stream)stopCamera();else await startCamera();if($('.tag'))$('.tag').textContent=stream?'Camera on · Click a verified pad':'Illustration · Camera off';if($('#cam'))$('#cam').innerHTML=icons.camera+(stream?'Stop camera':'Start camera')}
  $('#clear').onclick=()=>target=null
  const steps=['Confirm board revision','Inspect for visible damage','Check regulator output','Review recorded readings','Open test report']
  side.innerHTML=box(icons['clipboard-check']+' Guided test','<progress max=5 value='+ (1+profile().filter(v=>latest(v)).length) +'></progress>'+steps.map((x,i)=>'<button class="step '+(i===2?'picked':'')+'">'+icons[i===2?'circle-dot':'circle']+x+'</button>').join(''))+
   box('Check regulator output',(profile().length>1?pick:'')+'<p>Confirm the '+rail()+' V rail label and ground reference on your board.</p>'+metric('Expected',fmt(rail()))+'<div class="metric">Measured<output>—</output></div>'+
   (source==='USB'?'<button id=usb>'+(port?'Disconnect':'Connect ESP32')+'</button>':source==='Manual'?'<input id=manual type=number placeholder=Volts step=.01 aria-label=Volts>':'<label>Simulate low voltage<input id=fault type=checkbox></label>')+
   '<button class=primary id=save>'+icons.camera+' Capture reading</button><p id=result></p>')
  document.querySelectorAll('.step').forEach((b,i)=>b.onclick=()=>i===1?note('Inspect for burns, loose connectors and damaged pads before testing'):go([5,0,0,7,4][i]))
  if($('#usb'))$('#usb').onclick=()=>port?reader?.cancel():connect()
  $('#save').onclick=record
  $('#meters').innerHTML='<h3>'+icons.activity+(source==='Demo'?'Demo readings':'Measurement summary')+'</h3><div class=tiles>'+[rail()+' V rail','Lower limit','Upper limit','Last saved'].map((n,i)=>'<div class=tile>'+n+'<b>'+fmt([undefined,rail()*.95,rail()*1.05,latest(rail())?.volts][i])+'</b></div>').join('')+'</div>'
 }else{
  const bad=profile().some(v=>latest(v)?.result==='Outside range'); const done=profile().filter(v=>latest(v)).length
  work.innerHTML=box(board.value,page===6?'<div class="row">USB input → Power regulation → '+profile().map(fmt).join(' / ')+'</div><p>Concept only. Common return · GND</p>':profile().map(v=>'<article>'+fmt(v)+' rail<b>'+fmt(latest(v)?.volts)+'</b>'+(latest(v)?.result||'Untested')+'</article>').join(''))
  side.innerHTML=box(source+' · Test coverage',pick+metric('Rails recorded',done+' / '+profile().length)+metric('Status',bad?'Investigate':done===profile().length?'Rails checked':'Incomplete')+'<p>'+Bench.diagnose(latest(rail())?.volts,rail())+'</p><button id=open class=primary>Open live inspection</button>'); if(page===7||page===8){work.innerHTML+=box(page===7?'Diagnostic hypotheses':'Safe repair workflow',Bench.boards[board.value].map(p=>'<article><b>'+p.id+' · '+p.description+'</b><p>'+Bench.diagnose(latest(p.v)?.volts,p.v)+'</p></article>').join('')+(page===8?'<p>Power off before continuity checks or soldering. Confirm the fault with independent measurements, then repeat the original test after repair. Do not replace parts based on a voltage check alone.</p>':''))}
  $('#open').onclick=()=>go(0)
 }
 if($('#rail'))$('#rail').onchange=e=>{step=e.target.selectedIndex;target=null;render()}
}
function reading(){
 if(source==='USB')return performance.now()-stamp<1200?last:undefined
 if(source==='Demo')return +(rail()*($('#fault').checked?.62:.997)).toFixed(3)
 return $('#manual').valueAsNumber
}
function record(){
 let volts=reading()
 if(!Number.isFinite(volts)||volts<0||volts>6)return note('Enter a valid reading or reconnect')
 const result=Bench.classify(volts,rail())
 historyLog.unshift({time:new Date().toISOString(),board:board.value,source,expected:rail(),volts,result})
 localStorage.obLog=JSON.stringify(historyLog)
 render()
 $('#result').textContent=result+' · '+volts+' V. '+(result==='Within range'?'Saved. Continue with functional testing.':'Verify the meter and supply, then retest. Cause unconfirmed.')
}
async function connect(){
 let p
 try{
  p=await navigator.serial.requestPort()
  await p.open({baudRate:115200})
  reader=p.readable.getReader();port=p;render()
  const decoder=new TextDecoder()
  let buffer=''
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   buffer+=decoder.decode(value,{stream:true})
   const lines=buffer.split('\n')
   buffer=lines.pop().slice(-256)
   for(const line of lines){
    try{
     const v=JSON.parse(line).volts
     if(Number.isFinite(v)){last=v;stamp=performance.now()}
    }catch{}
   }
  }
 }catch{note('USB unavailable. Use desktop Chrome and check port access')}
 finally{
  if(port===p){reader.releaseLock();port=null;last=undefined;render()}
  if(p)await p.close().catch(()=>{})
 }
}
function reports(){
 work.innerHTML+=historyLog.map(x=>'<article><b>'+x.board+' · '+x.source+'</b><br>'+x.volts+' V / '+x.expected+' V　'+x.result+'<p>'+new Date(x.time).toLocaleString()+'</p></article>').join('')||'<p>No checks yet. Record one in Live bench.</p>'
 side.innerHTML='<small>LOCAL HISTORY</small><output>'+historyLog.length+'</output><button id=export>Export JSON</button>'
 $('#export').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(historyLog,null,2)],{type:'application/json'}))
  a.download='overbench.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
}
async function startCamera(){
 stopCamera()
 try{
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
  video.srcObject=stream;await video.play();note('Camera on')
 }catch{stopCamera();note('Check camera permission and localhost')}
}
function stopCamera(){
 stream?.getTracks().forEach(t=>t.stop());stream=null;target=null;video.srcObject=null;note('Camera off')
}
function draw(c){
 const W=c.clientWidth,H=c.clientHeight
 if(!W||!H)return
 const g=c.getContext('2d',{willReadFrequently:true})
 if(stream&&video.readyState>=2&&!page){
  c.dataset.frame='';if(c.width!==800||c.height!==480){c.width=800;c.height=480}
  g.setTransform(1,0,0,1,0,0)
  const k=Math.min(W/video.videoWidth,H/video.videoHeight)
  const w=k*video.videoWidth*800/W,h=k*video.videoHeight*480/H
  g.fillStyle='#141820';g.fillRect(0,0,800,480)
 g.drawImage(video,(800-w)/2,(480-h)/2,w,h)
 c.onclick=e=>target=[800*e.offsetX/c.clientWidth,480*e.offsetY/c.clientHeight]
 function ring(x,y,color,label){
  g.strokeStyle=color;g.lineWidth=3;g.beginPath();g.arc(x,y,16,0,7);g.stroke()
  g.fillStyle=color;g.font='bold 18px monospace';g.fillText(label,Math.min(x+20,665),Math.max(22,y))
 }
 if($('#red').checked){
  const d=g.getImageData(0,0,800,480).data
  let x=0,y=0,n=0
  for(let i=0;i<d.length;i+=16)if(d[i]>150&&d[i]>1.7*d[i+1]&&d[i]>1.7*d[i+2]){x+=i/4%800;y+=Math.floor(i/3200);n++}
  if(n>10)ring(x/n,y/n,'#ff8877','Marker')
 }
 if(target)ring(...target,'#51ffde',rail()+' V')
 return
 }
 c.onclick=null
 const state=[W,H,page,board.value,angle,tilt].join()
 if(c.dataset.frame===state)return
 c.dataset.frame=state;c.width=W*2;c.height=H*2
 g.scale(2,2);g.translate(W/2,H/2)
 const a=page?angle*Math.PI/180:0,t=page?tilt*Math.PI/180:0
 const width=[208,298,157][board.selectedIndex],l=width/2
 const scale=Math.min((W-42)/(width*Math.abs(Math.cos(a))+404*Math.abs(Math.sin(a))),(H-50)/((404*Math.abs(Math.cos(a))+width*Math.abs(Math.sin(a)))*Math.cos(t)+45))
 g.scale(scale,scale)
 function rect(x,y,w,h,r,color){
  g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
 }
 function metal(x,y,w,h){
  let grad=g.createLinearGradient(x,y,x+w,y+h)
  ;['#999b98','#f6f4e9','#b0ada8','#dddcd7'].forEach((v,i)=>grad.addColorStop(i/3,v))
  rect(x,y+3,w,h,3,'#101419');rect(x,y,w,h,3,grad)
 }
 function dot(x,y,r,color){rect(x-r,y-r,r*2,r*2,r,color)}
 function label(x,y,s,size=8,color='white'){
  g.fillStyle=color;g.font='bold '+size+'px monospace';g.textAlign='center';g.fillText(s,x,y)
 }
 g.save();g.scale(1,Math.cos(t));g.rotate(a)
 g.shadowBlur=45;g.shadowOffsetY=27;g.shadowColor='#0d162c80'
 rect(-l,-200,width,400,16,'#151e21');g.restore()
 for(let z=10;z>=0;z--){
  g.save();g.translate(0,z*Math.sin(t));g.scale(1,Math.cos(t));g.rotate(a)
  rect(-l,-200,width,400,16,z?'#12191b':['#124439','#096c88','#18427e'][board.selectedIndex])
  if(z)g.restore()
 }
 for(let s of [-1,1]){
  for(let i=0;i<15;i++){
   let y=i*22-154,x=s*(l-12)
   g.strokeStyle='#ffffff20';g.beginPath();g.moveTo(x,y);g.lineTo(x*.66,y);g.lineTo(0,y-34);g.stroke()
   dot(x,y,6,'#d5b576');dot(x,y,4,'#16191d')
   label(s*(l-26),y+2,String(i+1),6)
  }
  for(let y of [-183,183]){dot(s*(l-16),y,10,'#cca96f');dot(s*(l-16),y,7,'#252624')}
 }
 if(!board.selectedIndex){
  rect(-57,-201,114,211,4,'#1c1d21')
  for(let i=0;i<8;i++)rect(-49+i*13,-197,7,32,1,'#303034')
  for(let i=0;i<14;i++)for(let x of [-61,54])metal(x,-148+i*11,7,5)
  metal(-55,-159,110,151)
  label(0,-94,'ESP32',19,'#343536');label(0,-77,'ESP-WROOM-32',10,'#464544');label(0,-37,'CE   ◉',15,'#464544')
 }else{
  label(0,-133,board.selectedIndex===1?'UNO R3':'STM32',18)
  rect(-37,-99,74,74,4,'#191b21')
 }
 for(let i=0;i<16;i++){
  let x=(i%4-1.5)*21,y=23+Math.floor(i/4)*17
  metal(x-6,y,12,7);rect(x-4,y,8,7,0,i%3?'#373736':'#c29048')
 }
 for(let i=0;i<8;i++)metal(-23,98+i*5,46,2)
 rect(-18,93,36,45,2,'#181a20')
 g.shadowColor='red';g.shadowBlur=20;dot(-36,119,6,'#ff3428');dot(-36,119,3,'#fff');g.shadowBlur=0
 for(let x of [-43,43]){metal(x-11,158,22,23);dot(x,169,8,'#191b22')}
 metal(-25,167,50,37);rect(-20,189,40,10,3,'#292c30')
 g.restore()
 if(!page){
  g.rotate(-.43);g.translate(l-22,84)
  g.strokeStyle='#4dff99';g.lineWidth=3
  for(let r of [14,22]){g.beginPath();g.arc(0,0,r,0,7);g.stroke()}
  metal(0,-3,93,6)
  const grad=g.createLinearGradient(0,-16,0,16)
  ;['#951919','#f85550','#b31b1b','#780e11'].forEach((v,i)=>grad.addColorStop(i/3,v))
  rect(82,-16,800,32,9,grad)
 }
}
function simulator(){
 side.innerHTML='<small>VOLTAGE DIVIDER + CAPACITOR</small>'+['Input V','R1 kΩ','R2 kΩ','C µF'].map((x,i)=>'<p><label>'+x+'　<input type=number step=any value='+[5,10,20,10][i]+'></label></p>').join('')+'<output></output>'
 work.innerHTML+='<p>Vin → R1 → Vout → (R2 ∥ C) → GND</p><canvas width=800 height=420></canvas><p id=detail></p>'
 side.oninput=()=>{
  const [v,a,b,c]=Array.from(side.querySelectorAll('input'),e=>e.valueAsNumber)
  const g=$('canvas').getContext('2d')
  g.clearRect(0,0,800,420)
  $('#detail').textContent=''
  if(![v,a,b,c].every(x=>x>0&&x<=1e6))return $('output').textContent='Check inputs'
  const out=v*b/(a+b),tau=a*b*c/(a+b)
  $('output').textContent=out.toFixed(3)+' V'
  $('#detail').textContent='Ideal step response · τ = '+tau.toFixed(2)+' ms · Initially discharged'
  g.font='18px monospace';g.fillStyle='#cadbe6';g.strokeStyle='#58e3cc';g.lineWidth=3
  g.fillText(out.toFixed(3)+' V',25,32)
  for(let i=0;i<=5;i++)g.fillText((tau*i).toFixed(1)+' ms',32+i*130,390)
  g.beginPath()
  for(let i=0;i<=650;i++)g.lineTo(40+i,50+300*Math.exp(-i/130))
  g.stroke()
 }
 side.oninput()
}
function simulatorV2(){
 side.innerHTML='<small>IDEAL CIRCUIT MODEL</small><label>Topology<select id=topology><option value=divider>Loaded RC divider</option><option value=series>Series resistors</option><option value=rc>RC low-pass</option></select></label>'+['Input V','R1 kΩ','R2 kΩ','C µF'].map((x,i)=>'<p><label>'+x+' <input type=number step=any value='+[5,10,20,10][i]+'></label></p>').join('')+'<output></output>';
 work.innerHTML='<div class=box><h3 id=diagram></h3><canvas width=800 height=420 style="width:100%;height:auto"></canvas><p id=detail></p></div>';
 side.oninput=()=>{
 const k=$('#topology').value, values=Array.from(side.querySelectorAll('input'),e=>e.valueAsNumber),g=$('canvas').getContext('2d');
 g.clearRect(0,0,800,420);
 $('#diagram').textContent={divider:'Vin → R1 → Vout → (R2 ∥ C) → GND',series:'Vin → R2 → Vout → R1 → GND',rc:'Vin → R1 → Vout → C → GND'}[k];
 try{const q=Bench.simulate(k,...values);$('output').textContent=fmt(q.volts);$('#detail').textContent='Current '+q.current.toFixed(3)+' mA'+(q.tau===null?' · DC steady state':' · Time constant '+q.tau.toFixed(2)+' ms · Initially discharged');
 g.strokeStyle='#159b89';g.lineWidth=3;g.beginPath();for(let i=0;i<=650;i++){const y=q.tau===null?1:1-Math.exp(-i/130);g.lineTo(50+i,350-290*y)}g.stroke();g.fillStyle='#159b89';g.font='17px monospace';g.fillText(fmt(q.volts),50,35);g.fillText(q.tau===null?'DC':(5*q.tau).toFixed(2)+' ms',600,390);
 }catch{$('output').textContent='Invalid inputs';$('#detail').textContent='Use positive R and C values, and input from 0–60 V (simulation only).'}
 };side.oninput();
}
render()
setInterval(()=>{
 if(page<2)draw($('canvas'))
 if(page===0){
  const v=reading()
  $('output').textContent=$('.tile b').textContent=fmt(v)
 }
},80)

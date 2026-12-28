'use strict'
const $=s=>document.querySelector(s), work=$('#work'), side=$('#side'), board=$('#board'), video=$('video')
const tabs=['Live bench','3D board','Health check','Simulator','Reports']
let page=0, stream, target, source='Manual', last, stamp=0, port, reader, angle=25, tilt=48
const historyLog=JSON.parse(localStorage.obLog||'[]')
const profile=()=>board.selectedIndex===1?[5,3.3]:[3.3]
let step=0
const rail=()=>profile()[step]
const note=t=>$('#notice').textContent=t+' · '
document.body.className=localStorage.obTheme||''
$('#theme').onclick=()=>localStorage.obTheme=document.body.classList.toggle('light')?'light':''
board.onchange=()=>{step=0;target=null;render()}
tabs.forEach((t,i)=>{
 const el=document.createElement('button')
 el.textContent=t
 el.onclick=()=>{page=i;render()}
 $('nav').append(el)
})
function render(){
 side.oninput=null; if(page!==0&&stream)stopCamera()
 document.querySelectorAll('nav button').forEach((el,i)=>el.className=i===page?'active':'')
 work.innerHTML='<small>0'+(page+1)+' / '+board.value.toUpperCase()+'</small><h2>'+tabs[page]+'</h2>'
 side.innerHTML=''
 if(page===0){
  work.innerHTML+='<canvas width=800 height=480></canvas><div class=row><button class=primary id=cam>Start camera</button><button id=stop>Stop</button><button id=clear>Clear target</button><label><input type=checkbox id=red> Track red marker</label></div><p>Use a fixed overhead camera. Click the verified test pad to mark it. Reset after moving the board. Red tracking estimates the marker centre, not electrical contact.</p>'
  $('#cam').onclick=startCamera
  $('#stop').onclick=stopCamera
  $('#clear').onclick=()=>target=null
 }else if(page===1){
  work.innerHTML+='<canvas width=800 height=480></canvas>'
  side.innerHTML='<small>REFERENCE MODEL</small><h2>'+board.value+'</h2><p>Approximate component layout. Never use this model as a pin map.</p>Rotate <input aria-label=Rotate id=yaw type=range min=-180 max=180 value='+angle+'><br>Tilt <input aria-label=Tilt id=pitch type=range min=0 max=80 value='+tilt+'>'
  $('#yaw').oninput=e=>angle=+e.target.value
  $('#pitch').oninput=e=>tilt=+e.target.value
  return
 }else if(page===2){
  work.innerHTML+='<p>Check the board revision and inspect for damage first. Only record verified rail measurements. A rail check cannot confirm firmware or GPIO health.</p>'+profile().map((v,i)=>{
   const r=historyLog.find(x=>x.board===board.value&&x.expected===v&&x.source===source)
   return '<article><button data-step='+i+'>'+v+' V rail</button>　'+(r?r.volts+' V · '+r.result:'Untested')+'</article>'
  }).join('')+'<p>Showing the latest saved check per rail for '+source+'.</p>'
  document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{step=+b.dataset.step;target=null;render()})
 }else if(page===3)return simulator()
 else return reports()
 side.innerHTML='<small>MEASUREMENT SOURCE</small><h3><select aria-label=Source id=source><option>Manual</option><option>USB</option><option>Demo</option></select></h3>'+
 (source==='USB'?'<button id=usb>'+(port?'Disconnect':'Connect ESP32')+'</button>':source==='Manual'?'<input id=manual type=number placeholder=Volts step=.01 aria-label=Volts>':'<label><input id=fault type=checkbox> Simulate low voltage</label>')+
 '<output>— V</output><article><b>Target · '+rail()+' V</b><p>Reference GND · ±5% demo tolerance. Confirm labels on your board before probing.</p><button class=primary id=save>Record check</button></article><p id=result></p>'
 $('#source').value=source
 $('#source').onchange=e=>{source=e.target.value;render()}
 if($('#usb'))$('#usb').onclick=()=>port?reader?.cancel():connect()
 $('#save').onclick=record
}
function reading(){
 if(source==='USB')return performance.now()-stamp<1200?last:undefined
 if(source==='Demo')return +(rail()*($('#fault').checked?.62:.997)).toFixed(3)
 return $('#manual').valueAsNumber
}
function record(){
 let volts=reading()
 if(!Number.isFinite(volts)||volts<0||volts>6)return note('Enter a valid reading or reconnect')
 const result=Math.abs(volts-rail())<=rail()*.05+1e-9?'Within range':'Outside range'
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
 const g=c.getContext('2d',{willReadFrequently:true})
 g.fillStyle='#0a1420';g.fillRect(0,0,800,480)
 g.strokeStyle='#1a2938'
 for(let i=0;i<800;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,480);g.moveTo(0,i);g.lineTo(800,i);g.stroke()}
 if(page===1||!stream||video.readyState<2){
  model(g)
  if(!page){g.fillStyle='white';g.font='18px monospace';g.fillText('REFERENCE ONLY / CAMERA OFF',24,40)}
  return
 }
 const k=Math.min(800/video.videoWidth,480/video.videoHeight)
 const w=k*video.videoWidth,h=k*video.videoHeight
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
}
function model(g){
 const id=board.selectedIndex,L=[440,400,505][id],W=[220,300,168][id]
 const a=(page?angle:0)*Math.PI/180,t=(page?tilt:0)*Math.PI/180
 const faces=[]
 function project([x,y,z]){
  let u=x*Math.sin(a)+y*Math.cos(a)
  return [400+x*Math.cos(a)-y*Math.sin(a),250+u*Math.cos(t)-z*Math.sin(t),u*Math.sin(t)+z*Math.cos(t)]
 }
 function block(x,y,z,l,w,h,color){
  const pts=Array.from({length:8},(_,i)=>project([x+(i&1?l:-l)/2,y+(i&2?w:-w)/2,z+(i&4?h:0)]))
  for(const f of [[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]){
   const p=f.map(i=>pts[i])
   faces.push({p,color:f[0]===4?color:'#223848',depth:p.reduce((s,v)=>s+v[2],0)+(z===0?-5000:0)})
  }
 }
 block(0,0,0,L,W,9,['#12645b','#147d9a','#245bad'][id])
 for(let s of [-1,1])for(let x=-L/2+20;x<L/2-10;x+=22){
  block(x,s*(W/2-17),9,20,21,14,'#17212e')
  block(x,s*(W/2-17),23,9,9,7,'#edc077')
 }
 block(-L/2,0,9,66,69,31,'#b4c3cf')
 block(58,0,9,id===1?180:114,id===1?60:91,17,id?'#162431':'#b5c2cc')
 block(-105,0,9,44,46,12,'#202531')
 for(let x=-75;x<0;x+=19)for(let s of [-1,1])block(x,36*s,9,11,21,9,'#ddbb86')
 faces.sort((a,b)=>a.depth-b.depth).forEach(({p,color})=>{
  g.beginPath();p.forEach(([x,y])=>g.lineTo(x,y));g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#091827';g.lineWidth=1;g.stroke()
 })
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
render()
setInterval(()=>{
 if($('canvas')&&page<2)draw($('canvas'))
 if(page<3){const v=reading();$('output').textContent=Number.isFinite(v)?v.toFixed(3)+' V':'— V'}
},80)

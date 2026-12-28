const icons={},dummy=()=>({setAttribute(){},dataset:{}})
const assert=require('assert'),localStorage={},el={value:'ESP32',selectedIndex:0,append(){},insertAdjacentHTML(){}}
const outEl={},document={querySelector:s=>s==='output'?outEl:el,createElement:dummy,querySelectorAll:()=>[],body:{}}
eval(require('fs').readFileSync('app.js','utf8').split('\nrender()\n')[0]+`
source='Demo';el.checked=true;record();assert.equal(historyLog[0].result,'Outside range')
source='Manual';el.valueAsNumber=3.3;record();assert.equal(historyLog[0].result,'Within range')
source='USB';stamp=-2000;last=3;assert.equal(reading(),undefined)
el.querySelectorAll=()=>[5,10,20,10].map(valueAsNumber=>({valueAsNumber}))
el.getContext=()=>new Proxy({},{get:()=>()=>{}})
simulator();assert.equal(outEl.textContent,'3.333 V')
console.log('passed')`)

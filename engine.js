'use strict';
const Bench=(()=>{
const boards={
'ESP32 DevKit V1':[{id:'3V3',v:3.3,description:'Regulated logic supply'},{id:'5V',v:5,description:'USB supply (USB powered only)'}],
'Arduino Uno R3':[{id:'5V',v:5,description:'Regulated supply'},{id:'3V3',v:3.3,description:'Auxiliary supply'}],
'STM32 Blue Pill':[{id:'3V3',v:3.3,description:'Logic supply'},{id:'5V',v:5,description:'5 V input (when supplied)'}]};
function classify(v,expected){if(!Number.isFinite(v)||v<0||v>6||!Number.isFinite(expected)||expected<=0)return 'Invalid';return Math.abs(v-expected)<=expected*.05+1e-9?'Within range':'Outside range'}
function diagnose(v,e){const s=classify(v,e);return s==='Invalid'?'No valid measurement.':s==='Within range'?'Rail within example tolerance. Verify boot and I/O separately.':v<e*.95?'Low rail: verify supply, ground and meter. With power removed, check for downstream short before suspecting regulator.':'High rail: stop testing, disconnect power and check supply and regulator specification.'}
function simulate(kind,v,r1,r2,c){if(![v,r1,r2,c].every(Number.isFinite)||v<0||v>60||r1<=0||r2<=0||c<=0)throw Error('Invalid values');if(kind==='divider')return {volts:v*r2/(r1+r2),current:v/(r1+r2),tau:r1*r2*c/(r1+r2)};if(kind==='series')return {volts:v*r1/(r1+r2),current:v/(r1+r2),tau:null};if(kind==='rc')return {volts:v,current:v/r1,tau:r1*c};throw Error('Unknown topology')}
return {boards,classify,diagnose,simulate};
})();
if(typeof module!=='undefined')module.exports=Bench;

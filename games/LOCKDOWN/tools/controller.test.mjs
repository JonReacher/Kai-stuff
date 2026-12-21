import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Controller,stick,A,B,LS,LT,RT,X,LB} from '../src/gamepad.js'

function fixture(){
 const modes=[],pad=new Controller(active=>modes.push(active))
 const data={id:'standard',connected:true,index:1,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
 function sample(...buttons){
  data.buttons.forEach((b,i)=>{b.pressed=buttons.includes(i);b.value=+b.pressed})
  return pad.sample([null,data])
 }
 sample()
 return {data,pad,modes,sample}
}

test('Controller input switches on activity, clears on disconnect and ignores idle devices',()=>{
 const {data,pad,modes,sample}=fixture()
 assert.equal(pad.using,true)
 pad.manual()
 data.axes=[.08,-.1,0,.04];sample()
 assert.equal(pad.using,false)
 assert.equal(pad.navigate(1),undefined)
 sample(A)
 assert.equal(pad.navigate(2),'select')
 sample(A)
 assert.equal(pad.navigate(3),undefined)
 assert.equal(pad.sample([]),true)
 assert.equal(pad.down(A),false)
 assert.deepEqual(modes,[true,false,true,false])
 assert.equal(pad.sample([]),false)
})
test('D-pad and left stick navigate with repeat delay, button B backs out',()=>{
 const {pad,sample,data}=fixture()
 sample(13)
 assert.equal(pad.navigate(20),'down')
 sample(13);assert.equal(pad.navigate(120),undefined)
 assert.equal(pad.navigate(395),'down')
 sample();data.axes[0]=-1;sample()
 assert.equal(pad.navigate(440),'left')
 sample(B);assert.equal(pad.navigate(450),'back')
})
test('Holding forward to run does not change the default pause menu item',()=>{
 const {pad,sample,data}=fixture()
 data.axes[1]=-1;sample()
 pad.enterMenu()
 assert.equal(pad.navigate(1234),undefined)
 data.axes[1]=0;sample();pad.navigate(1300)
 data.axes[1]=-1;sample()
 assert.equal(pad.navigate(1400),'up')
})
test('Dead zones suppress drift and diagonal movement stays normalized',()=>{
 assert.deepEqual(stick([.09,.08],0,.18),[0,0])
 assert.ok(Math.abs(Math.hypot(...stick([1,-1],0,.2))-1)<1e-6)
 assert.ok(stick([.5,0],0,.16,1.6)[0]<stick([.5,0],0,.16)[0])
})
test('Gameplay maps movement, commands, lean, sprint and aim. Held triggers fire once',()=>{
 const {pad,data,sample}=fixture()
 let shots=0,reloads=0,look=0
 const s={p:{low:false},shoot:()=>shots++,reload:()=>reloads++,look:x=>look+=x}
 data.axes=[0,-1,.9,0]
 sample(LS)
 const run=pad.play(s,{},.02)
 assert.equal(run.z,-1);assert.equal(run.sprint,true)
 for(let i=0;i<4;i++){
  sample(A,LT,RT,B,LB,X)
  const input=pad.play(s,{},.02)
  assert.ok(input.aim&&input.KeyF&&input.KeyQ&&!input.sprint)
 }
 assert.equal(shots,1);assert.equal(reloads,1);assert.ok(s.p.low&&look>0)
 sample();pad.play(s,{},.02);sample(RT);pad.play(s,{},.02)
 assert.equal(shots,2)
})

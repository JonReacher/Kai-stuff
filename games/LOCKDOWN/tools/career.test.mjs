import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCareer} from './release/armory/career.mjs'

const catalog={
  guns:[{id:'issued',price:0},{id:'new',price:400,compatible:['dot','light']}],
  attachments:[{id:'dot',slot:'optic',price:100},{id:'scope',slot:'optic',price:300},{id:'light',slot:'rail',price:140}]
}
const S={success:true,grade:'S',payout:300}
const B={success:true,grade:'B',payout:240}
function storage(){
  const items=new Map()
  return {
    getItem:key=>items.get(key)??null,
    setItem:(key,value)=>items.set(key,value),
    removeItem:key=>items.delete(key)
  }
}

test('The same debrief pays only once, even after replay. A retry can earn a new payout.',()=>{
  const career=createCareer(catalog,storage())
  const session={post:{},sandbox:null}
  assert.equal(career.settle(session,B),240)
  assert.equal(career.settle(session,B),240)
  session.post={}
  assert.equal(career.settle(session,S),540)
  session.post={}
  assert.equal(career.settle(session,B),780)
  assert.equal(career.state.bestGrade,'S')
  assert.equal(career.state.completed,3)
  assert.equal(career.settle({sandbox:{id:'free'},post:{}},S),780)
  assert.equal(career.settle({post:{}},{success:false,grade:'F',payout:0}),780)
  assert.equal(career.settle({post:null},B),780)
  assert.equal(career.state.completed,3)
})

test('Purchases check affordability, ownership and compatibility. A new gun is stock.',()=>{
  const store=storage()
  const career=createCareer(catalog,store)
  assert.equal(career.state.equipped,'issued')
  assert.equal(career.buyGun('new'),false)
  assert.equal(career.buyAttachment('light'),false)
  assert.equal(career.toggle('dot'),false)
  assert.equal(career.equip('new'),false)
  assert.equal(career.buyGun('missing'),false)
  assert.equal(career.buyAttachment('missing'),false)
  for(let i=0;i<4;i++)career.settle({post:{}},S)
  assert.equal(career.buyAttachment('dot'),true)
  assert.equal(career.buyAttachment('light'),true)
  assert.equal(career.buyAttachment('dot'),false)
  assert.deepEqual(career.state.builds.issued,['dot','light'])
  assert.equal(career.buyGun('new'),true)
  assert.equal(career.buyGun('new'),false)
  assert.equal(career.state.balance,560)
  assert.equal(career.state.equipped,'new')
  assert.deepEqual(career.state.builds.new,[])
  assert.equal(career.buyAttachment('scope'),false)
  assert.equal(career.toggle('dot'),true)
  assert.equal(career.equip('issued'),true)
  assert.equal(career.buyAttachment('scope'),true)
  assert.deepEqual(career.state.builds.issued,['light','scope'])
  assert.equal(career.toggle('light'),true)
  assert.equal(career.equip('new'),true)
  assert.equal(career.toggle('scope'),false)
  const reopened=createCareer(catalog,store)
  assert.deepEqual(reopened.state,career.state)
  assert.equal(reopened.state.balance,260)
  assert.deepEqual(reopened.state.builds,{issued:['scope'],new:['dot']})
})

test('Open tabs see the latest balance before a transaction and respect a cleared save',()=>{
  const store=storage()
  const first=createCareer(catalog,store), second=createCareer(catalog,store)
  first.settle({post:{}},B)
  assert.equal(second.buyAttachment('light'),true)
  assert.equal(first.buyAttachment('light'),false)
  assert.equal(first.buyAttachment('dot'),true)
  assert.equal(second.state.balance,0)
  assert.deepEqual(second.state.attachments,['light','dot'])
  store.removeItem(first.key)
  assert.equal(first.settle({post:{}},S),300)
  assert.deepEqual(second.state.attachments,[])
})

test('Temporary saves survive storage failures in memory and transfer to a fresh browser',()=>{
  const store=storage()
  const career=createCareer(catalog,store)
  career.settle({post:{}},B)
  store.setItem=()=>{throw new Error('quota')}
  assert.equal(career.buyAttachment('dot'),true)
  assert.equal(career.saved,false)
  assert.equal(career.state.balance,140)
  assert.equal(career.settle({post:{}},B),380)
  const blocked=createCareer(catalog,{getItem(){throw new Error('disabled')}})
  assert.equal(blocked.saved,false)
  assert.equal(blocked.restore(career.backup()),true)
  const fresh=storage()
  assert.equal(createCareer(catalog,fresh).restore(blocked.backup()),true)
  assert.deepEqual(createCareer(catalog,fresh).state,career.state)
})

test('Corrupt browser data starts cleanly. Invalid backup files never overwrite progress.',()=>{
  const store=storage()
  const key=createCareer(catalog,store).key
  store.setItem(key,'{')
  const career=createCareer(catalog,store)
  assert.equal(career.state.balance,0)
  career.settle({post:{}},B)
  career.buyAttachment('dot')
  const original=career.backup()
  for(const invalid of [
    {version:2},{balance:-10},{balance:1.5},{bestGrade:'X'},{completed:null},
    {equipped:'new'},{guns:['issued','fake']},{guns:['new']},{attachments:['missing']},
    {builds:{issued:['light']}},{builds:null},{builds:{issued:['dot'],new:[]}},
    {builds:{issued:['dot','scope']},attachments:['dot','scope']},
    {guns:['issued','new'],attachments:['scope'],builds:{issued:[],new:['scope']}}
  ]){
    assert.equal(career.restore(JSON.stringify({...career.state,...invalid})),false)
  }
  assert.equal(career.restore('{'),false)
  assert.equal(career.backup(),original)
  assert.equal(store.getItem(key),original)
})

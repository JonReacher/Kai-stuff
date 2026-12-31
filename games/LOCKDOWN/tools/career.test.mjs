import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCareer} from './release/armory/career.mjs'
import {scoreMissionPay} from './release/incident/mission.mjs'

const catalog={
  guns:[{id:'issued',price:0},{id:'new',price:400,compatible:['dot','light']}],
  attachments:[{id:'dot',slot:'optic',price:100},{id:'scope',slot:'optic',price:300},{id:'light',slot:'rail',price:140}]
}
const S={success:true,grade:'S',payout:scoreMissionPay('S')}
const B={success:true,grade:'B',payout:scoreMissionPay('B')}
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
  assert.equal(career.settle(session,B),178)
  assert.equal(career.settle(session,B),178)
  session.post={}
  assert.equal(career.settle(session,S),478)
  session.post={}
  assert.equal(career.settle(session,B),656)
  assert.equal(career.state.bestGrade,'S')
  assert.equal(career.state.completed,3)
  assert.equal(career.settle({sandbox:{id:'free'},post:{}},S),656)
  assert.equal(career.settle({post:{}},{success:false,grade:'F',payout:0}),656)
  assert.equal(career.settle({post:null},B),656)
  assert.equal(career.state.completed,3)
})

test('A career keeps earlier earnings when the mission pay scale changes',()=>{
  const store=storage()
  const earlier=createCareer(catalog,store)
  earlier.settle({post:{}},{success:true,grade:'B',payout:240})
  const current=createCareer(catalog,store)
  assert.equal(current.state.balance,240)
  assert.equal(current.settle({post:{}},B),418)
  assert.equal(createCareer(catalog,store).state.balance,418)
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
  first.settle({post:{}},S)
  assert.equal(second.buyAttachment('light'),true)
  assert.equal(first.buyAttachment('light'),false)
  assert.equal(first.buyAttachment('dot'),true)
  assert.equal(second.state.balance,60)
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
  assert.equal(career.state.balance,78)
  assert.equal(career.settle({post:{}},B),256)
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

test('The custom pistol owns its seven fittings, allows one per slot and preserves old builds',async()=>{
  const {catalog,loadout}=await import('./release/armory/catalog.mjs')
  const store=storage()
  const c=createCareer(catalog,store)
  for(let i=0;i<12;i++)c.settle({post:{}},S)
  assert.ok(c.buyAttachment('mag'))
  assert.equal(c.buyAttachment('micro'),false)
  assert.ok(c.buyGun('custom9'))
  assert.deepEqual(c.state.builds.custom9,[])
  assert.equal(c.buyAttachment('reflex'),false)
  assert.equal(c.toggle('mag'),false)
  const stock=loadout(catalog,c.state)
  assert.equal(stock.mag,17)
  assert.equal(stock.reserve,68)
  assert.equal(stock.light,undefined)
  for(const part of ['compact','micro','shortcan','flood','bridge','longcan','shroud']){
    const balance=c.state.balance
    assert.ok(c.buyAttachment(part))
    assert.equal(balance-c.state.balance,catalog.attachments.find(a=>a.id===part).price)
    assert.ok(!c.buyAttachment(part))
  }
  assert.deepEqual(c.state.builds.custom9,['flood','bridge','shroud'])
  const fitted=loadout(catalog,c.state)
  assert.ok(fitted.suppressed&&fitted.kick<stock.kick&&fitted.ads<stock.ads)
  assert.equal(fitted.light,'flood')
  const backup=c.backup()
  const duplicate=JSON.parse(backup)
  duplicate.builds.custom9.push('shortcan')
  assert.ok(!c.restore(JSON.stringify(duplicate)))
  assert.equal(c.backup(),backup)
  assert.ok(c.toggle('shroud'))
  assert.ok(!loadout(catalog,c.state).suppressed)
  assert.ok(c.equip('g17'))
  assert.deepEqual(c.state.builds.g17,['mag'])
  assert.equal(c.toggle('compact'),false)
  assert.ok(c.restore(backup))
  assert.deepEqual(new Set(c.state.attachments),new Set(['mag','compact','flood','micro','bridge','longcan','shortcan','shroud']))
  assert.deepEqual(loadout(catalog,createCareer(catalog,store).state),fitted)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCareer} from './release/armory/career.mjs'
import {deploymentKit} from './release/armory/sandbox.mjs'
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
  assert.equal(career.toggle('dot'),false)
  assert.equal(career.buyAttachment('dot'),true)
  assert.equal(career.state.balance,460)
  assert.deepEqual(career.state.attachments,{issued:['dot','light'],new:['dot']})
  assert.equal(career.toggle('dot'),true)
  assert.equal(career.buyAttachment('dot'),false)
  assert.equal(career.toggle('dot'),true)
  assert.equal(career.equip('issued'),true)
  assert.equal(career.buyAttachment('scope'),true)
  assert.deepEqual(career.state.builds.issued,['light','scope'])
  assert.equal(career.toggle('light'),true)
  assert.equal(career.equip('new'),true)
  assert.equal(career.toggle('scope'),false)
  const reopened=createCareer(catalog,store)
  assert.deepEqual(reopened.state,career.state)
  assert.equal(reopened.state.balance,160)
  assert.deepEqual(reopened.state.builds,{issued:['scope'],new:['dot']})
})

test('Medkits are repeat purchases that survive reloads and backups without changing the loadout',async()=>{
  const {catalog}=await import('./release/armory/catalog.mjs')
  const store=storage(), c=createCareer(catalog,store)
  const old={...c.state,balance:100}
  delete old.medkits
  assert.ok(c.restore(JSON.stringify(old)))
  assert.equal(c.state.medkits,0)
  assert.equal(c.useMedkit(),false)
  assert.ok(c.buyMedkit())
  assert.ok(c.buyMedkit())
  assert.equal(c.buyMedkit(),false)
  assert.deepEqual(c.state,{...old,balance:0,medkits:2})
  const other=createCareer(catalog,store), backup=other.backup()
  assert.ok(other.useMedkit())
  assert.equal(c.state.medkits,1)
  assert.ok(c.useMedkit())
  assert.equal(other.useMedkit(),false)
  assert.ok(c.restore(backup))
  assert.equal(other.state.medkits,2)
})

test('Open tabs see the latest balance before a transaction and respect a cleared save',()=>{
  const store=storage()
  const first=createCareer(catalog,store), second=createCareer(catalog,store)
  first.settle({post:{}},S)
  assert.equal(second.buyAttachment('light'),true)
  assert.equal(first.buyAttachment('light'),false)
  assert.equal(first.buyAttachment('dot'),true)
  assert.equal(second.state.balance,60)
  assert.deepEqual(second.state.attachments.issued,['light','dot'])
  store.removeItem(first.key)
  assert.equal(first.settle({post:{}},S),300)
  assert.deepEqual(second.state.attachments.issued,[])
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
    {version:4},{balance:-10},{balance:1.5},{bestGrade:'X'},{completed:null},
    {medkits:-1},{medkits:1.5},{medkits:'2'},{medkits:null},
    {equipped:'new'},{guns:['issued','fake']},{guns:['new']},{attachments:['missing']},
    {builds:{issued:['light']}},{builds:null},{builds:{issued:['dot'],new:[]}},
    {attachments:null},{attachments:{issued:['dot','dot']}},{attachments:{issued:['dot','missing']}},
    {builds:{issued:['dot','scope']},attachments:{issued:['dot','scope']}},
    {guns:['issued','new'],attachments:{issued:['dot'],new:[]},builds:{issued:[],new:['dot']}},
    {guns:['issued','new'],attachments:{issued:[],new:['scope']},builds:{issued:[],new:[]}},
    {version:2,attachments:['dot'],builds:{issued:['light']}}
  ]){
    assert.equal(career.restore(JSON.stringify({...career.state,...invalid})),false)
  }
  assert.equal(career.restore('{'),false)
  assert.equal(career.backup(),original)
  assert.equal(store.getItem(key),original)
})

test('All weapons buy their own compatible parts and replace only the matching slot',async()=>{
  const {catalog,loadout}=await import('./release/armory/catalog.mjs')
  const store=storage()
  const c=createCareer(catalog,store)
  const parts=catalog.attachments.reduce((sum,a)=>sum+a.price,0)
  const budget=catalog.guns.reduce((sum,g)=>sum+g.price+parts,0)
  for(let i=0;i<budget;i+=S.payout)c.settle({post:{}},S)
  const slots=new Set(['magazine','sight','laser','flashlight','barrel'])
  assert.deepEqual(new Set(catalog.attachments.map(a=>a.slot)),slots)
  const complete=['mag','bridge','laser','flood','shroud']
  for(const gun of catalog.guns){
    const revolver=gun.id==='revolver'
    if(gun.id!=='g17')assert.ok(c.buyGun(gun.id))
    assert.deepEqual(c.state.builds[gun.id],[])
    assert.deepEqual(c.state.attachments[gun.id],[])
    for(const part of catalog.attachments){
      const allowed=!revolver||['sight','barrel'].includes(part.slot)
      const balance=c.state.balance
      assert.equal(c.toggle(part.id),false)
      assert.equal(c.buyAttachment(part.id),allowed)
      assert.equal(balance-c.state.balance,allowed?part.price:0)
      assert.equal(c.buyAttachment(part.id),false)
    }
    assert.deepEqual(c.state.builds[gun.id],revolver?['bridge','shroud']:complete)
    const kit=loadout(catalog,c.state)
    assert.equal(kit.mag,gun.mag+(revolver?0:5))
    assert.equal(kit.reserve,gun.mag*4)
    assert.equal(kit.light,revolver?undefined:'flood')
    assert.ok(kit.suppressed&&kit.kick===loadout(catalog,c.state,gun.id,[]).kick&&kit.ads<gun.ads)
    assert.ok(c.toggle('optic'))
    assert.equal(c.toggle('compact'),!revolver)
    assert.ok(c.toggle('comp'))
    assert.deepEqual(c.state.builds[gun.id],revolver?['optic','comp']:['mag','laser','optic','compact','comp'])
    assert.equal(loadout(catalog,c.state).suppressed,undefined)
    assert.equal(c.toggle('laser'),!revolver)
    assert.deepEqual(c.state.builds[gun.id],revolver?['optic','comp']:['mag','optic','compact','comp'])
  }
  assert.ok(c.equip('custom9'))
  assert.ok(c.toggle('laser'))
  assert.ok(c.equip('g17'))
  assert.deepEqual(c.state.builds.g17,['mag','optic','compact','comp'])
  const backup=c.backup()
  const duplicate=JSON.parse(backup)
  duplicate.builds.custom9.push('shortcan')
  assert.ok(!c.restore(JSON.stringify(duplicate)))
  assert.equal(c.backup(),backup)
  assert.deepEqual(createCareer(catalog,store).state,c.state)
})

test('Free Sandbox builds work across scenes and do not equip or purchase gear for missions',async()=>{
  const {catalog}=await import('./release/armory/catalog.mjs')
  const c=createCareer(catalog,storage()),before=c.backup()
  const gear={selected:'benelli',builds:new Map([['benelli',['mag','bridge','laser','flood','shortcan']]])}
  for(const scene of ['range','entry','response','free','restaurant','glass']){
    const kit=deploymentKit(catalog,c.state,gear,scene)
    assert.equal(kit.gun.id,'benelli')
    assert.equal(kit.mag,12)
    assert.equal(kit.barrel,'shortcan')
    assert.equal(kit.light,'flood')
    assert.equal(kit.mods.length,5)
  }
  for(const scene of [undefined,'barricade']){
    const kit=deploymentKit(catalog,c.state,gear,scene)
    assert.equal(kit.gun.id,'g17')
    assert.deepEqual(kit.mods,[])
  }
  gear.selected='revolver'
  assert.equal(deploymentKit(catalog,c.state,gear,'free').mag,6)
  assert.equal(c.backup(),before)
})

test('The .38 only takes sights and barrels, including old imported builds and bundled lasers',async()=>{
  const {catalog}=await import('./release/armory/catalog.mjs')
  const c=createCareer(catalog,storage())
  for(let i=0;i<3;i++)c.settle({post:{}},S)
  assert.ok(c.buyGun('revolver'))
  for(const id of ['laser','mag','compact','flood'])assert.equal(c.buyAttachment(id),false)
  assert.equal(c.state.balance,441)
  for(const version of [1,2]){
    const old=['mag','bridge','compact','comp']
    if(version===2)old.push('laser')
    const save={...c.state,version,attachments:old,builds:{g17:[],revolver:old}}
    assert.ok(c.restore(JSON.stringify(save)))
    assert.deepEqual(c.state.builds.revolver,['bridge','comp'])
    assert.deepEqual(c.state.attachments,{g17:['mag','compact','laser'],revolver:['bridge','comp']})
    assert.equal(c.state.completed,3)
    assert.equal(c.state.balance,441)
    assert.ok(c.equip('g17')&&c.toggle('laser')&&c.equip('revolver'))
    assert.equal(c.toggle('laser'),false)
  }
})

test('Old bridge owners keep the laser on migration, including when the sight is stored',async()=>{
  const {catalog}=await import('./release/armory/catalog.mjs')
  const store=storage()
  const initial=createCareer(catalog,store)
  const old={...initial.state,version:1,balance:174,attachments:['bridge','flood'],
    guns:['g17','custom9'],equipped:'custom9',builds:{g17:[],custom9:['bridge','flood']}}
  store.setItem(initial.key,JSON.stringify(old))
  const c=createCareer(catalog,store)
  assert.equal(c.state.balance,174)
  assert.deepEqual(c.state.attachments,{g17:[],custom9:['bridge','flood','laser']})
  assert.deepEqual(c.state.builds.custom9,['bridge','flood','laser'])
  assert.ok(c.toggle('laser'))
  assert.deepEqual(createCareer(catalog,store).state.builds.custom9,['bridge','flood'])
  old.builds.custom9=['flood']
  assert.ok(c.restore(JSON.stringify(old)))
  assert.deepEqual(c.state.attachments,{g17:[],custom9:['flood','bridge','laser']})
  assert.deepEqual(c.state.builds,old.builds)
})

test('Shared legacy parts preserve installed copies and assign loose parts only to the equipped gun',()=>{
  const store=storage()
  const c=createCareer(catalog,store)
  const old={...c.state,version:2,balance:840,guns:['issued','new'],equipped:'new',
    attachments:['dot','light','scope'],builds:{issued:['dot'],new:['dot']}}
  assert.ok(c.restore(JSON.stringify(old)))
  assert.equal(c.state.version,3)
  assert.deepEqual(c.state.attachments,{issued:['dot','scope'],new:['dot','light']})
  assert.deepEqual(c.state.builds,old.builds)
  assert.ok(c.toggle('light'))
  assert.ok(c.equip('issued'))
  assert.equal(c.toggle('light'),false)
  assert.ok(c.buyAttachment('light'))
  const reopened=createCareer(catalog,store)
  assert.equal(reopened.state.balance,700)
  assert.deepEqual(reopened.state.builds,{issued:['dot','light'],new:['dot','light']})
})

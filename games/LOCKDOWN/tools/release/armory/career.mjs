// This function is embedded in the standalone game as well as the hosted build.
export function createCareer(catalog, storage) {
  const key='lockdownCareer.v1'
  const starter=catalog.guns[0].id
  const grades=['D','C','B','A','S']
  const gun=id=>catalog.guns.find(item=>item.id===id)
  const part=id=>catalog.attachments.find(item=>item.id===id)
  const compatible=(weapon,id)=>!weapon.compatible || weapon.compatible.includes(id)
  const fresh=()=>({
    version:2, balance:0, completed:0, bestGrade:null,
    guns:[starter], attachments:[], equipped:starter, builds:{[starter]:[]}
  })

  // Browser storage and imported backups use exactly the same format. Validate
  // the entire loadout before replacing anything in a working career.
  function decode(text) {
    if(typeof text!=='string' || text.length>65536)return null
    let data
    try{data=JSON.parse(text)}catch{return null}
    if(data?.version!==1&&data?.version!==2)return null
    const {balance,completed,bestGrade,guns,attachments,equipped,builds}=data
    const count=n=>Number.isSafeInteger(n) && n>=0
    const unique=ids=>Array.isArray(ids) && new Set(ids).size===ids.length
    if(!count(balance) || !count(completed) || (completed ? !grades.includes(bestGrade) : bestGrade!==null) ||
       !unique(guns) || !guns.every(gun) || !guns.includes(starter) || !guns.includes(equipped) ||
       !unique(attachments) || !attachments.every(part) ||
       !builds || typeof builds!=='object' || Array.isArray(builds) || Object.keys(builds).length!==guns.length)return null
    for(const id of guns){
      const fitted=builds[id]
      if(!Array.isArray(fitted) || !fitted.every(a=>attachments.includes(a)) ||
         !unique(fitted.map(a=>part(a).slot)))return null
      // Older saves could fit all five slots to the .38. Keep purchases
      // available for other guns without invalidating the entire career.
      if(id==='revolver')builds[id]=fitted.filter(a=>compatible(gun(id),a))
      else if(!fitted.every(a=>compatible(gun(id),a)))return null
    }
    // Version 1 sold the bridge sight and side laser as a single part.
    // Split both ownership and mounts once, without refitting a removed laser.
    if(data.version===1&&attachments.includes('bridge')&&part('laser')){
      if(attachments.includes('laser'))return null
      attachments.push('laser')
      for(const id of guns)if(builds[id].includes('bridge')&&compatible(gun(id),'laser'))builds[id].push('laser')
    }
    return {version:2,balance,completed,bestGrade,guns,attachments,equipped,builds}
  }

  let state=fresh(), saved=true, previous=null
  try{if(storage===undefined)storage=globalThis.localStorage}catch{saved=false}

  // Read before each transaction in case another tab made a purchase. A failed
  // write switches to memory so a stale disk copy cannot undo unsaved progress.
  function refresh() {
    if(!saved)return
    try{
      const text=storage.getItem(key)
      if(text!==previous){
        state=decode(text) || fresh()
        previous=text
      }
    }catch{saved=false}
  }
  function commit() {
    if(saved){
      try{
        const text=JSON.stringify(state)
        storage.setItem(key,text)
        previous=text
      }catch{saved=false}
    }
    return true
  }
  refresh()
  if(previous===null)commit()

  function fit(id) {
    const current=state.builds[state.equipped]
    const remaining=current.filter(a=>part(a).slot!==part(id).slot)
    if(!current.includes(id))remaining.push(id)
    state.builds[state.equipped]=remaining
  }
  // Sessions can be reused across retries. Each completed handoff has a
  // distinct object, which stays the same when returning from the replay.
  const paid=new WeakSet()
  return {
    key,
    get state(){refresh();return structuredClone(state)},
    get saved(){return saved},
    backup(){refresh();return JSON.stringify(state)},
    restore(text){
      const restored=decode(text)
      if(!restored)return false
      state=restored
      return commit()
    },
    settle(s,score){
      refresh()
      if(!s.sandbox && s.post && !paid.has(s.post) && score.success && grades.includes(score.grade) &&
         Number.isSafeInteger(score.payout) && score.payout>0){
        paid.add(s.post)
        state.balance+=score.payout
        state.completed++
        if(grades.indexOf(score.grade)>grades.indexOf(state.bestGrade))state.bestGrade=score.grade
        commit()
      }
      return state.balance
    },
    buyGun(id){
      refresh()
      const item=gun(id)
      if(!item || state.guns.includes(id) || state.balance<item.price)return false
      state.balance-=item.price
      state.guns.push(id)
      state.equipped=id
      state.builds[id]=[]
      return commit()
    },
    equip(id){
      refresh()
      if(!state.guns.includes(id))return false
      state.equipped=id
      return commit()
    },
    buyAttachment(id){
      refresh()
      const item=part(id)
      if(!item || state.attachments.includes(id) || state.balance<item.price ||
         !compatible(gun(state.equipped),id))return false
      state.balance-=item.price
      state.attachments.push(id)
      fit(id)
      return commit()
    },
    toggle(id){
      refresh()
      if(!state.attachments.includes(id) || !compatible(gun(state.equipped),id))return false
      fit(id)
      return commit()
    }
  }
}

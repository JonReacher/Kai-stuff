// Each route passes through the guard position (x,z) between its ends.
// This keeps the walk clear of counters, partitions and the door swing.
export function chooseBarricade(previous,random=Math.random) {
  const rooms=[
    {door:3,x:-8.92,z:5.21,cover:{x:-9.35,z:6.35},flank:{x:-6.48,z:4.72}},  // kitchen
    {door:4,x:-14.81,z:15.14,cover:{x:-14.17,z:16.77},flank:{x:-14.97,z:14.55}},
    {door:5,x:-9.21,z:15.14,cover:{x:-9.73,z:16.76},flank:{x:-8.91,z:14.55}},
    {door:6,x:-.42,z:14.43,cover:{x:-2.67,z:15.23},flank:{x:.79,z:15.7}}    // rear
  ].filter(room=>room.door!==previous)
  return rooms[Math.floor(random()*rooms.length)]
}

function restaurantBrief(tr,use) {
  return '<p>'+tr('One armed suspect is barricaded inside the evacuated restaurant. The drive-through windows are boarded up. Listen for footsteps.',
    'Un sospechoso armado se ha atrincherado en el restaurante evacuado. Las ventanillas de autoservicio están tapiadas. Escucha sus pasos.')+
    '</p><p>'+tr('Press '+use+' to open or force doors. Aim at the suspect within 15 m and hold '+use+' to order surrender.',
    'Pulsa '+use+' para abrir o forzar puertas. Apunta al sospechoso a menos de 15 m y mantén '+use+' para exigir su rendición.')+'</p>'
}

// The same health, ammunition and reaction timers are used on both maps.
function armSuspect(session,suspect) {
  Object.assign(suspect,{hp:100,cool:0,rounds:sa[suspect.gunId].capacity,burst:0,reloadTime:0,
    ambientWait:Nt(.45,.95),target:null,see:0,timer:0,danger:session.timer+26,rest:0,
    route:'',coverCooldown:0,exposed:0,alarmed:false})
}

function startBarricade(s) {
  const {lot,barricade:room}=s
  // All live objects share a moving group. The software renderer visits
  // these groups alongside the hinged doors instead of baking them.
  lot.dynamics=new In()
  lot.scene.add(lot.dynamics,s.shadowBatch)
  s.space.grid=s.space.fallGrid(new ya())
  const suspect=s.enemy=new Z0(room.id,room.x,room.z,'subject',lot.dynamics,s.nextGun)
  s.actors.push(suspect)
  armSuspect(s,suspect)
  suspect.y=.005
  suspect.yaw=bs(suspect,lot.doors[room.door].position)
  suspect.animate(.02,true)
  suspect.root.updateMatrixWorld(true)
  s.shadows()
  s.lastRoom=room.door
  s.enteredAt=s.timer
  s.radio('Dispatch','One armed suspect barricaded inside. The restaurant is clear of civilians.',4.6)
  incidentReplay.reset(s)
}

// The normal hostile tick owns perception, aim, bursts and reloads. This
// local route replaces mall navigation in the four confined rooms.
export function patrolBarricade(s,dt,random=Math.random) {
  const {enemy:a,barricade:room,p}=s
  if(dt<=0||s.post||s.ending||s.finished||a.state==='down'||a.state==='safe')return
  a.speed=0
  a.state='stand'
  if(s.command||s.timer<a.raiseUntil)return
  const door=s.lot.doors[room.door]
  const patrol=room.patrol??={side:random()<.5?'cover':'flank',out:true,wait:0}
  patrol.wait-=dt
  if(!patrol.breached&&door.rotation.y){
    patrol.breached=true
    patrol.out=false
    patrol.wait=0
    a.alert=4
  }
  // Pause to acquire a new target. Incoming fire takes priority and
  // sends the suspect toward cover even if the officer is out of sight.
  if(a.target&&a.see<=dt)patrol.wait=.8+random()*.4
  if(a.alarmed){
    a.alarmed=false
    patrol.wait=0
    patrol.out=patrol.side==='cover'
  }
  const alert=patrol.breached||a.alert>0
  const goal=patrol.out?room[patrol.side]:room
  const dx=goal.x-a.x,dz=goal.z-a.z,distance=Math.hypot(dx,dz)
  if(!a.target){
    const watch=alert||patrol.wait>0?door.position:goal
    const turn=Math.atan2(watch.x-a.x,watch.z-a.z)-a.yaw
    a.yaw+=Math.max(-3*dt,Math.min(3*dt,Math.atan2(Math.sin(turn),Math.cos(turn))))
  }
  if(patrol.wait>0){
    if(alert&&!a.target&&!patrol.out&&patrol.side==='cover')a.state='cover'
    return
  }
  const step=Math.min(distance,(alert?1.8:1.05)*dt)
  const x=a.x+dx*step/(distance||1),z=a.z+dz*step/(distance||1)
  const range=Math.hypot(x-p.x,z-p.z)
  if(range<.68&&range<Math.hypot(a.x-p.x,a.z-p.z))return
  s.space.move(a,x-a.x,z-a.z)
  a.speed=step/dt
  if(distance>step)return
  if(patrol.out){
    patrol.wait=.45+random()*.75
    if(patrol.side==='cover')patrol.wait=Math.max(patrol.wait,a.reloadTime)
  }else{
    patrol.side=patrol.side==='cover'?'flank':'cover'
    if(alert)patrol.wait=.75+random()*.55
  }
  patrol.out=!patrol.out
}

// Give an aimed order priority over closing a nearby door. A press that
// opened a door stays with the door until release, even if sight opens up.
function barricadeTick(s,dt,input) {
  const {space,p,post}=s
  const focus=post?null:s.focus()
  const use=!!input.KeyF
  if(!use)space.usingDoor=false
  else if(!space.lastUse){
    space.usingDoor=!focus&&space.near(p)&&(!post||!post.secured&&!s.visible(s.enemy))
    if(space.usingDoor)s.sound.click()
  }
  const door=space.update(p,dt,!!space.usingDoor)
  space.lastUse=use
  if(post){
    handoffTick(s,dt,space.usingDoor?{}:input)
    if(!post.secured&&door&&!s.visible(s.enemy))s.prompt=door
    return
  }
  if(!s.surrender(focus,use&&!space.usingDoor,'F',dt))
    s.prompt=door||(p.loading?'Reloading':p.mag?'':p.reserve?'[R]  Reload':'Out of ammunition')
  if(!s.ending){
    s.hostile(dt)
    patrolBarricade(s,dt)
  }
}

export function patchBarricade({replace}) {
  const menu='function F0(A,e,t,n,i,s,r){'
  replace(menu,[restaurantBrief,chooseBarricade,armSuspect,startBarricade,patrolBarricade,barricadeTick,
    menu+'let missionMap="mall";'].join('\n'))
  replace('return H([["Westbridge Mall",C("17:42 local","17:42 hora local")]])+ie(',
    `const site=X(C("Location · 17:42","Lugar · 17:42"),
      '<select id="missionMap"><option value="mall">Westbridge Mall</option><option value="restaurant" '+
      (missionMap==="restaurant"?"selected":"")+'>McDonald’s</option></select>',"missionMap")+armoryBrief(C,missionMap==="restaurant")
     if(missionMap==="restaurant")return site+restaurantBrief(C,!M&&dA?"USE":j)
     return site+ie(`)
  replace('if(fe==="menuLanguage"){',`if(fe==="missionMap"){
    missionMap=j.value
    h.querySelector(".fields").innerHTML=O("brief")
    o("missionMap").focus({preventScroll:true})
    return
  }if(fe==="menuLanguage"){`)
  replace('o("startMission").onclick=()=>s.start()', 'o("startMission").onclick=()=>s.start(missionMap==="restaurant"?"barricade":undefined)')
  replace('ge=Je||h.querySelector("[data-bind], #startTutorial, [data-demo]")',
    'ge=Je||h.querySelector("#startMission, [data-bind], #startTutorial, [data-demo]")')
  replace('if(v==="brief"&&B!=="select"){j[1-fe].focus({preventScroll:!0});return}',
    'if(v==="brief"&&fe>0&&(B==="left"||B==="right")){j[3-fe].focus({preventScroll:true});return}')

  // Keep the mission outside the sandbox state so a real handoff pays,
  // failure ends play and the pause menu returns to the right briefing.
  replace('const n=A?new U0(A,e):null;',`De.barricade=A==="barricade"?chooseBarricade(De.lastRoom):null
    const n=A&&!De.barricade?new U0(A,e):null;`)
  replace('this.incoming=!1,e&&e.id!=="entry"', 'this.incoming=!1,this.barricade||e&&e.id!=="entry"')
  replace('n?.id==="restaurant"){Ye("loadText").textContent=n.name+"…";',
    'De.barricade||n?.id==="restaurant"){Ye("loadText").textContent="McDonald’s…";')
  replace('an.show(),Pt("loading");try{','an.show(),Pt("loading",A==="barricade");try{')
  replace('Hs("Westbridge Mall","Deploying")','Hs(e?"McDonald’s":"Westbridge Mall","Deploying")')
  replace('await Qh(A.demo?.id,A.demo?.gun,A.demo?.tutorial?.step)',
    'await Qh(A.demo?.id||(De?.barricade?"barricade":undefined),A.demo?.gun,A.demo?.tutorial?.step)')

  // One standalone skinned character needs its own map, not the crowd
  // texture array that is built for the mall.
  replace('for(const l of Hi)sc(l,e,t,n)||ph(l)',
    'for(const l of Hi)if(e==="restaurant"&&UA.has(l)||!sc(l,e,t,n))ph(l)')
  replace('let r=s.filter(l=>UA.has(l)).length','let r=e==="restaurant"?0:s.filter(l=>UA.has(l)).length')
  replace('A.cpu?A.upload(a):UA.has(l)?','A.cpu?A.upload(a):e!=="restaurant"&&UA.has(l)?')
  replace('Object.assign(o,{hp:2,cool:0,rounds:sa[r].capacity,burst:0,reloadTime:0,ambientWait:Nt(.45,.95),target:null,see:0,timer:0,danger:this.timer+26,rest:0,route:"",coverCooldown:0,exposed:0,alarmed:!1})',
    'armSuspect(this,o)')
  replace('this.hit-=e,this.lot){','this.hit-=e,this.lot&&!this.barricade){')
  replace('!this.sandbox&&this.timer-this.enteredAt>=5.2','!this.barricade&&!this.sandbox&&this.timer-this.enteredAt>=5.2')
  replace('!this.sandbox&&!this.paPlayed','!this.barricade&&!this.sandbox&&!this.paPlayed')
  replace('if(this.post){handoffTick(this,e,t);if(this.finished)return}',
    'if(this.barricade){barricadeTick(this,e,t);if(this.finished)return}else if(this.post){handoffTick(this,e,t);if(this.finished)return}')
  replace('&&this.seekCover(t),t.route===','&&!this.barricade&&this.seekCover(t),t.route===')
  replace('if(!a&&!this.command){t.rest<=0?', 'if(!a&&!this.command){if(this.barricade)return;t.rest<=0?')
  for(const obj of ['i','t'])replace('this.scene.add('+obj+'),this.effects.push('+obj+')',
    '(this.lot?.dynamics||this.scene).add('+obj+'),this.effects.push('+obj+')')
}

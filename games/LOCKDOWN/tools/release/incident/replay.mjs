import {edit} from '../laptop/edit.mjs'

// Snapshots use centimetres and a floor / state code. Keep metadata separate
// from positions, so even brief events are retained between samples. Neither
// scene objects nor the released parking-lot assets are kept alive.
export function incidentTrack() {
  let frames, events, outside, previous, interval, next, lastShots

  function reset(s) {
    frames = []
    events = []
    outside = []
    previous = {}
    interval = .1
    next = 0
    lastShots = [-Infinity, -Infinity]
    if (s.sandbox) return
    if (s.lot && !s.barricade) {
      for (const b of s.lot.space.blocks) {
        if (b.w < 10 && b.d < 10) outside.push([b.l,b.t,b.w,b.d])
      }
    }
    record(s)
  }

  function record(s) {
    // During the door transition the old scene is released before the
    // interior exists. Its coordinates still belong to the parking lot.
    if (s.sandbox || !frames || previous.finished || (!s.lot && !s.enemy)) return
    const t = s.timer, p = s.p, lot = !!s.lot, post = s.post
    const prior = previous, heard = s.heard?.time
    function log(text, minor = false) {
      // Keep rare events even during unusually long sessions.
      if (events.length >= 512) {
        const first = events.findIndex(e => e.minor)
        if (first < 0 && minor) return
        events.splice(first < 0 ? 1 : first, 1)
      }
      events.push({time:t, text, minor})
    }

    if (lot && !frames.length) log(s.barricade?.gym?'Westbridge Gym · Clear the building':s.barricade?.house?'Maple Lantern House · Hostage rescue':s.barricade?'McDonald’s · Barricaded suspect':'South parking')
    if (!lot && prior.lot !== false) log('Entered Westbridge Mall')
    if (!lot && prior.lot === false && prior.up !== (p.y >= 2.8))
      log(p.y >= 2.8 ? 'Reached upper gallery' : 'Returned to ground floor')
    if(s.barricade?.gym){
      if(s.barricade.reports>(prior.reports||0))log('Civilian reported to dispatch')
      prior.reports=s.barricade.reports
      if(s.barricade.exploded&&!prior.blast)log('Vest detonated')
      prior.blast=s.barricade.exploded
    }
    if (s.called > (prior.called || 0)) log('Directed to exit · +' + (s.called - (prior.called || 0)))
    if (s.witness && s.witness.until !== prior.witness) log('Witness · ' + s.witness.text, true)
    if (heard != null && heard !== prior.heard && t - lastShots[0] > 2) {
      log('Suspect fired', true)
      lastShots[0] = t
    }
    if (p.shot > (prior.shots || 0)) {
      prior.fired = t
      if (t - lastShots[1] > 1) {
        log('Officer fired', true)
        lastShots[1] = t
      }
    }
    if (s.losses > (prior.losses || 0)) log('Civilian down')
    if (s.command > 0 && !prior.command) log('Surrender ordered', true)
    if (Number.isFinite(s.enemy?.feintedAt) && !prior.feint) log('False surrender')
    if (s.evacuated === 37 && prior.evacuated !== 37) log('All civilians evacuated')
    if (s.result && s.result !== prior.result) log(s.result)
    if (post?.secured && !prior.secured) log('Scene secured')
    if (post?.medical && !prior.medical && !s.barricade?.gym) log('Medical assistance requested')
    if (post?.reported && !post.medical && !prior.reported) log('All clear reported')
    if (post && s.finished && p.hp>0) log('Handed over')

    const transition = prior.lot !== lot || s.result !== prior.result
    prior.lot = lot
    prior.up = p.y >= 2.8
    prior.called = s.called
    prior.evacuated = s.evacuated
    prior.losses = s.losses
    prior.command = s.command
    prior.feint = Number.isFinite(s.enemy?.feintedAt)
    prior.heard = heard
    prior.witness = s.witness?.until
    prior.shots = p.shot
    prior.result = s.result
    prior.secured = post?.secured
    prior.reported = post?.reported
    prior.medical = post?.medical
    prior.finished = s.finished

    if (t < next && !transition && !s.finished) return
    if (frames.length >= 3600) {
      // Thin very long missions, preserving both sides of the scene change.
      frames = frames.filter((f,i,all) => !(i % 2) || all[i-1].lot !== f.lot || all[i+1]?.lot !== f.lot)
      interval *= 2
    }
    next = t + interval - 1e-6
    const dots = new Int16Array(3 + s.actors.length * 3)
    const point = (a, i) => {
      dots[i] = Math.round(100*a.x)
      dots[i+1] = Math.round(100*a.z)
      dots[i+2] = +(a.y >= 2.8) | (a.state === 'down' ? 2 : 0) | (!s.barricade?.gym && a.root?.visible === false ? 4 : 0)
    }
    point(p, 0)
    for (let i=0; i<s.actors.length; i++) point(s.actors[i], (i+1)*3)
    const last = frames[frames.length-1]
    if (last?.time === t) frames.pop()
    const doors=s.barricade?Float32Array.from(s.lot.doors,door=>door.userData?.progress??door.rotation.y):null
    frames.push({time:t, lot, dots, yaw:p.yaw, evacuated:s.evacuated, losses:s.losses,
      shots:p.shot, heard, fired:prior.fired, called:s.called, doors})
  }

  function indexAt(items, time) {
    let lo = 0, hi = items.length
    while (lo < hi) {
      const mid = (lo+hi) >>> 1
      if (items[mid].time <= time) lo = mid+1
      else hi = mid
    }
    return lo-1
  }

  return {reset, record, indexAt, get frames(){return frames}, get events(){return events},
    get outside(){return outside}}
}

// A separate modal leaves the original debrief, its buttons, and the live
// tactical map untouched. Playback is a pure read of the recorded positions.
function replayViewer(track) {
  let controller
  function open(s) {
    if (controller || !track.frames?.length) return
    const {frames, events, outside, indexAt} = track
    const end = frames.at(-1).time
    const clock = t => String(Math.floor(t/60)).padStart(2,'0') + ':' + String(Math.floor(t%60)).padStart(2,'0')
    const dialog = document.createElement('dialog')
    dialog.id = 'missionReplay'
    dialog.setAttribute('aria-labelledby','replayTitle')
    const labels=s.barricade?['Shots fired']:['Evacuated','Directed','Casualties','Shots fired']
    dialog.innerHTML = `
    <style>
    #missionReplay{width:min(820px,96vw);height:min(665px,95dvh);max-width:none;max-height:none;padding:clamp(10px,3vh,26px);overflow:auto;border:1px solid #ffffff29;border-top:3px solid var(--accent);background:#10161b;color:var(--fg);box-shadow:0 24px 60px #000b}
    #missionReplay[open]{display:grid;grid-template-rows:auto minmax(120px,1fr) auto;grid-template-columns:minmax(0,1fr);gap:clamp(8px,2vh,20px)}
    #missionReplay::backdrop{background:#060a0ef0}
    #missionReplay header,#missionReplay footer,#missionReplay .key{display:flex;align-items:center;gap:12px}
    #missionReplay h2{font-size:clamp(22px,4.3vh,36px);margin:0}
    #missionReplay button{font:600 16px Cond;text-transform:uppercase;letter-spacing:.055em;border:1px solid #ffffff35;padding:0 13px;height:38px;gap:8px}
    #missionReplay button:hover{border-color:var(--accent)}
    #missionReplay button:focus-visible{outline-offset:2px}
    #missionReplay .speed{font:600 17px Cond;background:var(--accent);color:#111619;padding:2px 8px}
    #missionReplay .return{margin-left:auto}
    #missionReplay .body{min-width:0;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);min-height:0;gap:20px}
    #missionReplay .plan{display:grid;grid-template-rows:minmax(0,1fr) auto;min-width:0;min-height:0}
    #missionReplay .surface{position:relative;min-width:0;min-height:0}
    #missionReplay canvas{position:absolute;inset:0;width:100%;height:100%;min-height:0;min-width:0;display:block;background:#161f26;border:1px solid #ffffff18}
    #missionReplay .key{font:14px Cond;justify-content:center;flex-wrap:wrap;padding-top:9px;color:#d3dce1;gap:4px 14px}
    #missionReplay .stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid var(--line);padding:14px 0}
    #missionReplay .stats strong{display:block;font:600 25px Cond;letter-spacing:.03em;color:#f0f7fa}
    #missionReplay aside{min-width:0;display:grid;min-height:0;grid-template-rows:auto auto minmax(0,1fr);font:11px Mono;text-transform:uppercase;letter-spacing:.07em;color:#b7c7d1}
    #missionReplay .logHeading{padding:9px 0;border-block:1px solid var(--line);color:var(--accent-light);letter-spacing:.13em}
    #missionReplay .log{overflow:auto;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#506575 transparent}
    #missionReplay .log button{width:100%;height:auto;min-height:36px;text-align:left;font:600 15px Barlow;letter-spacing:0;text-transform:none;justify-content:flex-start;border:none;border-bottom:1px solid #ffffff10;padding:8px;color:#a8b8c3}
    #missionReplay .log button:hover,#missionReplay .log button[aria-current]{background:#54adff20;color:#fff}
    #missionReplay .log time{font:11px Mono;color:var(--accent-light)}
    #missionReplay .log button:focus-visible{outline-offset:-2px}
    #missionReplay .toggle{background:var(--accent);color:#071722;width:86px}
    #missionReplay .toggle:hover{background:var(--accent-light)}
    #missionReplay input{width:auto;flex:1;min-width:30px;height:32px;margin:0}
    #missionReplay output{font:13px Mono;white-space:nowrap}
    #missionReplay .padGuide{font:13px Mono;text-align:center;color:var(--accent-light);margin-top:6px}
    @media(max-width:600px) and (orientation:portrait){
      #missionReplay .body{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) 142px;gap:8px}
      #missionReplay .stats{grid-template-columns:repeat(4,1fr);gap:4px;padding:5px 0;font-size:9px}
      #missionReplay .stats strong{font-size:19px}
      #missionReplay .logHeading{display:none}
      #missionReplay aside{grid-template-rows:auto minmax(0,1fr)}
    }
    @media(max-height:510px),(max-width:600px){
      #missionReplay{padding:9px}
      #missionReplay header,#missionReplay footer{gap:6px}
      #missionReplay h2{font-size:22px}
      #missionReplay .body{gap:8px}
      #missionReplay button{font-size:14px;height:34px;padding-inline:8px}
      #missionReplay .toggle{width:62px}
      #missionReplay .key{font-size:12px;gap:3px 8px;padding-top:4px}
      #missionReplay output{font-size:11px}
      #missionReplay .stats{padding:4px 0;gap:4px}
      #missionReplay .stats strong{font-size:17px}
      #missionReplay .logHeading{padding:4px 0}
      #missionReplay .log button{min-height:28px;font-size:13px;padding:5px}
    }
    </style>
    <header><h2 id="replayTitle">Mission replay</h2><b class="speed">5×</b><button class="return">‹ Debrief</button></header>
    <div class="body">
    <div class="plan">
      <div class="surface"><canvas aria-label="${s.barricade?.gym?'Recorded positions at Westbridge Gym':s.barricade?.house?'Recorded positions at Maple Lantern House':s.barricade?'Recorded officer and suspect positions at McDonald’s':'Recorded officer, suspect and civilian positions'}"></canvas></div>
      <div class="key"><span><b style="color:#69bcff">▲</b> Officer</span><span><b style="color:#ff856f">◆</b> Suspect</span>
        ${s.barricade&&!s.barricade.house&&!s.barricade.gym?'':'<span><b style="color:#ffe1a0">●</b> Civilian</span>'}
        <span><b style="color:#70ddbc">▬</b> ${s.barricade?'Door':'Exit'}</span></div>
    </div>
    <aside>
      <div class="stats">${labels.map(label=>'<div>'+label+'<strong></strong></div>').join('')}</div>
      <div class="logHeading">Incident log</div><div class="log"></div>
    </aside>
    </div>
    <div>
      <footer><button class="toggle" autofocus>Pause</button><button class="restart" aria-label="Restart replay">Restart</button><input aria-label="Replay time" type="range" min="0" value="0" step="any"><output></output></footer>
      <div class="padGuide" hidden>A Play / pause · ← → Seek · X Restart · B Debrief</div>
    </div>`
    document.body.append(dialog)
    const get = sel => dialog.querySelector(sel)
    const range = get('input'), toggle = get('.toggle'), log = get('.log')
    const canvas = get('canvas'), ctx = canvas.getContext('2d')
    const base = document.createElement('canvas'), bg = base.getContext('2d')
    const stats = Array.from(dialog.querySelectorAll('strong'))
    const output = get('output'), padGuide = get('.padGuide')
    range.max = end
    let time = 0, stamp = 0, anim = 0, playing = false, logged = -1
    let lot, width, height, scale, radius, px, pz
    const rows = events.map(event => {
      const button = document.createElement('button')
      const mark = document.createElement('time')
      mark.textContent = clock(event.time)
      button.append(mark,event.text)
      button.onclick = () => seek(event.time)
      log.append(button)
      return button
    })

    function floorplan(isLot) {
      lot = isLot
      const dpr = Math.min(devicePixelRatio || 1, 2)
      width = base.width = canvas.width = Math.max(1,Math.round(canvas.clientWidth*dpr))
      height = base.height = canvas.height = Math.max(1,Math.round(canvas.clientHeight*dpr))
      const caption = Math.min(14, Math.max(10, height/dpr*.033))*dpr
      const top = caption * 2.1
      scale = Math.min((height-top-10*dpr)/(lot ? 66 : 122), width/(lot ? 55 : 116))
      radius = Math.max(dpr*1.6, Math.min(dpr*4, scale*1.05))
      px = (floor,x) => width/2 + (x + (lot ? 0 : floor ? 28 : -28))*scale
      pz = z => (height+top-10*dpr)/2 + (z - (lot ? 11.5 : 0))*scale
      bg.textAlign = 'center'
      bg.font = caption+'px Mono'
      if(s.barricade){
        const {minX,maxX,minZ,maxZ}=s.space.bounds
        scale=Math.min((height-top-10*dpr)/(maxZ-minZ),width/(maxX-minX))
        px=(_,x)=>width/2+(x-(minX+maxX)/2)*scale
        pz=z=>(height+top-10*dpr)/2+(z-(minZ+maxZ)/2)*scale
        bg.fillStyle='#d7e3ea'
        bg.fillText(s.barricade.gym?'Westbridge Gym':s.barricade.house?'Maple Lantern House':'McDonald’s',width/2,caption*1.4)
        return
      }
      for (let floor=0; floor<(lot ? 1 : 2); floor++) {
        bg.fillStyle = '#d7e3ea'
        const name = floor ? 'GALLERY' : 'GROUND'
        const prefix = 56*scale < caption*7.6 ? '' : floor ? '02  ' : '01  '
        bg.fillText(lot ? 'SOUTH PARKING' : prefix+name,px(floor,0),caption*1.4)
        bg.save()
        bg.translate(px(floor,0),pz(0))
        bg.scale(scale,scale)
        bg.fillStyle = '#2c3b47'
        if (lot) {
          bg.fillRect(-23,-20,46,63)
          bg.fillStyle = '#758692'
          for (const box of outside) bg.fillRect(...box)
          bg.fillStyle = '#70ddbc'
          bg.fillRect(-2.6,-20.5,5.2,1)
        } else {
          bg.fillRect(-24,-60,48,120)
          if (floor) {
            bg.fillStyle = '#10161b'
            for (const z of [-47,3]) bg.fillRect(-9,z,18,44)
          }
          bg.fillStyle = '#70828f'
          for (const b of s.world.space.blocks) {
            if (b.type !== 'floor' && b.type !== 'ramp' && b.a <= floor*5.6+1 && b.b > floor*5.6+.22)
              bg.fillRect(b.l,b.t,Math.max(.38,b.w),Math.max(.38,b.d))
          }
          for (const side of [-1,1]) {
            bg.fillStyle = '#70ddbc'
            bg.fillRect(-3,59*side-1,6,2)
            bg.lineWidth = .44
            bg.strokeStyle = '#c4d5de'
            bg.setLineDash([1,1])
            for (const x of [-1,1]) bg.strokeRect(5.84*x-1.99,9*side-6,4,12)
          }
        }
        bg.restore()
      }
    }

    function draw() {
      const index = Math.max(0,indexAt(frames,time)), a = frames[index], b = frames[index+1]
      if (lot !== a.lot) floorplan(a.lot)
      ctx.clearRect(0,0,width,height)
      ctx.drawImage(base,0,0)
      if(a.doors){
        ctx.save()
        ctx.translate(px(0,0),pz(0))
        ctx.scale(scale,scale)
        s.space.drawMap(ctx,a.doors,a.dots[2]&1)
        ctx.restore()
      }
      const blend = b && a.lot === b.lot ? (time-a.time)/(b.time-a.time) : 0
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = radius*.85
      ctx.strokeStyle = '#69bcffad'
      ctx.beginPath()
      for (let i=index; i>=0 && frames[i].lot===lot; i--) {
        const pos = frames[i].dots
        if(s.barricade?.house&&((pos[2]^a.dots[2])&1))break
        const x = px(pos[2]&1,pos[0]/100), z = pz(pos[1]/100)
        if (i===index || pos[2] !== frames[i+1].dots[2]) ctx.moveTo(x,z)
        else ctx.lineTo(x,z)
      }
      ctx.stroke()

      for (let i=a.dots.length-3; i>=0; i-=3) {
        const flags = a.dots[i+2]
        if (flags&4 || s.barricade?.house && ((flags^a.dots[2])&1)) continue
        const mix = j => (a.dots[j] + (blend && flags === b.dots[i+2] ? (b.dots[j]-a.dots[j])*blend : 0))/100
        const x = px(flags&1,mix(i)), z = pz(mix(i+1)), r = radius
        ctx.save()
        ctx.translate(x,z)
        const hostile=s.barricade?.gym?i>0&&i<=3*s.barricade.threats.length:i===3||s.barricade?.house&&i>0&&i<=9
        ctx.fillStyle = i===0 ? '#69bcff' : hostile ? '#ff856f' : '#ffe1a0'
        if (i <= 3) {
          const age = time - (i === 3 ? a.heard : a.fired)
          if (age >= 0 && age < .8) {
            ctx.beginPath()
            ctx.globalAlpha = 1-age/.8
            ctx.strokeStyle = ctx.fillStyle
            ctx.lineWidth = r*.85
            ctx.arc(0,0,(3+5*age)*r,0,Math.PI*2)
            ctx.stroke()
            ctx.globalAlpha = 1
          }
        }
        ctx.strokeStyle = '#0f171c'
        ctx.lineWidth = r*.45
        ctx.beginPath()
        if (!i) {
          const delta = blend ? b.yaw-a.yaw : 0
          ctx.rotate(-a.yaw-blend*Math.atan2(Math.sin(delta),Math.cos(delta)))
          ctx.moveTo(0,-3*r)
          ctx.lineTo(2*r,2*r)
          ctx.lineTo(0,1.3*r)
          ctx.lineTo(-2*r,2*r)
        } else if (hostile) {
          ctx.rotate(Math.PI/4)
          ctx.rect(-r*1.47,-r*1.47,r*2.94,r*2.94)
        } else if (flags&2) {
          ctx.rotate(Math.PI/4)
          ctx.fillStyle = '#ff856f'
          ctx.fillRect(-r*1.7,-r*.52,r*3.4,r*1.04)
          ctx.fillRect(-r*.52,-r*1.7,r*1.04,r*3.4)
        } else ctx.arc(0,0,r,0,Math.PI*2)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }

      const current = indexAt(events,time)
      if (current !== logged) {
        rows[logged]?.removeAttribute('aria-current')
        const row = rows[current]
        if (row) {
          row.setAttribute('aria-current','true')
          const y = row.offsetTop - log.offsetTop
          if (y < log.scrollTop || y+row.offsetHeight > log.scrollTop+log.clientHeight)
            log.scrollTop = y-log.clientHeight*.45
        }
        logged = current
      }
      const values = s.barricade?[a.shots]:[a.evacuated+' / 37',a.called,a.losses,a.shots]
      stats.forEach((el,i) => { if (el.textContent !== String(values[i])) el.textContent = values[i] })
      output.value = clock(time)+' / '+clock(end)
      range.value = time
      range.setAttribute('aria-valuetext',output.value)
    }

    function advance(now) {
      time = Math.min(end,time + Math.max(0,now-stamp)*.005)
      stamp = now
      draw()
      if (time < end) anim = requestAnimationFrame(advance)
      else pause()
    }
    function pause() {
      cancelAnimationFrame(anim)
      playing = false
      toggle.textContent = time >= end ? 'Replay' : 'Play'
    }
    function seek(t) {
      time = Math.max(0,Math.min(end,t))
      pause()
      draw()
    }
    function play() {
      if (time >= end) time = 0
      if (playing) return
      playing = true
      toggle.textContent = 'Pause'
      stamp = performance.now()
      anim = requestAnimationFrame(advance)
    }
    function restart() { seek(0); play() }
    function togglePlay() { if (playing) pause(); else play() }
    function close() {
      pause()
      window.removeEventListener('keydown',key,true)
      document.removeEventListener('visibilitychange',visibility)
      resize.disconnect()
      dialog.close()
      dialog.remove()
      controller = null
      document.getElementById('replay')?.focus({preventScroll:true})
    }
    function visibility() { if (document.hidden) pause() }
    function key(e) {
      if (e.code === 'Escape') close()
      else if (e.code === 'Space') { if (!e.repeat) togglePlay() }
      else if (e.code === 'ArrowLeft') seek(time-2)
      else if (e.code === 'ArrowRight') seek(time+2)
      else if (e.code === 'Home') seek(0)
      else if (e.code === 'End') seek(end)
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    controller = pad => {
      const use = pad.using && !pad.suspended
      if (padGuide.hidden === !!use) padGuide.hidden = !use
      if (!use) return
      const nav = pad.navigate(performance.now())
      if (nav === 'back') close()
      else if (nav === 'select') togglePlay()
      else if (nav === 'left') seek(time-2)
      else if (nav === 'right') seek(time+2)
      else if (pad.pressed(2)) restart()
    }
    const resize = new ResizeObserver(() => { lot = null; draw() })
    get('.return').onclick = close
    get('.restart').onclick = restart
    range.oninput = () => seek(+range.value)
    toggle.onclick = togglePlay
    dialog.oncancel = e => { e.preventDefault(); close() }
    document.addEventListener('visibilitychange',visibility)
    window.addEventListener('keydown',key,true)
    dialog.showModal()
    resize.observe(canvas)
    restart()
  }

  return {reset:track.reset, record:track.record, open, capture(pad) {
    if (!controller) return false
    controller(pad)
    return true
  }}
}

export function patchReplay(source) {
  const {replace,finish} = edit(source)
  // The host supplies the begin/tick/end hooks and the debrief button.
  replace('function Oa(A)', 'const incidentReplay = (' + replayViewer + ')((' + incidentTrack + ')());\nfunction Oa(A)')
  const poll = 'function CE(){if($e.poll()&&We==="play"){Pt("pause");return}'
  replace(poll, poll + 'if(incidentReplay.capture($e))return;')
  return finish()
}

// Repeat the original random choices made during scene setup only. This keeps
// the spawn filters, paths and crowd poses intact across retries without
// replacing the browser RNG or recording random draws from the renderer.
export function incidentSetup() {
  let draws=null, index=0
  function sample() {
    if(!draws)return Math.random()
    if(index===draws.length)draws.push(Math.random())
    return draws[index++]
  }
  function build(session,enter) {
    if(session.sandbox)return enter()
    draws=session.plan.draws
    index=0
    try {
      const result=enter()
      if(session.plan.feint!=null)session.enemy.feint=session.plan.feint
      return result
    } finally {draws=null}
  }
  return {sample,build}
}

export function patchRetry(source) {
  const {replace,finish}=edit(source)
  replace('class Z0{constructor(', 'const incidentSetupState = ('+incidentSetup+')();\nclass Z0{constructor(')
  for(const text of [
    'this.cowerStyle=Math.random()', 'this.yaw=Math.random()*6.28',
    'this.clock=Math.random()*7,this.phase=Math.random()', '1.58:1.69)+Math.random()*.14',
    'const s=n[Math.floor(Math.random()*n.length)]',
    'const cost=h+Math.max(0,dist-gap)*.8+Math.random()',
    'const Nt=(A,e)=>Gt(A,e,Math.random()),Mc=A=>A[Math.floor(Math.random()*A.length)]',
    'i=this.routes.random(Math.random()<.5?0:1,', 'roam(){const e=this.enemy,t=Math.random()<.33'
  ])replace(text,text.replaceAll('Math.random()', 'incidentSetupState.sample()'))
  replace('async function Qh(A,e,lesson){','async function Qh(A,e,lesson,plan){')
  replace('if(De.begin(n),et.renderLists','if(De.begin(n,plan),et.renderLists')
  replace('begin(e=null){this.post=null;', 'begin(e=null,plan){this.post=null;')
  replace('this.nextGun=e?.gun||Mc(Object.keys(ts).filter(t=>t!==this.previous?.gun)),',
    `this.nextGun=plan?.gun||e?.gun||Mc(Object.keys(ts).filter(t=>t!==this.previous?.gun)),
     this.plan=e?null:plan||{gun:this.nextGun,prior:this.previous,draws:[]},
     plan&&(this.previous=plan.prior),`)
  replace('enter(){this.leaveLot(),','enter(){return incidentSetupState.build(this,()=>this.setupScene())}setupScene(){this.leaveLot(),')
  replace("    this.radio('Officer', 'Police! Drop the weapon!', 1.6)",
    "    if (this.plan) this.plan.feint = suspect.feint\n    this.radio('Officer', 'Police! Drop the weapon!', 1.6)")
  return finish()
}

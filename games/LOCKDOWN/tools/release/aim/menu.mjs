// Shared by the title and pause menus. Use the existing fields and input
// handler, including its keyboard, controller, translation and save paths.
export function aimFields(tr, choice, range, check) {
  const scale=(id,en,es)=>range(id,tr(en,es),25,180)
  return range('bloodLevel',tr('Blood','Sangre'),0,3)+`
  <details class="damageMap">
    <summary>${tr('Damage map','Mapa de daño')}</summary>
    <p>${tr('Shot damage by hit location for officers, suspects and civilians.',
      'Daño por zona de impacto para agentes, sospechosos y civiles.')}</p>
    ${damageMap}
  </details>
  <div class="lookOptions">
    <h3>${tr('Sensitivity','Sensibilidad')}</h3>
    ${scale('sensitivity','Mouse','Ratón')}
    ${scale('padSensitivity','Right stick','Stick derecho')}
    ${scale('touchSensitivity','Touch','Táctil')}
    ${range('adsSensitivity',tr('Aim down sights','Al usar la mira'),10,150)}
    ${scale('verticalSensitivity','Vertical scale','Escala vertical')}
    ${check('invert',tr('Invert vertical look','Invertir eje vertical'))}
    ${range('stickDeadzone',tr('Right stick deadzone','Zona muerta del stick'),0,40)}
    <p>${tr('Increase the stick deadzone if the view drifts. Set it to 0% to use the full stick range.',
      'Aumenta la zona muerta si la vista se mueve sola. El 0 % usa todo el recorrido del stick.')}</p>
  </div>
  <div class="freeOptions">
    <h3>${tr('Weapon movement','Movimiento del arma')}</h3>
    ${check('tinyDot',tr('Tiny aiming dot','Punto de mira pequeño'))}
    ${choice('deadzoneAim',tr('Deadzone aim','Puntería libre'),[
      ['off',tr('Off','No')],['hip',tr('Hip fire only','Solo desde la cadera')],['always',tr('Hip fire + sights','Cadera y mira')]])}
    ${range('deadzoneRadius',tr('Aim radius','Radio de giro'),1,12)}
    <p id="aimHelp"></p>
    <div id="aimTrial" aria-hidden="true"><div class="trialGrid"></div><i></i><b></b></div>
    <p class="tryHint">${tr('Drag here or move the right stick to test.','Arrastra aquí o mueve el stick derecho para probar.')}</p>
    <button id="resetAim" type="button">${tr('Reset aiming','Restablecer puntería')}</button>
  </div>`
}

export function bindAim(root, options, tr, save, pad) {
  const get=id=>root.querySelector('#'+id)
  const field=get('aimTrial'), grid=field.querySelector('div')
  const ring=field.querySelector('i'), cursor=field.querySelector('b')
  const view={settings:options, camera:{aspect:1},p:{}}
  const bloodLabels=[tr('None','Nada'),'1/4',tr('Half','Mitad'),tr('Full','Total')]
  function home(){
    view.freeAim=newAim()
    Object.assign(view.p,{yaw:0,pitch:0,swayX:0,swayY:0,ads:0})
    grid.style.backgroundPosition='center'
    cursor.style.translate='0 0'
  }
  function refresh(){
    for(const input of root.querySelectorAll('input[type=range]')){
      const unit=input.id==='deadzoneRadius'?'°':
        ['verticalSensitivity','adsSensitivity','stickDeadzone'].includes(input.id)?'%':''
      const label=input.id==='bloodLevel'?bloodLabels[input.valueAsNumber]:input.value+unit
      input.nextElementSibling.textContent=label
      input.setAttribute('aria-valuetext',label)
    }
    const mode=options.deadzoneAim
    get('aimHelp').textContent=mode==='off'?
      tr('Aim stays centered. Turn this on for weighted movement and automatic centering.',
        'La mira queda centrada. Activa esta opción para añadir inercia y centrado automático.'):
      mode==='hip'?
      tr('The gun follows with a slight delay and settles back to center. Raising the sights centers your target.',
        'El arma se mueve con inercia y vuelve al centro. Al usar la mira, el objetivo se centra.'):
      tr('The gun follows with a slight delay and settles back to center, even when aiming down sights.',
        'El arma se mueve con inercia y vuelve al centro, incluso al usar la mira.')
    ring.hidden=mode==='off'
    ring.style.height=options.deadzoneRadius/12*80+'%'
    home()
  }
  // Preview in its own small angular grid. It never modifies the paused
  // session, requests mouse capture, or reads the player's weapon.
  function trial(dt) {
    constrainAim(view,dt)
    const k=field.clientHeight*.4/(12*Math.PI/180)
    const x=view.p.yaw*k,y=view.p.pitch*k
    grid.style.backgroundPosition='calc(50% + '+x+'px) calc(50% + '+y+'px)'
    cursor.style.translate=-view.freeAim.yaw*k+'px '+(-view.freeAim.pitch*k)+'px'
  }
  let pointer=null, last=performance.now()
  field.onpointerdown=event=>{
    if(pointer)return
    field.setPointerCapture(event.pointerId)
    pointer=event
  }
  field.onpointermove=event=>{
    if(pointer?.pointerId!==event.pointerId)return
    const touch=event.pointerType==='touch', speed=touch?2.25:1
    lookInput(view,(event.clientX-pointer.clientX)*speed,(event.clientY-pointer.clientY)*speed,touch?'touch':'mouse')
    pointer=event
  }
  field.onlostpointercapture=()=>{pointer=null}
  function sample(now) {
    if(!field.isConnected||root.hidden)return
    const dt=Math.max(0,Math.min(.1,(now-last)/1000))
    if(!pointer&&pad.using&&!pad.suspended&&(pad.rx||pad.ry))
      lookInput(view,pad.rx*1430*dt,pad.ry*980*dt,'pad')
    const a=view.freeAim
    if(a.yaw||a.pitch||a.pendingYaw||a.pendingPitch||options.deadzoneAim==='off'&&(pointer||pad.rx||pad.ry))
      trial(dt)
    last=now
    requestAnimationFrame(sample)
  }
  const chart=root.querySelector('.damageMap')
  chart.ontoggle=()=>{
    if(chart.open)chart.scrollIntoView({block:'start'})
  }
  get('bloodLevel').value=bloodLevels.indexOf(options.bloodLevel)
  get('stickDeadzone').step='.5'
  get('stickDeadzone').value=options.stickDeadzone
  get('resetAim').onclick=()=>{
    aimSettings(options,true)
    for(const el of root.querySelectorAll('input,select')){
      if(el.id==='bloodLevel')continue
      if(el.type==='checkbox')el.checked=options[el.id]
      else el.value=options[el.id]
    }
    save()
    refresh()
  }
  // The menu's delegated handler updates the saved value first.
  root.querySelector('.fields').addEventListener('input',()=>queueMicrotask(refresh))
  refresh()
  requestAnimationFrame(sample)
}

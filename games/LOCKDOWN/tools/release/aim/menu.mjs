// Shared by the title and pause menus. Use the existing fields and input
// handler, including its keyboard, controller, translation and save paths.
export function aimFields(tr, choice, range, check) {
  const scale=(id,en,es)=>range(id,tr(en,es),25,180)
  return `<div class="lookOptions">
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
      const label=input.value+unit
      input.nextElementSibling.textContent=label
      input.setAttribute('aria-valuetext',label)
    }
    const mode=options.deadzoneAim
    get('aimHelp').textContent=mode==='off'?
      tr('Aim stays centered. Turn this on to move the weapon inside a circle before the camera turns.',
        'La mira queda centrada. Activa la puntería libre para mover el arma en un círculo antes de girar la cámara.'):
      mode==='hip'?
      tr('The camera follows at the edge of the circle. Raising the sights centers your target.',
        'La cámara gira al llegar al borde del círculo. Al usar la mira, el objetivo se centra.'):
      tr('The camera follows at the edge of the circle, even when aiming down sights.',
        'La cámara gira al llegar al borde del círculo, incluso al usar la mira.')
    ring.hidden=mode==='off'
    ring.style.height=options.deadzoneRadius/12*80+'%'
    home()
  }
  // Preview in its own small angular grid. It never modifies the paused
  // session, requests mouse capture, or reads the player's weapon.
  function trial(dx,dy,device) {
    lookInput(view,dx,dy,device)
    const k=field.clientHeight*.4/(12*Math.PI/180)
    const x=view.p.yaw*k,y=view.p.pitch*k
    grid.style.backgroundPosition='calc(50% + '+x+'px) calc(50% + '+y+'px)'
    cursor.style.translate=-view.freeAim.yaw*k+'px '+(-view.freeAim.pitch*k)+'px'
  }
  let pointer=null, last=0
  field.onpointerdown=event=>{
    if(pointer)return
    field.setPointerCapture(event.pointerId)
    pointer=event
  }
  field.onpointermove=event=>{
    if(pointer?.pointerId!==event.pointerId)return
    const touch=event.pointerType==='touch', speed=touch?2.25:1
    trial((event.clientX-pointer.clientX)*speed,(event.clientY-pointer.clientY)*speed,touch?'touch':'mouse')
    pointer=event
  }
  field.onlostpointercapture=()=>{pointer=null;home()}
  function sample(now) {
    if(!field.isConnected||root.hidden)return
    if(!pointer&&pad.using&&!pad.suspended&&(pad.rx||pad.ry)){
      const dt=Math.min(.05,(now-last)/1000)
      trial(pad.rx*1430*dt,pad.ry*980*dt,'pad')
    }
    last=now
    requestAnimationFrame(sample)
  }
  get('stickDeadzone').step='.5'
  get('stickDeadzone').value=options.stickDeadzone
  get('resetAim').onclick=()=>{
    aimSettings(options,true)
    for(const el of root.querySelectorAll('input,select')){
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

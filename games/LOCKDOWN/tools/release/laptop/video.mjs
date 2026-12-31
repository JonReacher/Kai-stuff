import {edit} from './edit.mjs'

// These functions also run in the browser. Only the 3D drawing buffer changes.
// Use area, not just height, to keep the cost bounded on wide and HiDPI displays.
export function videoSettings(settings) {
  // The previous version automatically saved its defaults on the title screen.
  if (!settings.videoVersion && settings.engine === 'Fast' &&
      settings.quality === 'Native') {
    settings.quality = 'Auto'
    settings.reflections = false
  }
  settings.videoVersion = 1
  if (!['Fast', 'Original', 'CPU'].includes(settings.engine)) settings.engine = 'Fast'
  if (!['Auto', 'Native', '85%', '70%'].includes(settings.quality)) settings.quality = 'Auto'
}

export function resolutionControl() {
  const widths = [704, 800, 896, 1024, 1152, 1280]
  const maxPixels = 1280 * 720
  let level, slow, fast, moving, mode, previous
  function reset(cpu) {
    level = cpu ? 3 : 4
    slow = fast = moving = 0
    previous = null
  }
  function size(w, h, dpr, quality, cpu) {
    if (mode !== quality) {
      reset(cpu)
      mode = quality
    }
    if (quality !== 'Auto') {
      const ratio = dpr * (quality === 'Native' ? 1 : parseFloat(quality) / 100)
      return {ratio}
    }
    const area = w * h
    const available = Math.min(dpr, 1) ** 2 * area
    // Skip steps that would draw the same number of pixels on a small window.
    while (level > 0 && widths[level-1] ** 2 * 9/16 >= available) level--
    const budget = widths[level] ** 2 * 9/16
    return {ratio: Math.sqrt(Math.min(available, budget) / area), maxPixels}
  }
  function sample(camera) {
    if (mode !== 'Auto') return
    if (!previous) previous = camera.clone()
    else if (!camera.equals(previous)) {
      previous.copy(camera)
      moving++
    }
  }
  function update(rate, frames) {
    if (mode !== 'Auto') return false
    // Stationary CPU views use a depth cache. Only raise quality when there
    // is sustained headroom while walking or looking around.
    fast = rate >= 43 && moving > frames * .45 ? fast + 1 : 0
    moving = 0
    slow = rate < 29 ? slow + 1 : 0
    const old = level
    if (rate < 26 || slow >= 2) level = Math.max(0, level - (rate < 20 ? 2 : 1))
    else if (fast >= 4) level = Math.min(widths.length - 1, level + 1)
    if (old === level) return false
    fast = slow = 0
    return true
  }
  return {size, sample, update, reset}
}

// Release bindings: et is the renderer, uA the player camera and It the
// persisted settings. Keep the manual scales independent of frame timings.
function cr() {
  if (!et || !innerWidth || !innerHeight) return
  const {ratio, maxPixels} = resolution.size(innerWidth, innerHeight, devicePixelRatio, It.quality, et.cpu)
  if (innerWidth === ro && innerHeight === oo && qs === ratio && cr.limit === maxPixels) return
  ro = innerWidth
  oo = innerHeight
  qs = ratio
  cr.limit = maxPixels
  et.setDrawingBufferSize(ro, oo, ratio, maxPixels)
  et.domElement.style.cssText = 'display:block;width:100%;height:100%'
  uA.aspect = ro / oo
  uA.updateProjectionMatrix()
}

function BE(now) {
  resolution.sample(uA.matrixWorld)
  if (!DA) { DA = now; return }
  Gs++
  if (now - DA < 950) return
  const rate = Gs * 1000 / (now - DA)
  if (resolution.update(rate, Gs)) cr()
  Gs = 0
  DA = now
  Ye('fps').hidden = !It.stats
  if (It.stats) {
    const canvas = et.domElement
    fn('fps', Math.round(rate) + ' FPS  /  ' + (et.cpu ? 'CPU' : 'WEBGL') +
      '  /  ' + canvas.width + '×' + canvas.height)
  }
}

export function patchVideo(source) {
  const {replace, block, finish} = edit(source)
  replace('quality:"Native",reflections:!0', 'quality:"Auto",reflections:!1')
  replace('["Fast","Original"].includes(It.engine)||(It.engine="Fast");',
    '(' + videoSettings + ')(It);\nconst resolution=(' + resolutionControl + ')();\n')
  replace('["Original","Original"]])+Se("quality",C("Max render scale","Escala máxima"),[[',
    '["Original","Original"],["CPU","CPU"]])+Se("quality",C("Render scale","Escala de render"),[["Auto","Auto"],[')
  block('ie(C("Fast uses hardware acceleration', ';case"sound":',
    'ie(C("Fast prefers WebGL. Auto adjusts resolution to target 30 FPS. For slow graphics drivers, try CPU. Renderer changes apply on restart or deployment.",' +
    '"Rápido prioriza WebGL. Auto ajusta la resolución para alcanzar 30 FPS. Si va lento, prueba CPU. El motor cambia al reiniciar o iniciar una misión."))')
  block('function cr(){if(!et||!innerWidth', 'window.addEventListener("resize",cr)', cr.toString() + '\n')
  block('function BE(A){if(!DA)', 'function Oa(A)', BE.toString() + '\n')
  // Fast avoids costly multisample color/depth and resolves. Original keeps MSAA.
  replace('antialias:!0,powerPreference:"high-performance",alpha:!1,failIfMajorPerformanceCaveat',
    'antialias:!1,powerPreference:"high-performance",alpha:!1,failIfMajorPerformanceCaveat')
  replace('return n&&/swiftshader|llvmpipe', 'return t.getParameter(t.MAX_TEXTURE_SIZE)<3072||n&&/swiftshader|llvmpipe')
  replace('if(It.engine==="Original")et=A();else{try{et=pE()}',
    'if(It.engine==="Original")et=A();else if(It.engine==="CPU")et=await fc();else{try{et=pE()}')
  replace('et=It.engine==="Fast"?A():await fc(),It.engine=et.cpu?"Fast":"Original"',
    'et=It.engine==="Original"?await fc():A(),It.engine=et.cpu?"CPU":"Original"')
  replace('qs=0,vh=It.engine,gn.append', 'resolution.reset(et.cpu);qs=0,vh=It.engine,gn.append')
  return finish()
}

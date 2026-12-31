import {edit} from '../laptop/edit.mjs'

// Each lesson runs an existing Sandbox scene. Its progress belongs to that one
// deployment, so a retry, regular demo or live mission starts with a clean slate.
export class Tutorial {
  static stages = ['entry', 'cover', 'floors', 'glass', 'rescue', 'surrender']

  constructor(step) {
    this.step = step
    this.label = 'Tutorial ' + (step + 1) + ' / ' + Tutorial.stages.length
  }

  // Return an instruction while the player still has work to do. Read the
  // actual simulation, including completed reloads and exits, not key presses.
  instruction(s, bindings, pad, touch, height) {
    const key = action => bindings.name(action, pad)
    const forward = touch ? 'the left stick' : pad ? 'LS' : key('forward')
    const use = touch ? 'CALL' : key('use')
    const p = s.p
    switch (s.sandbox.id) {
      case 'entry':
        if (s.lot) return s.transition ? 'Entering Westbridge Mall…' :
          'Use ' + forward + ' to cross the lot. Press ' + (touch ? 'OPEN' : use) + ' at the doors.'
        break
      case 'cover':
        if (p.low || p.head < 1.2) this.crouched = true
        if (!this.crouched) return 'Crouch behind the kiosk with ' + (touch ? 'LOW' : key('crouch')) + '.'
        if (touch) {
          if (p.low || p.head < 1.4) return 'Tap LOW again to stand.'
        } else if (Math.abs(p.lean) < .18) {
          return (pad ? 'Tap ' : 'Hold ') + key('leanLeft') + ' or ' + key('leanRight') + ' to lean.'
        }
        break
      case 'floors':
        if (p.y >= height) this.upstairs = true
        if (!this.upstairs) return 'Use ' + forward + ' to walk up the escalator to the gallery.'
        if (!this.mapSeen) return (touch ? 'Tap the map icon' : 'Press ' + key('map')) + ' to see both floors. Then resume.'
        break
      case 'glass':
        this.capacity ??= p.mag
        if (p.loading) return 'Wait for the reload to finish.'
        if (p.mag && !s.sandbox.hits) return 'Shots pass through glass. Aim at the paper target with ' +
          (touch ? 'AIM' : key('aim')) + ' and fire with ' + (touch ? 'FIRE' : key('fire')) + '.'
        if (p.mag < this.capacity) {
          if (!p.reserve) return 'Out of ammunition. Open Lessons to retry.'
          return (s.sandbox.hits ? 'Target hit. ' : '') + 'Reload with ' + (touch ? 'R' : key(pad ? 'use' : 'reload')) + '.'
        }
        break
      case 'rescue':
        if (!s.called) return 'Face the sheltered group and tap ' + use + ' to send them to the exit.'
        if (s.evacuated < s.sandbox.population) return s.called + ' directed. Wait for the group to leave. ' +
          s.evacuated + ' / ' + s.sandbox.population + ' safe.'
        break
      case 'surrender':
        if (s.result !== 'Suspect surrendered') return 'Face the suspect within 15 m. Hold ' + use +
          ' until the weapon drops. Do not fire.'
        break
      default: throw Error('Unknown tutorial scene')
    }
  }

  guide(s, bindings, pad, touch, height, openLessons) {
    if (!this.status) {
      const protect = ['rescue', 'surrender'].includes(s.sandbox.id)
      const hint = this.instruction(s, bindings, pad, touch, height)
      if (protect && (s.p.shot || s.losses)) this.status = 'retry'
      else if (hint) return hint
      else this.status = 'passed'
      // Leave time to see the glass hit, last evacuation or weapon drop.
      this.reviewAt = s.timer + .9
    }
    if (s.timer >= this.reviewAt) {
      this.reviewAt = Infinity
      openLessons()
    }
    return this.status === 'retry' ? 'Keep everyone safe. Open Lessons to retry without firing.' :
      'Lesson complete. Open Lessons to continue.'
  }

  static entry(tr) {
    return '<button id="startTutorial" style="grid-column:1/-1;border-left:3px solid white">' +
      '<i>▶</i><span><b>' + tr('Interactive tutorial', 'Tutorial interactivo') + '</b><small>' +
      tr('Six lessons from arrival to a safe surrender', 'Seis lecciones desde la llegada hasta la rendición') +
      '</small></span></button>'
  }

  sheet(tr, demos) {
    const name = index => {
      const scene = demos.find(row => row[0] === Tutorial.stages[index])
      return tr(scene[1], scene[3])
    }
    const button = (id, label) => '<button style="grid-column:1/-1" id="' + id + '"><b>' + label + '</b></button>'
    const last = this.step === Tutorial.stages.length - 1
    const done = last && this.status === 'passed'
    let title = this.label + ' · ' + name(this.step)
    let first = ''
    if (done) title = tr('Tutorial complete', 'Tutorial completado')
    else if (this.status === 'passed') {
      title = tr('Lesson complete', 'Lección completada') + ' · ' + name(this.step) + ' (' + (this.step + 1) + ' / ' + Tutorial.stages.length + ')'
      first = button('nextTutorial', tr('Next lesson', 'Siguiente lección') + ' · ' + name(this.step + 1))
    } else if (this.status === 'retry') title += tr(' · Try again without firing', ' · Inténtalo sin disparar')
    else first = button('resumeTutorial', tr('Resume lesson', 'Reanudar lección'))
    const exit = button('quitTutorial', tr('Return to main menu', 'Volver al menú principal'))
    const retry = button('retryTutorial', tr('Retry lesson', 'Repetir lección'))
    const note = done ? '<p>' + tr('In a live mission, a suspect can fake surrender. Wait for confirmation from Control.',
      'En una misión, el sospechoso puede fingir que se rinde. Espera la confirmación de Control.') + '</p>' : ''
    return '<div class="mrow" role="status" id="lessonStatus">' + title + '</div>' + note +
      '<div class="demos">' + first + (done ? exit + retry : retry + exit) + '</div>'
  }

  static bind(root, active, actions) {
    const attach = (id, handler) => {
      const button = root.querySelector('#' + id)
      if (button) button.onclick = handler
    }
    const run = step => {
      const gun = active?.tutorial ? active.gun : root.querySelector('#demoGun').value
      actions.start(Tutorial.stages[step], gun, step)
    }
    attach('startTutorial', () => run(0))
    attach('resumeTutorial', actions.resume)
    attach('nextTutorial', () => run(active.tutorial.step + 1))
    attach('retryTutorial', () => run(active.tutorial.step))
    attach('quitTutorial', actions.quit)
  }
}

export function patchTutorial(source) {
  const {replace, finish} = edit(source)
  replace('function Q0(A,e){', Tutorial.toString() + '\nfunction Q0(A,e){if(e?.tutorial)return e.tutorial.sheet(A,ia);')
  replace(`return'<div class="demos">'+t+`, `return'<div class="demos">'+Tutorial.entry(A)+t+`)
  replace('B==="sandbox")for(const Je of h.querySelectorAll("[data-demo]"))',
    'B==="sandbox"){Tutorial.bind(h,S,s);for(const Je of h.querySelectorAll("[data-demo]"))')
  replace('s.start(Je.dataset.demo,o("demoGun").value);', 's.start(Je.dataset.demo,o("demoGun").value);}')
  replace('h.querySelector("[data-bind], [data-demo]")', 'h.querySelector("[data-bind], #startTutorial, [data-demo]")')
  replace('async function Qh(A,e){', 'async function Qh(A,e,lesson){')
  replace('const n=A?new U0(A,e):null;', 'const n=A?new U0(A,e):null;if(lesson!=null)n.tutorial=new Tutorial(lesson);')
  replace('await Qh(A.demo?.id,A.demo?.gun)', 'await Qh(A.demo?.id,A.demo?.gun,A.demo?.tutorial?.step)')
  replace('function uE(){', 'function uE(){if(De.sandbox?.tutorial)De.sandbox.tutorial.mapSeen=true;')
  replace('guide(e,t,n,i){', 'guide(e,t,n,i){if(this.tutorial)return this.tutorial.guide(e,t,n,i,Oe,Pa);')
  replace('fn("area","Sandbox / "+', 'fn("area",n.tutorial?.label??"Sandbox / "+')
  replace('fn("features",c?c+" · Features":"Features")', 'fn("features",(c?c+" · ":"")+(n.tutorial?"Lessons":"Features"))')
  return finish()
}

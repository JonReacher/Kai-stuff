"""Offline gameplay check. MODE='CPU Original' exercises both renderers.

The in-memory page freezes time between inputs. Only this isolated profile
has test funds, simulated controller inputs and access to scene objects.
"""
import json
import os
from http.server import HTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright
from serve import Local

html = Path(os.getenv('PAGE', 'Lockdown.html')).read_bytes()
hook = b'requestAnimationFrame(Fh);const A=We==='
end = b'requestAnimationFrame(Fh);\n</script>'
assert html.count(hook) == html.count(end) == 1
html = html.replace(hook, b'requestAnimationFrame(Fh);if(window.stoppedForTest)return;const A=We===')
html = html.replace(end, b"""requestAnimationFrame(Fh);
window.stoppedForTest=true
window.aimTest=()=>({s:De,renderer:et,rig:RA,kit:playerKit,pad:$e,navigate:an.navigate,state:We,settings:It,beam:gunBeam.value,
  async draw(){
    if(!et.cpu){dr();return}
    await new Promise(ok=>{
      const ctx=et.domElement.getContext('2d'),put=ctx.putImageData
      ctx.putImageData=function(...args){put.apply(this,args);ctx.putImageData=put;ok()}
      dr()
    })
  }
})
</script>""")


def check(browser, mode, url):
    page = browser.new_page(viewport={'width': 960, 'height': 540}, has_touch=True)
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:720]) if m.type == 'error' else None)
    settings = dict(videoVersion=1, engine=mode, sound=False, stats=False, quality='Native',
                    sensitivity=108, padSensitivity=92, fov=72, reflections=False)
    page.add_init_script('localStorage.lockdownSettings??=JSON.stringify('+json.dumps(settings)+');'+"""
        Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>2})
        let seed=117;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    """)

    def status(message):
        assert not errors, errors
        print(mode, message, flush=True)

    def change(name, value):
        page.eval_on_selector('#'+name, '''(input,v)=>{
          input.value=v
          input.dispatchEvent(new Event("input",{bubbles:true}))
        }''', value)

    def gameplay(menu):
        page.click('#'+menu+' [data-item=settings]')
        page.click('#categories [data-item=gameplay]')
        page.wait_for_selector('#aimTrial')

    def back():
        page.click('#done')
        page.click('#categories [data-item=back]')

    def shot(name):
        if os.getenv('SHOTS'):
            page.screenshot(path=Path(os.environ['SHOTS']) / ('aim-'+mode+'-'+name+'.png'))

    try:
        page.goto(url)
        gameplay('actions')
        assert page.input_value('#bloodLevel') == '3'
        assert page.text_content('[for=bloodLevel] output') == 'Full'
        page.focus('#bloodLevel')
        page.evaluate("()=>{aimTest().navigate('down');aimTest().navigate('select')}")
        assert page.locator('.damageMap svg').bounding_box()['width'] >= 319
        assert '1.65–1.85×' in page.text_content('.damageMap')
        page.click('.damageMap summary')
        page.focus('#bloodLevel')
        page.evaluate("aimTest().navigate('left')")
        assert page.get_attribute('#bloodLevel', 'aria-valuetext') == 'Half'
        assert page.text_content('[for=bloodLevel] output') == 'Half'
        page.keyboard.press('ArrowLeft')
        assert page.text_content('[for=bloodLevel] output') == '1/4'
        assert page.evaluate('JSON.parse(localStorage.lockdownSettings).bloodLevel') == .5
        page.keyboard.press('ArrowLeft')
        assert page.text_content('[for=bloodLevel] output') == 'None'
        page.keyboard.press('ArrowRight')
        page.keyboard.press('ArrowRight')
        assert page.text_content('[for=bloodLevel] output') == 'Half'
        assert page.input_value('#touchSensitivity') == '108'
        assert page.input_value('#deadzoneAim') == 'off'
        assert not page.is_checked('#tinyDot')
        page.check('#tinyDot')
        assert page.input_value('#stickDeadzone') == '13.5'
        page.select_option('#deadzoneAim', 'hip')
        change('sensitivity', 127)
        change('padSensitivity', 64)
        change('touchSensitivity', 78)
        change('adsSensitivity', 44)
        change('verticalSensitivity', 75)
        change('stickDeadzone', 20.5)
        change('deadzoneRadius', 7)
        assert page.text_content('[for=stickDeadzone] output') == '20.5%'
        box = page.locator('#aimTrial').bounding_box()
        x, y = box['x']+45, box['y']+36
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+16, y-9)
        page.wait_for_function('parseFloat(document.querySelector("#aimTrial b").style.translate)>0')
        page.mouse.up()
        page.wait_for_function('parseFloat(document.querySelector("#aimTrial b").style.translate)===0')
        back()
        page.reload()
        gameplay('actions')
        assert page.input_value('#bloodLevel') == '2'
        assert page.is_checked('#tinyDot')
        assert [page.input_value('#'+key) for key in ['sensitivity', 'padSensitivity', 'touchSensitivity',
                'adsSensitivity', 'verticalSensitivity', 'stickDeadzone', 'deadzoneRadius', 'deadzoneAim']] == [
                '127', '64', '78', '44', '75', '20.5', '7', 'hip']
        for w, h in [(1366,768), (742,640), (844,390), (390,844), (320,568)]:
            page.set_viewport_size(dict(width=w, height=h))
            assert page.eval_on_selector('#details .fields','e=>e.scrollWidth<=e.clientWidth+1')
            page.locator('#resetAim').scroll_into_view_if_needed()
            assert page.eval_on_selector('#resetAim','e=>e.getBoundingClientRect().bottom<=innerHeight')
        page.set_viewport_size(dict(width=960, height=540))
        back()
        status('Title settings, migration, saving, drag preview and narrow panels passed')

        original = page.evaluate('localStorage["lockdownCareer.v1"]')
        page.click('#armory')
        page.click('[data-pick=custom9]')
        page.click('[data-pick=micro]')
        assert page.is_disabled('#buy')
        page.click('#tryGear')
        page.wait_for_selector('#hud')
        assert page.evaluate('aimTest().s.sandbox.id==="range" && aimTest().kit.gun.id==="custom9" && aimTest().rig.optic')
        page.evaluate("""()=>{
          const {space,routes}=aimTest().s
          for(const [cx,cz,yaw] of [[-2.7,-25,1.1],[3.8,-31,-.58]]){
            const c=Math.cos(yaw),s=Math.sin(yaw)
            const point=(u,v)=>({x:cx+c*u+s*v,z:cz-s*u+c*v,y:0})
            const across=(v,y)=>{
              const {x,z}=point(-2,v)
              return space.ray(x,y,z,4*c,0,-4*s,1,true)
            }
            if(across(2,1.6)!==1||across(2,.9)>=.5||across(0,1.8)>=.5)throw Error('Car cover')
            const p=point(3.4,0)
            for(let i=0;i<20;i++)space.move(p,-.08*c,.08*s)
            if(p.y!==.24||routes.near(p).y!==.24)throw Error('Step onto car display')
            for(let i=0;i<20;i++)space.move(p,-.05*c+.04*s,.05*s+.04*c)
            if((p.x-cx)*c-(p.z-cz)*s<1.3||(p.x-cx)*s+(p.z-cz)*c<.75)throw Error('Slide along car')
          }
          for(const [x,z] of [[-2.55,33],[1.51,-40],[-.6,-3]]){
            const depth=(u,y)=>space.ray(x+u,y,z+2,0,0,-1,4,true)
            if(depth(-.4,1.5)!==4||depth(0,1.55)>2.2||depth(2.1,2.5)>=2||
               depth(2.31,1.17)>1||!space.blocked(x-2.9,z,0))throw Error('Kiosk collision')
          }
          if(space.ray(0,.5,45,0,0,-1,2)>1.1||space.ray(.2,.5,45,0,0,-1,2)!==2)
            throw Error('Range stand')
        }""")
        status('Car platforms, kiosk gaps and range supports passed')
        page.keyboard.press('Backquote')
        page.click('#pauseList [data-item=quit]')
        page.wait_for_selector('#armory')
        assert page.evaluate('localStorage["lockdownCareer.v1"]') == original
        status('Free range trial preserved the original career')

        page.evaluate("""()=>{
            const key='lockdownCareer.v1', data=JSON.parse(localStorage[key])
            data.balance=5000
            localStorage[key]=JSON.stringify(data)
        }""")
        page.click('#armory')
        page.click('[data-pick=custom9]')
        assert page.locator('[data-pick]:visible').count() == 23
        page.click('[data-pick=compact]')
        assert page.is_disabled('#buy')
        for item in ['custom9','micro','longcan','compact','bridge','shroud','flood','laser','mag']:
            page.click('[data-pick='+item+']')
            page.click('#buy')
        assert page.locator('.specs b').all_text_contents() == [
            '9×19 mm', '22 / 68', '38', '400 rpm', '1.85 s', '227 ms', '2.52°']
        assert page.locator('.gunArt img').count() == 6
        # Use a different point to avoid the menu's double-tap filter.
        page.click('#buy', position={'x': 20, 'y': 14})
        assert page.locator('.specs b').nth(1).text_content() == '17 / 68'
        assert page.locator('.gunArt img').count() == 5
        page.click('#buy')
        shot('armory')
        save = page.evaluate('JSON.parse(localStorage["lockdownCareer.v1"])')
        assert save['builds']['custom9'] == ['bridge','shroud','flood','laser','mag']
        page.keyboard.press('Escape')
        page.click('#sandbox')
        assert page.locator('#sandboxWeapon option').count() == 10
        assert page.input_value('#sandboxWeapon') == 'custom9'
        fields = page.evaluate("""()=>{
          const {navigate}=aimTest(),seen=[]
          document.querySelector('#startTutorial').focus()
          for(let i=0;i<6;i++){navigate('up');seen.push(document.activeElement.id)}
          for(let i=0;i<6;i++){navigate('down');seen.push(document.activeElement.id)}
          return seen
        }""")
        slots = ['sandboxWeapon', 'sandbox-sight', 'sandbox-barrel', 'sandbox-magazine', 'sandbox-laser', 'sandbox-flashlight']
        assert fields == slots[::-1]+slots[1:]+['startTutorial'], fields
        page.select_option('#sandboxWeapon', 'revolver')
        assert page.locator('#sandboxLoadout select').count() == 3
        page.focus('#sandboxWeapon')
        page.evaluate("()=>{const {navigate}=aimTest();navigate('down');navigate('right');navigate('down');navigate('right')}")
        assert [page.input_value('#sandbox-'+key) for key in ['sight','barrel']] == ['optic','comp']
        page.select_option('#sandboxWeapon', 'custom9')
        assert page.evaluate('JSON.parse(localStorage["lockdownCareer.v1"])') == save
        status('Controller reaches every Sandbox slot and can fit unowned equipment without changing the career')
        page.click('[data-demo=range]')
        page.wait_for_selector('#hud')
        assert 'Custom Glock' in page.text_content('#weaponName')
        assert page.evaluate('!!aimTest().renderer.cpu') == (mode == 'CPU')
        assert page.evaluate('aimTest().kit.light==="flood"&&aimTest().kit.suppressed')
        status('Stock purchase, fitting all slots and swapping parts passed')

        page.keyboard.press('Backquote')
        gameplay('pauseList')
        assert page.text_content('[for=bloodLevel] output') == 'Half'
        change('bloodLevel', 0)
        assert page.text_content('[for=bloodLevel] output') == 'None'
        assert page.evaluate('aimTest().s.settings.bloodLevel') == 0
        page.select_option('#deadzoneAim', 'always')
        change('deadzoneRadius', 6)
        shot('pause')
        back()
        page.click('#pauseList [data-item=resume]')
        page.wait_for_selector('#hud')
        assert page.evaluate('aimTest().state') == 'play'
        assert page.evaluate('aimTest().settings.deadzoneAim') == 'always'
        rates = page.evaluate("""()=>{
          const {s,pad}=aimTest(),a=s.freeAim,view=document.querySelector('#view')
          const touch=(name,x)=>view.dispatchEvent(new TouchEvent(name,{cancelable:true,changedTouches:[
            new Touch({target:view,identifier:1,clientX:x,clientY:85})]}))
          touch('touchstart',100);touch('touchmove',104);touch('touchend',104)
          const swipe=a.pendingYaw
          const sample=x=>pad.sample([{mapping:'standard',index:0,id:'Xbox Controller',connected:true,
            buttons:Array.from({length:17},()=>({value:0,pressed:false})),axes:[.2,0,x,0]}])
          sample(.2)
          const dead=[pad.mx,pad.rx]
          sample(1)
          pad.play(s,{},.01)
          const stick=a.pendingYaw-swipe
          pad.sample([])
          s.look(4,0)
          return [swipe,stick,a.pendingYaw-swipe-stick,...dead,s.p.yaw]
        }""")
        assert abs(rates[0]+4*2.25*78*.000022) < 1e-8, rates
        assert abs(rates[1]+.01*1430*95*.64*.000022) < 1e-8, rates
        assert abs(rates[2]+4*127*.000022) < 1e-8, rates
        assert rates[3] > 0 and rates[4:] == [0,0], rates
        status('Pause, resume, touch, mouse, simulated right stick and independent drift filter passed')

        hit = page.evaluate("""async()=>{
          const {s,rig,renderer,beam,draw}=aimTest()
          const a=s.freeAim
          const [x,z]=s.sandbox.targets.positions.find(([x])=>x>0)
          const angle=Math.atan2(x-s.p.x,s.p.z-z)
          s.move(.03,{})
          const hip=[a.yaw,a.pendingYaw]
          for(let j=0;j<45;j++)s.move(.03,{aim:true})
          const centered=[a.yaw,a.pendingYaw]
          const gain=.000022*s.settings.sensitivity*(1-s.p.ads*(1-s.settings.adsSensitivity/100))
          s.look((angle+s.p.yaw)/gain,0)
          for(let j=0;j<8;j++)s.move(.03,{aim:true})
          await draw()
          const center=id=>{const r=document.getElementById(id).getBoundingClientRect();return r.x+.5*r.width}
          rig.scene.updateMatrixWorld()
          const gun=rig.scene.getObjectByName('PlayerGun')
          const point=gun.position.clone().set(0,gun.userData.aim,0)
          const px=(gun.localToWorld(point).project(rig.camera).x+1)*innerWidth*.5
          const dot=center('dot')
          const result={hip,centered,dot,px,beam:beam[0]/renderer.domElement.width*innerWidth,
            live:beam[3],target:x,ads:a.yaw,alpha:+document.getElementById('dot').style.opacity}
          s.shoot();s.tick(.016,{aim:true});await draw()
          return {...result,hits:s.sandbox.hits,impact:s.impactMatrix.elements[12],marker:center('hit'),
            dotShift:document.querySelector('#aimDot').style.translate,
            hitShift:document.querySelector('#hit').style.translate,ammo:s.p.mag}
        }""")
        assert hit['hits'] == 1 and hit['ammo'] == 21 and abs(hit['impact']-hit['target']) < .06, hit
        assert hit['dot'] > 482 and hit['marker'] > 482 and hit['alpha'] > .95, hit
        assert abs(hit['dot']-hit['px']) < .2 and abs(hit['dot']-hit['beam']) < .1 and hit['live'] > .5, hit
        assert hit['dotShift']==hit['hitShift'] and hit['ads'] < 0, hit
        assert all(n < 0 for n in hit['hip']) and hit['centered'] == [0,0], hit
        status('Offset sight, projected beam, target impact and hit marker passed')

        page.keyboard.press('Backquote')
        gameplay('pauseList')
        page.select_option('#deadzoneAim', 'hip')
        back()
        page.click('#pauseList [data-item=resume]')
        page.wait_for_selector('#hud')
        hip = page.evaluate("""async()=>{
          const {s,draw}=aimTest(),a=s.freeAim,p=s.p
          for(let i=0;i<40;i++)s.tick(.03,{})
          s.look(-24,3)
          const ray=p.yaw+a.yaw+a.pendingYaw
          s.tick(.05,{})
          const shifted=a.yaw
          for(let i=0;i<32;i++)s.tick(.03,{aim:true})
          await draw()
          return [shifted,a.yaw,p.yaw-ray,document.querySelector('#dot').style.translate]
        }""")
        assert abs(hip[0])>.03 and hip[1]==0 and abs(hip[2])<1e-8 and hip[3]=='', hip
        page.keyboard.press('Backquote')
        gameplay('pauseList')
        page.click('#resetAim')
        assert page.input_value('#bloodLevel') == '0'
        assert not page.is_checked('#tinyDot')
        assert page.input_value('#deadzoneAim') == 'off'
        assert page.input_value('#sensitivity') == '95'
        assert page.input_value('#stickDeadzone') == '13.5'
        assert page.evaluate('JSON.parse(localStorage.lockdownSettings).sound') is False
        assert page.evaluate('JSON.parse(localStorage["lockdownCareer.v1"])') == save
        status('Hip-only recenter and scoped reset passed')
    finally:
        if errors:
            print('Browser errors', errors)
        page.close()


with HTTPServer(('127.0.0.1', 0), Local) as server:
    server.body = html
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            for engine in os.getenv('MODE', 'CPU').split():
                args = ['--disable-gpu'] if engine=='CPU' else ['--enable-unsafe-swiftshader','--enable-webgl','--use-angle=swiftshader']
                browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'), args=args)
                try:
                    check(browser, engine, f'http://127.0.0.1:{server.server_port}/')
                finally:
                    browser.close()
    finally:
        server.shutdown()

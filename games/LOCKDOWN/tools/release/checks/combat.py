"""Check an injury, treatment and containment and subsequent blood loss on the offline release."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright
from serve import goto

# Stop the simulation clock between explicit steps. These hooks are only in
# the test response, never in the saved HTML or the hosted build.
html = Path(os.getenv('PAGE', 'Lockdown.html')).read_bytes()
for old, new in [
    (b'requestAnimationFrame(Fh);const A=We===',
     b'requestAnimationFrame(Fh);if(window.frozen)return;const A=We==='),
    (b'chooseBarricade(De.lastRoom)', b'chooseBarricade(De.lastRoom,()=>0)'),
    (b'requestAnimationFrame(Fh);\n</script>',
     b'requestAnimationFrame(Fh);window.frozen=true;window.check=()=>({s:De,rig:RA,wound,draw:dr});\n</script>')
]:
    assert html.count(old) == 1
    html = html.replace(old, new)


def check(browser, mode):
    page = browser.new_page(viewport={'width': 864, 'height': 486})
    page.set_default_timeout(120000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    settings = dict(engine=mode, videoVersion=1, quality='Native', sound=False, stats=False)
    save = dict(version=3, guns=['g17', 'deagle'], equipped='deagle', balance=0,
                completed=0, bestGrade=None, builds=dict(g17=[], deagle=['laser']),
                attachments=dict(g17=[], deagle=['laser']))
    page.add_init_script('localStorage.lockdownSettings=JSON.stringify('+json.dumps(settings)+');'
                         'localStorage["lockdownCareer.v1"]=JSON.stringify('+json.dumps(save)+');'
                         'Object.defineProperty(navigator,"hardwareConcurrency",{get:()=>2});'
                         'let seed=42;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)')
    try:
        goto(page, html)
        page.click('#deploy')
        page.select_option('#missionMap', 'restaurant')
        page.click('#startMission')
        page.wait_for_selector('#hud')
        injury = page.evaluate("""()=>{
          const {s,rig,wound,draw}=check(),p=s.p
          wound(s,p,73)
          for(let i=0;i<10;i++)s.tick(.05,{KeyW:true,ShiftLeft:true})
          draw()
          return [p.downed,p.head<.6,p.run<.01,Math.hypot(p.vx,p.vz)<.6,
            document.querySelector('#injury').textContent,rig.scene.getObjectByName('Laser beam').visible]
        }""")
        assert injury == [True, True, True, True, 'Downed', True], injury
        treated = page.evaluate("""()=>{
          const {s,rig,draw}=check(),p=s.p
          for(let i=0;i<5;i++)s.tick(.05,{bandage:true})
          draw()
          const hidden=!rig.scene.getObjectByName('Laser beam').visible
          for(let i=0;i<48;i++)s.tick(.05,{bandage:true})
          return [hidden,p.downed,p.bleed,p.head>1.5,p.aid.bandage]
        }""")
        assert treated == [True, False, 0, True, 1], treated
        shot = page.evaluate("""()=>{
          const {s,rig,draw}=check(),p=s.p,e=s.enemy
          Object.assign(p,{x:-11.3,z:4.84,yaw:-Math.PI/2,pitch:0})
          // Keep this injury and handoff fixture out of a random firefight.
          // Acquiring a target shortens cool to the reaction time. The
          // reload clock survives that transition and gates return fire.
          e.reloadTime=10
          for(let i=0;i<21;i++)s.tick(.05,{KeyF:true,aim:true})
          for(let i=0;i<40&&!s.visible(e);i++)s.tick(.05,{aim:true})
          s.tick(.05,{aim:true})
          const distance=Math.hypot(p.x-e.x,p.z-e.z)
          p.yaw=Math.atan2(p.x-e.x,p.z-e.z)
          p.pitch=Math.atan2(e.y+1.13-e.low*.42-p.y-p.head,distance)
          s.move(.01,{aim:true})
          draw()
          const gun=rig.scene.getObjectByName('PlayerGun').parent
          const before=gun.position.z
          s.shoot()
          s.tick(.02,{aim:true})
          draw()
          return [e.hp<10&&e.hp>9&&e.bleed>0,e.state,e.downed,s.post?.needsAid,s.post?.downed,s.result,
            gun.position.z-before>.08,!!e.ragdoll,!e.gun.visible,
            s.effects.some(group=>group.children.some(m=>m.name==='mist'&&m.visible))]
        }""")
        assert shot == [True, 'down', True, True, True, 'Suspect downed', True, True, True, True], shot
        after = page.evaluate("""()=>{
          const {s,draw}=check(),mag=s.p.mag,post=s.post
          for(let i=0;i<30;i++)s.tick(.05,{})
          s.p.pitch=.55
          s.move(.01,{})
          s.shoot()
          for(let i=0;i<2;i++){s.tick(.05,{KeyF:true});s.tick(.05,{})}
          const live=s.p.mag===mag-1&&s.enemy.hp<6&&s.enemy.hp>0&&s.enemy.bleed>0
          for(let i=0;i<40;i++)s.tick(.05,{})
          draw()
          const stable=live&&s.post===post&&!post.downed&&!s.enemy.hp&&!s.enemy.bleed
          for(let i=0;i<26&&!s.finished;i++)s.tick(.05,{KeyF:true})
          return [stable,s.post.medical,s.finished]
        }""")
        assert after == [True, True, True], after
        page.wait_for_selector('#incidentResult')
        assert 'Threat stopped' in page.text_content('#incidentResult')
        assert page.text_content('#scoreLine strong') in ['A', 'B']
        assert page.evaluate('JSON.parse(localStorage["lockdownCareer.v1"]).completed===1')
        assert not errors, errors
        print(mode, 'Officer crawl, treatment, laser, kick, impact, downing and medical handoff passed', flush=True)
    finally:
        if errors:
            print('Browser errors', errors)
        page.close()


with sync_playwright() as playwright:
    for engine in os.getenv('MODE', 'CPU').split():
        args = ['--disable-gpu'] if engine == 'CPU' else ['--enable-unsafe-swiftshader', '--enable-webgl', '--use-angle=swiftshader']
        browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'), args=args)
        try:
            check(browser, engine)
        finally:
            browser.close()

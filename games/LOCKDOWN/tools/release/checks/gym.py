"""Exercise the compiled offline mission, including combat, replay and redeploy."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from serve import goto

html = Path(os.getenv('PAGE', 'Lockdown.html')).read_bytes()
for old, new in [
    (b'requestAnimationFrame(Fh);const A=We===', b'requestAnimationFrame(Fh);if(window.frozen)return;const A=We==='),
    (b'requestAnimationFrame(Fh);\n</script>',
     b'requestAnimationFrame(Fh);window.frozen=true;window.check=()=>({s:De,wound,draw:dr,playerVolley,playerKit,Te,et});\n</script>')
]:
    assert html.count(old) == 1
    html = html.replace(old, new)


def exercise(browser, mode):
    page = browser.new_page(viewport={'width': 900, 'height': 510})
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    settings = dict(engine=mode, videoVersion=1, quality='Native', sound=True, stats=False)
    page.add_init_script('localStorage.lockdownSettings=JSON.stringify('+json.dumps(settings)+');'
                         'Object.defineProperty(navigator,"hardwareConcurrency",{get:()=>2});'
                         'let seed=42;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)')
    try:
        goto(page, html)
        page.context.set_offline(True)
        page.click('#deploy')
        page.select_option('#missionMap', 'gym')
        page.click('#startMission')
        page.wait_for_selector('#hud')
        assert page.evaluate('!!check().et.cpu') == (mode == 'CPU')
        result = page.evaluate("""()=>{
          const {s,draw,playerVolley,playerKit,wound,Te}=check()
          const room=s.barricade, p=s.p, a=room.carrier
          window.roster=room.threats.map(b=>[b.x,b.z])
          const door=s.space.doors.find(d=>d.label==='Concourse')
          Object.assign(p,{x:door.x,z:door.z+1.36,yaw:0})
          s.tick(.05,{KeyF:true})
          for(let i=0;i<10;i++)s.tick(.05,{})
          if(door.progress!==1||s.space.blocked(door.x,door.z))throw Error('Door failed')
          // Clear the firing lane, face a real armored model, and send
          // one round to its plate and another through its animated head.
          const target=room.threats.find(b=>b.armored)
          const place=(e,x,z)=>{
            Object.assign(e,{x,z,yaw:0,speed:0})
            e.root.visible=true
            e.animate(.02,true)
            e.root.updateMatrixWorld(true)
            e.syncGear?.()
          }
          for(const e of room.threats)if(e.room.type==='court')place(e,-12,-6)
          Object.assign(p,{x:0,z:0,yaw:0,pitch:0})
          s.move(.01,{})
          place(target,0,-5)
          const shoot=point=>playerVolley(s,playerKit,s.camera.position,point.sub(s.camera.position).normalize())
          const hp=target.hp
          shoot(Te(0,1.23,-5))
          const torso=target.hp
          shoot(target.j.Head.getWorldPosition(Te()).lerp(target.j.HeadTop_End.getWorldPosition(Te()),.44))
          place(a,5,-12)
          const other=room.threats.find(b=>!b.vest&&b!==target)
          place(other,6,-12)
          const blastSounds=[]
          const play=s.sound.weapon.bind(s.sound)
          s.sound.weapon=(key,...args)=>{if(key==='blast')blastSounds.push(key);play(key,...args)}
          shoot(Te(5,1.17,-12))
          draw()
          if(!room.exploded||!a.ragdoll||!other.ragdoll||p.hp!==100)throw Error(JSON.stringify([room.exploded,!!a.ragdoll,!!other.ragdoll,p.hp,target.hp,torso]))
          room.detonate(s,a)
          return [hp,torso>=78&&torso<=82,target.hp,!!target.ragdoll,blastSounds.length,s.losses,!!s.post]
        }""")
        assert result == [120, True, 0, True, 1, 0, False], result
        progress = page.evaluate("""()=>{
          const {s,wound,draw,Te}=check(),room=s.barricade
          for(const e of room.threats)if(!e.ragdoll)wound(s,e,120,undefined,Te(0,0,1))
          for(let i=0;i<29;i++)s.tick(.05,{KeyF:true})
          if(s.post||s.finished||room.remaining)throw Error('Reports bypassed')
          for(const a of room.casualties){
            Object.assign(s.p,{x:a.x,z:a.z})
            s.tick(.05,{})
            s.tick(.05,{KeyF:true})
            s.tick(.05,{KeyF:true})
          }
          draw()
          return [room.reports,!!s.post,s.finished,s.losses]
        }""")
        assert progress == [5, True, False, 0], progress
        page.evaluate("""()=>{
          const {s}=check()
          Object.assign(s.p,s.space.spawn)
          s.tick(.05,{})
          for(let i=0;i<26&&!s.finished;i++)s.tick(.05,{KeyF:true})
        }""")
        page.wait_for_selector('#incidentResult')
        assert 'Gym secured' in page.text_content('#incidentResult'), page.text_content('#incidentResult')
        assert page.evaluate('JSON.parse(localStorage["lockdownCareer.v1"]).completed===1')
        page.click('#replay')
        page.wait_for_selector('#missionReplay')
        page.click('#missionReplay .return')
        page.click('#retry')
        assert page.input_value('#missionMap') == 'gym'
        page.click('#startMission')
        page.wait_for_selector('#hud')
        close = page.evaluate("""()=>{
          const {s,draw}=check(),room=s.barricade,a=room.carrier
          if(JSON.stringify(roster)===JSON.stringify(room.threats.map(b=>[b.x,b.z])))throw Error('Repeated deployment')
          Object.assign(a,{x:0,z:-5})
          Object.assign(s.p,{x:0,z:-2.5})
          for(let i=0;i<12&&!s.finished;i++)s.tick(.05,{})
          draw()
          return [room.exploded,s.p.hp,s.finished,room.reports]
        }""")
        assert close == [True, 0, True, 0], close
        assert not errors, errors
        print(mode, 'gym armor, both vest triggers, reports, score, replay and redeploy passed', flush=True)
    finally:
        if errors:
            print('Browser errors', errors)
        page.close()


with sync_playwright() as pw:
    for engine in os.getenv('MODE','CPU Original').split():
        args = ['--disable-gpu'] if engine == 'CPU' else ['--enable-unsafe-swiftshader', '--enable-webgl', '--use-angle=swiftshader']
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'), args=args)
        try:
            exercise(browser, engine)
        finally:
            browser.close()

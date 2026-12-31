from playwright.sync_api import sync_playwright
import json,os,sys
from pathlib import Path
root=Path.cwd()
upload=root/'.release/before.html'
width=832
with sync_playwright() as p:
 br=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--enable-webgl','--use-angle=swiftshader'])
 for label in os.getenv('ORDER','before after').split():
  stage=label!='before'
  text=(root/'Lockdown.html' if stage else upload).read_text()
  text=text.replace('requestAnimationFrame(Fh);const A=We===','requestAnimationFrame(Fh);if(window.frozen)return;const A=We===').replace('requestAnimationFrame(Fh);\n</script>', '''requestAnimationFrame(Fh);
 window.frozen=true;
 window.testView=()=>({s:De,cam:uA,r:et,render:dr,world:De.world})
 </script>''')
  text=text.replace('ue=performance.now();if(de&&','ue=window.tm||1000;if(de&&')
  text=text.replace('get busy(){return !!flight}', 'get busy(){return !!flight},get info(){return {blocked:blacklisted,lanes:lanes.length,ready:lanes.every(x=>x.ready),mb:n.buffer.byteLength>>20}}')
  pg=br.new_page(offline=False,viewport={'width':width,'height':width*9//16})
  pg.set_default_timeout(60000)
  pg.on('pageerror',lambda e:print('ERROR',e,flush=True))
  pg.on('console',lambda m:print(m.type,m.text[:500],flush=True) if m.type in ['error','warning'] else None)
  pg.add_init_script('''(()=>{
    localStorage.lockdownSettings=JSON.stringify({videoVersion:1,quality:'Native',engine:'Fast',reflections:false,sound:false})
    let seed=931;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

    const raw=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(name,opt){return name==='webgl2'?null:raw.apply(this,arguments)}
    window.Worker=class extends Worker{
     constructor(...args){super(...args);this.addEventListener('error',e=>console.error('worker error',e.message,e.lineno))}
    }
  })()''')
  from serve import goto
  goto(pg,text)
  assert 'window.testView' in text
  for i,scene in enumerate(sys.argv[1:] or ['free','range','glass','rescue','physics']):
   if i:pg.keyboard.press('Tab')
   else:pg.locator('#sandbox').click()
   pg.locator('#demoGun').select_option('aug')
   pg.locator('[data-demo='+scene+']').click()
   pg.locator('#hud').wait_for(state='visible')
   pg.wait_for_timeout(450)
   print(label,scene,pg.evaluate('()=>[navigator.hardwareConcurrency,navigator.deviceMemory,testView().r.cpu,testView().r.info]'),flush=True)
   out=pg.evaluate("""async scene=>{
    const {s,cam,render}=testView()
    let states=[],times=[],start=performance.now()
    const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,'0')).join('')
    const encode=d=>new TextEncoder().encode(JSON.stringify(d))
    const trees=await hash(encode(s.routes.trees))
    const rays=new Float64Array(15000)
    for(let i=0;i<rays.length;i++)rays[i]=s.space.ray(Math.sin(i)*24,i%9,Math.cos(i*.423)*58,i%23===0?0:Math.sin(i*.13),i%43===0?0:Math.cos(i*.1),i%7===0?0:Math.sin(i*.084),i%2?1:160,i%17>8)
    let ray=await hash(rays)
    for(let i=0;i<600;i++){
     s.look(2*Math.sin(i*.072),1*Math.cos(i*.1))
     if(i%81===17)s.shoot()
     if(i===415)s.reload()
     let t=performance.now()
     s.tick([.033,.025,.017,.045][i%4],{KeyW:i<230,KeyD:i>360&&i<422,KeyF:i%75===0,ShiftLeft:i>105&&i<168})
     times.push(performance.now()-t)
     if(i%5===0)states.push([Object.values(s.p),s.timer,s.losses,s.evacuated,s.result,s.actors.map(a=>[a.x,a.y,a.z,a.yaw,a.state,a.hp,a.goal?.i,a.root.visible,a.cursor,a.speed,a.model.skeleton.bones[0].matrixWorld.elements.slice()])])
    }
    return {ray,trees,state:await hash(encode(states)),times,result:s.result}
   }""",scene)
   print(label,scene,out['state'],out['ray'],out['result'] if 'result' in out else 'open',round(sum(out['times']),2),flush=True)
   dest=root/'.release'/f"sim-{label}-{scene}.json"
   dest.write_text(json.dumps(out))
   if stage:
    old=json.loads(dest.with_name('sim-before-'+scene+'.json').read_text())
    for k in ('ray','trees','state'):assert old[k]==out[k],k
  pg.close()
 br.close()

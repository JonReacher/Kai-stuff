from playwright.sync_api import sync_playwright
import json,os,sys,statistics
from pathlib import Path
root=Path.cwd()
# The historical Smooth pass is pixel-identical. LAPTOP compares the two
# releases' actual default rendering costs, which intentionally differ.
laptop=bool(os.getenv('LAPTOP'))
upload=root/os.getenv('BASELINE','.release/smooth.html' if laptop else '.release/before.html')
release=root/os.getenv('PAGE','Lockdown.html' if laptop else '.release/smooth.html')
width=int(os.getenv('WIDTH',1920))
sample=int(os.getenv('SAMPLE',144))
with sync_playwright() as p:
 args=['--disable-accelerated-2d-canvas','--disable-gpu'] if laptop else ['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--enable-webgl','--use-angle=swiftshader']
 br=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=args)
 for label in os.getenv('ORDER','before after').split():
  stage=label!='before'
  text=(release if stage else upload).read_text()
  text=text.replace('requestAnimationFrame(Fh);const A=We===','requestAnimationFrame(Fh);if(window.frozen)return;const A=We===').replace('requestAnimationFrame(Fh);\n</script>', '''requestAnimationFrame(Fh);
 window.frozen=true;
 window.testView=()=>({s:De,cam:uA,r:et,render:dr,world:De.world})
 </script>''')
  text=text.replace('ue=performance.now();if(de&&','ue=window.tm||1000;if(de&&')
  if 'BASELINE' in os.environ:
   # Modern releases allocate different numbers of Three.js objects during
   # loading. Seed at deployment for matching sandbox actors and shot spread.
   assert text.count('if(De.begin(n,plan)')==1
   text=text.replace('if(De.begin(n,plan)','window.resetSceneSeed();if(De.begin(n,plan)')
  text=text.replace('get busy(){return !!flight}', 'get busy(){return !!flight},get info(){return {blocked:blacklisted,lanes:lanes.length,ready:lanes.every(x=>x.ready),mb:n.buffer.byteLength>>20}}')
  pg=br.new_page(offline=False,viewport={'width':width,'height':width*9//16})
  pg.set_default_timeout(60000)
  pg.on('pageerror',lambda e:print('ERROR',e,flush=True))
  pg.on('console',lambda m:print(m.type,m.text[:500],flush=True) if m.type in ['error','warning'] else None)
  settings={'sound':False}
  if not laptop:settings.update(videoVersion=1,quality='Native',engine='Fast',reflections=False)
  pg.add_init_script('localStorage.lockdownSettings=JSON.stringify('+json.dumps(settings)+');')
  pg.add_init_script('''(()=>{
    let seed=931;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.resetSceneSeed=()=>{seed=931}

    const raw=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(name,opt){return name==='webgl2'?null:raw.apply(this,arguments)}
    window.Worker=class extends Worker{
     constructor(...args){super(...args);this.addEventListener('error',e=>console.error('worker error',e.message,e.lineno))}
    }
  })()''')
  if laptop:
   pg.add_init_script('''Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4})
    Object.defineProperty(navigator,'deviceMemory',{get:()=>4})''')
  from serve import goto
  goto(pg,text)
  assert 'window.testView' in text
  for i,scene in enumerate(sys.argv[1:] or ['free','entry','physics']):
   if i:pg.keyboard.press('Tab')
   else:pg.locator('#sandbox').click()
   pg.locator('#demoGun').select_option('aug')
   pg.locator('[data-demo='+scene+']').click()
   pg.locator('#hud').wait_for(state='visible')
   # The synchronous timing loop would otherwise starve the worker's ready
   # message on machines where loading the larger packs takes over 450 ms.
   if laptop:
    pg.wait_for_function('''()=>{
      const info=testView().r.info
      return info.blocked || info.lanes>0 && info.ready
    }''')
   else:
    pg.wait_for_timeout(450)
   print(label,scene,pg.evaluate('()=>[navigator.hardwareConcurrency,navigator.deviceMemory,testView().r.cpu,testView().r.info]'),flush=True)
   out=pg.evaluate('''async sample=>{
    const {s,r,cam,render}=testView(),canvas=r.domElement
    const now=()=>performance.now(),stats=[],pixels=[]
    const draw=async()=>{
      let ready;const until=new Promise(ok=>{ready=ok})
      const ctx=canvas.getContext('2d'),put=ctx.putImageData
      ctx.putImageData=function(...args){const result=put.apply(this,args);ctx.putImageData=put;ready();return result}
      render()
      await until
    }
    const hash=async k=>{
      const d=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
      const h=await crypto.subtle.digest('SHA-256',d)
      pixels.push([k,Array.from(new Uint8Array(h).slice(0,8),v=>v.toString(16).padStart(2,'0')).join('')])
    }
    window.tm=1000
    const stops=[]
    for(let i=0;i<sample+10;i++){
     window.tm+=45
     let begin=now()
     if(i%37===11)s.shoot()
     s.look(21*Math.sin(i*.075),2.75*Math.cos(i*.15))
     s.tick(1/30,{KeyW:i%43<31});const sim=now()-begin
     await draw()
     let total=now()-begin
     if(i>=10)stats.push([total,sim])
     if(i>=10&&i%9===0){
      const fixed=[]
      for(let j=0;j<4;j++){const t=now();await draw();fixed.push(now()-t)}
      stops.push(fixed)
     }
     if(i%27===1)await hash(i)
    }
    const fixed=[]
    for(let i=0;i<15;i++){window.tm+=45;let begin=now();await draw();fixed.push(now()-begin)}
    await hash(-1)
    return {stats,pixels,fixed,stops,info:r.info,canvas:[canvas.width,canvas.height]}
   }''',sample)
   print('times',*[round(statistics.mean(x),2) for x in zip(*out['stats'])], 'fixed',round(statistics.mean(out['fixed'][2:]),2),'pixels',out['pixels'],out.get('info'),out['canvas'],flush=True)
   (root/'.release'/f"{label}-{scene}.json").write_text(json.dumps(out))
   if laptop:
    assert not out['info']['blocked']
    lanes=1 if stage or 'BASELINE' in os.environ else 2
    assert out['info']['lanes']==lanes and out['info']['ready']
    if stage: assert out['canvas'][0]<=1024
   elif stage:
    ref=json.loads((root/'.release'/f"before-{scene}.json").read_text())
    assert ref['pixels']==out['pixels'],scene
  pg.close()
 br.close()

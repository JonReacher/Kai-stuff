from pathlib import Path
from playwright.sync_api import sync_playwright
from serve import goto
import os
html=Path('Lockdown.html').read_bytes()
with sync_playwright() as p:
 br=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--enable-webgl','--use-angle=swiftshader'])
 for engine in os.getenv('MODE','Fast forcegpu').split():
  gpu=engine=='Original' or engine=='forcegpu'
  w=944 if gpu else 1920
  pg=br.new_page(viewport={'width':w,'height':w*9//16})
  errors=[];requests=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
  pg.on('request',lambda req:requests.append(req.url[:120]))
  init='''window.workers=0;window.deliveries=0;window.frames=0;window.failures=0;
  const context=HTMLCanvasElement.prototype.getContext
  const put=CanvasRenderingContext2D.prototype.putImageData
  CanvasRenderingContext2D.prototype.putImageData=function(...args){if(this.canvas.closest('#view'))window.frames++;return put.apply(this,args)}
  window.Worker=class extends Worker{
   constructor(...args){super(...args);workers++;this.addEventListener('message',e=>{if(e.data.result)deliveries++});this.addEventListener('error',e=>{failures++;console.error('worker error '+e.message)})}
   terminate(){workers--;super.terminate()}
  };'''
  if engine=='Original':init+='''localStorage.lockdownSettings=JSON.stringify({videoVersion:1,quality:'Native',engine:'Original',reflections:true,sound:false})'''
  elif engine=='forcegpu':init+='''HTMLCanvasElement.prototype.getContext=function(name,opts){if(name==='webgl2'&&opts)opts.failIfMajorPerformanceCaveat=false;return context.apply(this,arguments)}
  const get=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===37446?'test hardware':get.apply(this,arguments)}'''
  elif engine=='drop':init+='''const w=window.Worker; window.Worker=class extends w {postMessage(data,...args){if(data.job){queueMicrotask(()=>this.onerror?.({preventDefault(){}}));return}super.postMessage(data,...args)}};'''
  elif engine=='unavailable':init+='''window.Worker=class{constructor(){throw Error('no workers')}}'''
  if engine!='Original' and not os.getenv('AUTO'):
   init+=";localStorage.lockdownSettings=JSON.stringify({videoVersion:1,quality:'Native',engine:'Fast',reflections:"+('true' if os.getenv('REFLECT') else 'false')+",sound:true})"
  if not gpu:init+=";HTMLCanvasElement.prototype.getContext=function(name){return name==='webgl2'?null:context.apply(this,arguments)}"
  if os.getenv('EMULATE'):
   init+=";Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>"+os.getenv('EMULATE')+"})"
  if os.getenv('NOMULTI'):
   init+=";const getExt=WebGL2RenderingContext.prototype.getExtension;WebGL2RenderingContext.prototype.getExtension=function(n){return n==='WEBGL_multi_draw'?null:getExt.apply(this,arguments)};"
  pg.add_init_script('(()=>{'+init+'})();')
  pg.set_default_timeout(60000)
  # Stream the standalone file once, avoiding a large base64 message to
  # Playwright. The loopback server stops before entering Sandbox.
  goto(pg,html)
  pg.context.set_offline(True)
  if os.getenv('AUTO') and engine!='Original':
   saved=pg.evaluate('JSON.parse(localStorage.lockdownSettings)')
   assert saved['engine']=='Fast' and saved['quality']=='Auto' and not saved['reflections']
  scenes=['entry','cover','range','glass','floors','rescue','surrender','response','physics','free'] if engine in ['Fast','forcegpu'] and not os.getenv('QUICK') else ['range','free']
  for i,name in enumerate(scenes):
   if not i:pg.locator('#sandbox').click()
   else:pg.keyboard.press('Tab')
   pg.locator('#demoGun').select_option('aug')
   pg.locator('[data-demo='+name+']').click()
   pg.locator('#hud').wait_for(state='visible')
   print(engine,name,pg.locator('#weaponName').inner_text(),pg.eval_on_selector('#view canvas','c=>[c.width,c.height]'),pg.evaluate('[workers,deliveries,frames,failures]'),flush=True)
   if os.getenv('AUTO') and engine!='Original':
    assert pg.eval_on_selector('#view canvas','c=>c.width*c.height<=1280*720')
   assert not errors,errors
   if name=='free':
    pg.wait_for_function("() => document.getElementById('fps').innerText.includes('FPS')")
    print('counter',pg.locator('#fps').inner_text(),flush=True)
   if name=='entry' and not gpu:
    pg.keyboard.down('Shift')
    pg.keyboard.down('w')
    pg.wait_for_function("document.getElementById('prompt').textContent.toLowerCase().includes('open doors')")
    pg.keyboard.up('w')
    pg.keyboard.up('Shift')
    pg.keyboard.press('f')
    pg.wait_for_function("document.getElementById('radio').innerText.toLowerCase().includes('inside the mall')")
    print('entry complete',pg.evaluate('[workers,deliveries,frames,failures]'),flush=True)
   if name=='range':
    pg.wait_for_timeout(360)
    pg.mouse.click(w//2,w*9//32)
    pg.wait_for_timeout(300)
    if pg.locator('#mag').text_content()=='17':pg.mouse.click(w//2,w*9//32)
    pg.wait_for_function("Number(document.getElementById('mag').textContent)<17")
    print('mag',pg.locator('#mag').text_content(),flush=True)
    pg.keyboard.press('r')
    pg.wait_for_function("Number(document.getElementById('mag').textContent)===17")
   if name=='free':
    pg.keyboard.down('ArrowRight')
    pg.wait_for_timeout(1200)
    if not gpu:
     auto=os.getenv('AUTO')
     for width in ([640,2560,1920] if auto else [1280,2560,1920]):
      pg.set_viewport_size({'width':width,'height':width*9//16})
      if auto:
       pg.wait_for_function('width=>{const c=document.querySelector("#view canvas");return width===640 ? c.width===640 : c.width>640 && c.width<=1280}',arg=width)
      else:
       pg.wait_for_function('width=>document.querySelector("#view canvas").width===width',arg=width)
      pg.wait_for_timeout(450)
      print('resize',width,pg.evaluate('[workers,deliveries,frames,failures]'),flush=True)
    pg.keyboard.up('ArrowRight')
  pg.keyboard.press('Backquote')
  pg.locator('#menu').wait_for(state='visible')
  pg.locator('[data-item=quit]:visible').first.click()
  pg.locator('#deploy').wait_for(state='visible')
  print('paused then quit, requests and errors',requests,errors,pg.evaluate('[workers,deliveries,frames,failures]'),flush=True)
  assert not errors and pg.evaluate('workers===0 && failures===0')
  if engine=='Fast':assert pg.evaluate('deliveries>10')
  assert requests[0]==pg.url and all(r.startswith('blob:') for r in requests[1:])
  pg.close()
 br.close()

from pathlib import Path
import os,base64
from playwright.sync_api import sync_playwright
import numpy as np
from PIL import Image
root=Path('.release')

# Normally compare the current WebGL render with/without multi-draw.
# Set HISTORIC=1 for the original two pixel-identical optimizations.
historic=bool(os.getenv('HISTORIC'))
src=root/'before.html' if historic else Path(os.getenv('PAGE','Lockdown.html'))
def module(text,new):
 if new and historic:text=(root/'smooth.html').read_text()  # Pixel-identical historical optimization
 return text.replace('requestAnimationFrame(Fh);const A=We===','requestAnimationFrame(Fh);if(window.frozen)return;const A=We===').replace('requestAnimationFrame(Fh);\n</script>', '''requestAnimationFrame(Fh);
 window.frozen=true;
 window.testView=()=>({s:De,cam:uA,r:et,render:dr,world:De.world})
 </script>''')
views=[[0,1.63,57,0,0],[0,1.63,35,.55,-.15],[0,1.63,32,-1.45,.25],[10,1.63,20,.2,-.62],[14,1.63,15,-1.3,-.1],[18,1.63,15,1.3,.12],[-13,7.23,40,-1.8,-.45],[-11,7.23,17,0,-.1],[0,7.23,0,0,-.73],[5,4.11,-10,3,-.8],[-7,1.63,-42,3,-.3],[11,1.1,-25,1.37,.3],[-3,1.63,24,.1,.7],[2,1.63,57,0,-.9]]
extra=[[0,1.63,57,0,0],[0,1.63,33,-1.3,0],[-10.3,7.23,24,-1.4,-.4]]
park=[[0,1.63,6.5,0,.112],[1.4,1.5,-14,-.05,.12],[10,1.63,-8,3,-.1],[5,1.63,10,1.8,.1]]
with sync_playwright() as p:
 br=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--enable-webgl','--use-angle=swiftshader'])
 for new in ([True] if os.getenv('REUSE') else [False] if os.getenv('BASE') else [False,True]):
  w=int(os.getenv('WIDTH',1920))
  page=br.new_page(viewport={'width':w,'height':w*9//16},offline=False)
  page.on('pageerror',lambda e:print('ERROR',e,flush=True))
  page.on('console',lambda m:print(m.type,m.text[:850],flush=True) if m.type in ['error','warning'] else None)
  page.set_default_timeout(60000)
  page.add_init_script('''(()=>{
  localStorage.lockdownSettings=JSON.stringify({videoVersion:1,quality:'Native',engine:'Fast',reflections:false,sound:false})
  let seed=9917;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const context=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(name,opts){if(name==='webgl2'&&opts)opts.failIfMajorPerformanceCaveat=false;return context.apply(this,arguments)}
  const get=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===37446?'test hardware':get.apply(this,arguments)}
  const ctx=WebGL2RenderingContext.prototype;
  const watch=(name,f)=>{const raw=ctx[name];ctx[name]=function(...args){if(window.stats)f.call(this,...args);return raw.apply(this,args)}}
  for(const name of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced'])watch(name,function(...a){
    let tri=a[name.includes('Arrays')?2:1]/3,n=name.includes('Instanced')?a.at(-1):1
    stats.triangles+=tri*n;stats.calls++
  })
  const ext=ctx.getExtension
  const patched=new WeakSet()
  ctx.getExtension=function(name){
   const v=ext.apply(this,arguments)
   if(name==='WEBGL_multi_draw'&&v&&!patched.has(v)){
    patched.add(v)
    const raw=v.multiDrawElementsWEBGL
    v.multiDrawElementsWEBGL=function(mode,counts,offset,kind,starts,base,n){
      if(window.stats){stats.calls++;for(let i=0;i<n;i++)stats.triangles+=counts[offset+i]/3}
      return raw.apply(this,arguments)
    }
   }
   return v
  }
  watch('bufferSubData',function(target,off,arr,src,len){stats.upload+=(len||arr.length)*arr.BYTES_PER_ELEMENT})
  })()''')
  if not historic and not new:
   page.add_init_script("""(() => {
     const ctx=WebGL2RenderingContext.prototype, get=ctx.getExtension
     ctx.getExtension=function(key){return key==='WEBGL_multi_draw'?null:get.call(this,key)}
   })()""")
  text=module(src.read_text(),new)
  assert 'window.testView' in text
  from serve import goto
  goto(page,text)
  page.locator('#sandbox').click()
  page.locator('#demoGun').select_option('aug')
  page.locator('[data-demo=free]').click()
  page.locator('#hud').wait_for(state='visible')
  assert page.eval_on_selector('#view canvas','c=>[c.width,c.height]')==[w,w*9//16]
  for i,view in enumerate(views+extra+park):
   if i==len(views):
    page.evaluate('''()=>{let {s,world}=testView();s.settings.reflections=false;world.reflections(false)}''')
   if i==len(views)+len(extra):
    page.keyboard.press('Tab')
    page.locator('[data-demo=entry]').click()
    page.locator('#hud').wait_for(state='visible')
   data=page.evaluate('''([x,y,z,yaw,pitch])=>{
    const {s,cam,r,render}=testView()
    cam.position.set(x,y,z);cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld(true)
    s.tick(.033,{}); cam.position.set(x,y,z);cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld(true); if(!s.lot)s.shadows()
    window.stats={triangles:0,upload:0,calls:0}
    render()
    return {img:r.domElement.toDataURL(),stats}
   }''',view)
   jpeg=base64.b64decode(data['img'].split(',')[1])
   prefix='opt' if new else 'ref'
   (root/f'{prefix}{i}.png').write_bytes(jpeg)
   line=[prefix,i,data['stats']]
   if new:
    x=np.array(Image.open(root/f'ref{i}.png'),dtype='int16')
    y=np.array(Image.open(root/f'opt{i}.png'),dtype='int16')
    d=np.abs(x-y)
    line+=[round(d.mean(),6),d.max(),np.any(d,axis=-1).sum(),np.any(d>8,axis=-1).sum()]
    Image.fromarray(np.clip(d[:,:,:3]*4,0,255).astype('uint8')).save(root/f'diff{i}.png')
   print(*line,flush=True)
   if new:assert not d.any(),f'Pixel mismatch at view {i}'
  page.close()
 br.close()

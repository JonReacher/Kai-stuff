# Apply scanline clipping to the exact SIMD module supplied in the HTML.
from pathlib import Path
import subprocess
root=Path('.release')
wat=(root/'fast.wat').read_text(encoding='utf-8')
def replace(a,b):
 global wat
 assert wat.count(a)==1,(a,wat.count(a))
 wat=wat.replace(a,b)
def section(fn,next_fn,a,b):
 global wat
 start=wat.index('  (func $'+fn+' (type')
 end=wat.index('  (func $'+next_fn+' (type',start)
 code=wat[start:end]
 assert code.count(a)==1,(fn,a,code.count(a))
 wat=wat[:start]+code.replace(a,b)+wat[end:]
replace('  (func $reset (type', '''  (global $lo (mut i32) (i32.const 0))
  (global $hi (mut i32) (i32.const 2147483647))
  (func (export "band") (param $first i32) (param $last i32)
    local.get $first global.set $lo
    local.get $last global.set $hi)
  (func $byteOffset (result i32)
    global.get $lo i32.const 0 i32.load offset=1845280 i32.mul i32.const 2 i32.shl)
  (func $byteLength (result i32)
    global.get $hi i32.const 0 i32.load offset=1845284
    global.get $hi i32.const 0 i32.load offset=1845284 i32.lt_u select
    global.get $lo i32.sub i32.const 0 i32.load offset=1845280 i32.mul i32.const 2 i32.shl)
  (func $reset (type''')
# Clamp the top and bottom of each triangle and each depth visibility test,
# retaining the viewport dimensions and interpolation used in the original.
for fn,nxt,lower,upper in [('triangle','visible','l18','l17'),('visible','begin','l13','l14')]:
 for key,limit,compare in [(lower,'lo','gt_s'),(upper,'hi','lt_s')]:
  a='select\n'+('      ' if fn=='triangle' else '        ')+'local.tee $'+key+'\n'
  b='select\n      local.tee $%s global.get $%s local.get $%s global.get $%s i32.%s select\n      local.tee $%s\n'%(key,limit,key,limit,compare,key)
  section(fn,nxt,a,b)
# Bound each framebuffer clear to its row range.
section('begin','finish','block $B6\n      local.get $p1\n      local.get $p0\n      i32.mul','block $B6\n      call $byteLength i32.const 2 i32.shr_u')
for p,loc in [('2631744','l30'),('1845288','l31')]:
 a='i32.load offset='+p+'\n      local.set $'+loc
 section('begin','finish',a,a.replace('local.set','call $byteOffset i32.add local.set'))
section('weapon','pixels','''i32.load offset=1845288
    i32.const 0
    i32.const 0
    i32.load offset=1845280
    i32.const 0
    i32.load offset=1845284
    i32.mul
    i32.const 2
    i32.shl
    memory.fill''','''i32.load offset=1845288
    call $byteOffset i32.add
    i32.const 0 call $byteLength memory.fill''')
# Reuse only this thread's region of the stationary-camera cache.
for dest,src,length in [
 ('local.get $p4','i32.const 0\n        i32.load offset=1048576','i32.const 0\n        i32.load offset=1845280\n        i32.const 0\n        i32.load offset=1845284\n        i32.mul\n        i32.const 2\n        i32.shl\n        local.tee $p3'),
 ('local.get $p0','i32.const 0\n        i32.load offset=1048640','local.get $p3'),
 ('i32.const 0\n      i32.load offset=1048576','i32.const 0\n      i32.load offset=1048632','i32.const 0\n      i32.load offset=1845280\n      i32.const 0\n      i32.load offset=1845284\n      i32.mul\n      i32.const 2\n      i32.shl\n      local.tee $p0'),
 ('i32.const 0\n      i32.load offset=1048640','i32.const 0\n      i32.load offset=1048636','local.get $p0')]:
 sep='\n        ' if dest.startswith('local') else '\n      '
 section('begin','finish',sep.join([dest,src,length,'memory.copy']),sep.join([dest,'call $byteOffset i32.add',src,'call $byteOffset i32.add','call $byteLength memory.copy']))
(root/'bands.wat').write_text(wat,encoding='utf-8')
subprocess.run(['node','node_modules/wabt/bin/wat2wasm',root/'bands.wat','-o',root/'bands.wasm'],check=True)

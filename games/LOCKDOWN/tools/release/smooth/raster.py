# Add a four-plane, full-resolution rejection test to the existing SIMD renderer.
# Only reject a static mesh when every point lies outside a plane, leaving a
# two-pixel guard band plus 0.02 clip units. Do not change pixel math or clipping.
from pathlib import Path
import subprocess
root=Path('.release')
out=Path('.release')
wat=(root/'bands.wat').read_text(encoding='utf-8')
def change(a,b):
 global wat
 assert wat.count(a)==1,(a,wat.count(a))
 wat=wat.replace(a,b)
change('  (global $lo', '''  (global $boxes (mut i32) (i32.const 0))
  (func (export "boxes") (param $base i32)
    local.get $base global.set $boxes)
  (global $lo''')
decl='(local $l35 i32)\n    i32.const 0\n    local.get $p1\n    i32.store offset=1845284'
change(decl,decl.replace('(local $l35 i32)','''(local $l35 i32)
    (local $bb i32) (local $test i32)
    (local $nx v128) (local $ny v128) (local $nz v128) (local $nw v128)
    (local $ax v128) (local $ay v128) (local $az v128)'''))
a='      loop $L12\n        block $B13\n          block $B14\n            local.get $p3'
init='''      global.get $boxes local.tee $bb i32.eqz i32.eqz
      local.get $p3 i32.eqz i32.and local.tee $test
      if
        local.get $bb v128.load local.tee $nx f32x4.abs local.set $ax
        local.get $bb v128.load offset=16 local.tee $ny f32x4.abs local.set $ay
        local.get $bb v128.load offset=32 local.tee $nz f32x4.abs local.set $az
        local.get $bb v128.load offset=48 local.set $nw
        local.get $bb i32.const 64 i32.add local.set $bb
      end
'''
test='''          local.get $test
          if
            local.get $bb local.get $p4 i32.const 24 i32.mul i32.add local.set $l31
            local.get $nw
            local.get $l31 v128.load32_splat local.get $nx f32x4.mul f32x4.add
            local.get $l31 v128.load32_splat offset=4 local.get $ny f32x4.mul f32x4.add
            local.get $l31 v128.load32_splat offset=8 local.get $nz f32x4.mul f32x4.add
            local.get $l31 v128.load32_splat offset=12 local.get $ax f32x4.mul f32x4.add
            local.get $l31 v128.load32_splat offset=16 local.get $ay f32x4.mul f32x4.add
            local.get $l31 v128.load32_splat offset=20 local.get $az f32x4.mul f32x4.add
            v128.const f32x4 -0.02 -0.02 -0.02 -0.02
            f32x4.lt v128.any_true br_if $B13
          end
'''
change(a,init+a.replace('          block $B14',test+'          block $B14'))
(out/'smooth.wat').write_text(wat,encoding='utf-8')
subprocess.run(['node','node_modules/wabt/bin/wat2wasm',out/'smooth.wat','-o',out/'smooth.wasm'],check=True)

// Only change the 3D drawing buffer. A full-resolution overlay keeps the
// sights, text and menu steady as the GPU budget changes.
export function renderBudget() {
  let mode, cap, floor, height, last, total, frames, good, slow, playing
  function reset() {
    last = 0
    total = frames = good = slow = 0
  }
  function resize(maxHeight, preference) {
    mode = preference
    cap = Math.min(maxHeight, mode === 'Performance' ? 540 : 930)
    floor = Math.min(cap, mode === 'Performance' ? 300 : 360)
    height = Math.min(cap, mode === 'Auto' ? 720 : cap)
    reset()
    return height
  }
  function frame(now, play) {
    if (mode === 'High') return height
    if (playing !== play) {
      playing = play
      reset()
    }
    const ms = Math.min(now-last,250)
    const first = !last
    last = now
    if (first || ms<=0) return height
    // A slow burst can be shader compilation. Wait for several actual frames
    // before backing off and require sustained headroom before increasing.
    const target = play ? 1000/60 : 1000/30
    total += ms
    frames++
    slow = ms>target*2 ? slow+1 : 0
    if (slow<4 && (total<420 || frames<9)) return height
    const mean = total/frames
    frames = total = slow = 0
    if (mean>target*1.28) {
      good = 0
      const next = Math.floor(height*Math.sqrt(target/mean)/30)*30
      height = Math.max(floor, next)
    } else if (mean<target*1.075 && play) {
      if (++good>=10) {
        good = 0
        height = Math.min(cap,height+60)
      }
    } else good = 0
    return height
  }
  return { resize, frame }
}

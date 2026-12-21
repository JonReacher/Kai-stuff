// A tap is buffered until the next simulation frame, even at low frame rates.
// Pausing and tab switches clear every held action, including automatic fire.
export function patrolControls(canvas, player, settings={}) {
  const held = new Set(), taps = new Set()
  function press(key) { held.add(key); taps.add(key) }
  function clear() { held.clear(); taps.clear() }
  window.addEventListener('blur', clear)
  document.addEventListener('pointerlockchange', clear)
  window.addEventListener('keydown', e => {
    if (e.key==='Alt' || e.code==='Backquote') {
      if (!e.repeat) clear()
      return
    }
    if (!player.playing || e.repeat) return
    press(e.code)
    if (e.code === 'Space') e.preventDefault()
  })
  window.addEventListener('keyup', e => held.delete(e.code))
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('mousedown', e => {
    if (player.playing && (e.button === 0 || e.button === 2)) press(e.button)
  })
  window.addEventListener('mouseup', e => held.delete(e.button))
  return function read() {
    if (!player.playing) clear()
    const down = key => held.has(key) || taps.has(key)
    const trigger=key=>settings.single ? taps.has(key) : down(key)
    const input = {
      action: taps.has('KeyF'), hold: held.has('KeyF'),
      torch: taps.has('KeyT'), reload: taps.has('KeyR'), fire: trigger(0) || trigger('Space'), aim: down(2),
    }
    taps.clear()
    return input
  }
}

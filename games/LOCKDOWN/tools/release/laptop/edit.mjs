// Transform only the verified Smooth module. Fail closed if a hook moves.
export function edit(source) {
  function replace(from, to) {
    const at = source.indexOf(from)
    if (at < 0 || source.indexOf(from, at + 1) >= 0) {
      throw Error('Expected one release hook for ' + from.slice(0, 90))
    }
    source = source.slice(0, at) + to + source.slice(at + from.length)
  }
  function block(start, end, to) {
    const at = source.indexOf(start)
    const until = source.indexOf(end, at + start.length)
    if (at < 0 || until < 0) throw Error('Missing release block ' + start)
    replace(source.slice(at, until), to)
  }
  return { replace, block, finish: () => source }
}

// Hand-drawn on a small grid so the stepped corners stay sharp at any scale.
const glyphs = {
  N: 'M0 46V0H13V4H16V10H19V16H22V22H24V0H37V46H24V42H21V36H18V30H15V24H13V46Z',
  I: 'M0 0H22V9H18V37H22V46H0V37H4V9H0Z',
  G: 'M7 0H33V3H37V7H40V15H26V10H14V36H26V28H20V19H40V39H37V43H33V46H7V43H3V39H0V7H3V3H7Z',
  H: 'M0 0H14V17H25V0H39V46H25V28H14V46H0Z',
  T: 'M0 0H40V11H27V46H13V11H0Z',
  S: 'M7 0H33V3H37V7H40V14H26V10H14V17H33V20H37V24H40V39H37V43H33V46H7V43H3V39H0V32H14V36H26V29H7V26H3V22H0V7H3V3H7Z',
  F: 'M0 0H37V11H14V19H33V29H14V46H0Z',
}

export function drawLogo() {
  const words = [
    ['NIGHT', [0, 42, 69, 114, 158], 'ice', '#4856a3'],
    ['SHIFT', [0, 45, 89, 116, 158], 'fire', '#790d37'],
  ]
  for (const [row, [word, offsets, fill, edge]] of words.entries()) {
    const id = 'row' + row
    const paths = Array.from(word, (c, i) =>
      `<path transform="translate(${offsets[i]} 0)" d="${glyphs[c]}"/>`).join('')
    document.querySelector('#letters').insertAdjacentHTML('beforeend', `
      <g transform="translate(0 ${row * 51})">
        <defs><g id="${id}">${paths}</g></defs>
        <use href="#${id}" y="3" stroke="#070924" stroke-width="7"/>
        <use href="#${id}" stroke="#070924" stroke-width="6"/>
        <use href="#${id}" y="3" fill="${edge}"/>
        <use href="#${id}" fill="url(#${fill})"/>
      </g>`)
  }
}

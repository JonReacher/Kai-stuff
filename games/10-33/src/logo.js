// Hand-drawn on a small grid so the stepped corners stay sharp at any scale.
const glyphs = {
  '1': 'M0 12H5V8H10V4H14V0H28V61H32V76H0V61H10V24H0Z',
  '0': 'M9 0H36V4H41V9H45V67H41V72H36V76H9V72H4V67H0V9H4V4H9ZM17 15V61H28V15Z',
  '-': 'M0 31H23V45H0Z',
  '3': 'M0 0H35V4H40V9H44V30H40V35H35V41H40V46H44V67H40V72H35V76H0V60H26V46H6V30H26V16H0Z',
}

export function drawLogo() {
  const letters = document.querySelector('#letters')
  const title = letters.closest('svg').getAttribute('aria-label')
  const offsets = [0, 38, 89, 118, 168]
  for (const [i, digit] of Array.from(title).entries()) {
    const id = 'digit-' + i
    const [fill, edge] = i < 3 ? ['ice', '#4856a3'] : ['fire', '#790d37']
    letters.insertAdjacentHTML('beforeend', `
      <g transform="translate(${offsets[i]} 0)">
        <defs><path id="${id}" d="${glyphs[digit]}" fill-rule="evenodd"/></defs>
        <use href="#${id}" y="4" stroke="#070924" stroke-width="7"/>
        <use href="#${id}" stroke="#070924" stroke-width="6"/>
        <use href="#${id}" y="4" fill="${edge}"/>
        <use href="#${id}" fill="url(#${fill})"/>
      </g>`)
  }
}

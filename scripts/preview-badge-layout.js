// Review-only examples for #12392. Neither style is registered in badge-maker.
// Run node scripts/preview-badge-layout.js > preview.html and open it in a browser.
import anafanafo from 'anafanafo'
import { siGithubactions, siNpm } from 'simple-icons'
import calculateLayout from '../badge-maker/lib/badge-layout.js'
import { escapeXml } from '../badge-maker/lib/xml.js'

// Approximate the preview fonts with the metrics available in badge-maker.
// The SVG textLength attribute keeps the text aligned when fonts fall back.
const sans = text => Math.round(anafanafo(text, { font: '11px Verdana' }))
const rounded = text => Math.round(anafanafo(text, { font: '10px Verdana' }))

const aura = {
  name: 'Aura',
  spacing: { textPadding: 5, logoPadding: 5, logoTextGap: 4 },
  labelWidth: sans,
  // The monospaced message uses a 0.6 em advance for these ASCII examples.
  messageWidth: text => Math.round(text.length * 10.5 * 0.6),
  radius: 5.5,
  css: `
    text { font: 450 10.75px system-ui, sans-serif }
    .message { font: 500 10.5px 'JetBrains Mono', Menlo, monospace }
    .rim { stroke: #8994ab; stroke-opacity: .48 }
  `,
  surface: auraSurface,
}

function auraSurface({ leftWidth, rightWidth, labelColor, color, outline }) {
  function glow(id, x, width, tint) {
    if (!width || !tint) return ''
    return `<defs>
      <radialGradient id="${id}" cy="55%" r="53%" gradientTransform="scale(1 2)" color="${tint}">
        <stop stop-opacity=".75"/>
        <stop offset=".32" stop-opacity=".30"/>
        <stop offset="1" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect x="${x}" width="${width}" height="20" fill="url(#${id})"/>`
  }
  return `${glow('left', 0, leftWidth, labelColor)}
    ${glow('right', leftWidth, rightWidth, color)}
    <rect class="rim" ${outline} fill="none"/>`
}

const liquidGlass = {
  name: 'Liquid Glass',
  spacing: { textPadding: 5.5, logoPadding: 6, logoTextGap: 4 },
  labelWidth: rounded,
  messageWidth: rounded,
  radius: 10,
  css: `
    text { font: 400 11px 'SF Pro Rounded', ui-rounded, 'Avenir Next', system-ui, sans-serif }
    .base { fill: #dbe4f1; fill-opacity: .66 }
    .sky { opacity: .88 }
    .mist { opacity: .21 }
    .pool { opacity: .29 }
    .rim { stroke-opacity: .52 }
    .edge { stroke-opacity: .27 }
    .shine { opacity: .94 }
    .spark { opacity: .88 }
    @media (prefers-color-scheme: dark) {
      .base { fill: #10182b; fill-opacity: .72 }
      text { fill: white }
      #sky { color: #a8c2f6 }
      .sky { opacity: .46 }
      .mist { opacity: .32 }
      .pool { opacity: .46 }
      .rim { stroke-opacity: .94 }
      .edge { stroke-opacity: .05 }
      .shine { opacity: .68 }
      .spark { opacity: .56 }
    }
  `,
  surface: glassSurface,
}

function glassSurface({ leftWidth, rightWidth, labelColor, color, outline }) {
  const width = leftWidth + rightWidth
  const tint = rightWidth ? color : labelColor

  // Keep the reflections a fixed distance from the glass edge at any width.
  function spot(id, x, y, rx, ry, hue, opacity = 1) {
    return `<radialGradient id="${id}" color="${hue}" gradientUnits="userSpaceOnUse"
      cx="0" cy="0" r="1" gradientTransform="translate(${x} ${y}) scale(${rx} ${ry})">
      <stop stop-opacity="${opacity}"/><stop offset="1" stop-opacity="0"/>
    </radialGradient>`
  }

  function edge(id, stroke, inset, paint = `url(#${id})`) {
    return `<rect class="${id}" x="${inset}" y="${inset}" rx="${liquidGlass.radius - inset}"
      width="${width - 2 * inset}" height="${20 - 2 * inset}" fill="none" stroke="${paint}" stroke-width="${stroke}"/>`
  }

  // Let each tint fade across the divider, with a narrow glint at the bottom.
  function tintSection(id, x, size, hue) {
    if (!size || !hue) return ''
    const center = x + size * 0.54
    const side = id === 'left' ? 5 : width - 5
    return `<defs>
      ${spot(`${id}Mist`, side, 1, size * 1.23, 28, `color-mix(in srgb, ${hue} 70%, #60dbff)`)}
      ${spot(`${id}Pool`, center, 21, size * 0.82, 19, hue)}
      ${spot(`${id}Glint`, center + 2, 21, size * 0.58, 5, `color-mix(in srgb, ${hue} 40%, white)`, 0.68)}
    </defs>
    <rect class="mist" ${outline} fill="url(#${id}Mist)"/>
    <rect class="pool" ${outline} fill="url(#${id}Pool)"/>
    <rect ${outline} fill="url(#${id}Glint)"/>`
  }

  return `<defs>
    ${spot('sky', width * 0.22, -7, width * 0.61, 27, 'white')}
    ${spot('shine', 10, 0.2, 22, 5, 'white')}
    ${spot('reflection', width - 9, 19, 24, 4, 'white', 0.85)}
    ${spot('blue', 1, 14, 7, 8, '#aecaff', 0.42)}
    ${spot('spark', width - 1, 14, 7, 9, 'white', 0.6)}
    <linearGradient id="rim" x2="1" y2=".13">
      <stop stop-color="white" stop-opacity=".88"/>
      <stop offset=".27" stop-color="#edf6ff" stop-opacity=".2"/>
      <stop offset=".6" stop-color="#edfaff" stop-opacity=".07"/>
      <stop offset=".94" stop-color="color-mix(in srgb, ${tint} 40%, white)" stop-opacity=".57"/>
      <stop offset="1" stop-color="white" stop-opacity=".9"/>
    </linearGradient>
  </defs>
  <rect class="sky" ${outline} fill="url(#sky)"/>
  ${tintSection('left', 0, leftWidth, labelColor)}
  ${tintSection('right', leftWidth, rightWidth, color)}
  ${edge('rim', 0.78, 0.39)}
  ${edge('edge', 0.7, 0.35, '#34476c')}
  ${edge('shine', 0.7, 0.82)}
  ${edge('reflection', 0.84, 0.78)}
  ${edge('blue', 1.2, 1.65)}
  ${edge('spark', 1.15, 1.52)}`
}

function render(style, { label = '', message = '', logo, labelColor, color }) {
  const labelWidth = style.labelWidth(label)
  const messageWidth = style.messageWidth(message)
  const logoWidth = logo ? 12 : 0
  const { leftWidth, rightWidth, logoX, labelTextMinX, messageTextMinX } =
    calculateLayout(
      {
        labelWidth,
        messageWidth,
        logoWidth,
        hasLabelColor: Boolean(labelColor),
      },
      style.spacing,
    )
  const width = leftWidth + rightWidth
  const title = [label, message].filter(Boolean).join(' ') || logo?.title || ''

  function text(value, x, length, part, tint) {
    if (!value) return ''
    return `<text class="${part}" x="${x}" y="13.75" textLength="${length}"
      lengthAdjust="spacingAndGlyphs" fill="color-mix(in srgb, currentColor 74%, ${tint} 26%)">${escapeXml(value)}</text>`
  }

  const outline = `width="${width}" height="20" rx="${style.radius}"`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" viewBox="0 0 ${width} 20">
    <style>
      svg { color: #192438; --surface: #f6f8fc }
      @media (prefers-color-scheme: dark) {
        svg { color: #f7faff; --surface: #12151c }
      }
      radialGradient stop { stop-color: currentColor }
      ${style.css}
    </style>
    <defs>
      <clipPath id="badge"><rect ${outline}/></clipPath>
    </defs>
    <g clip-path="url(#badge)">
      <rect class="base" ${outline} fill="var(--surface)"/>
      ${style.surface({ leftWidth, rightWidth, labelColor, color, outline })}
    </g>
    ${leftWidth && rightWidth ? `<rect x="${leftWidth - 0.4}" y="5" width=".8" height="10" fill="currentColor" opacity=".32"/>` : ''}
    ${logo ? `<path transform="translate(${logoX} ${(20 - logoWidth) / 2}) scale(${logoWidth / 24})" fill="currentColor" d="${logo.path}"/>` : ''}
    ${text(label, labelTextMinX, labelWidth, 'label', labelColor || 'currentColor')}
    ${text(message, messageTextMinX, messageWidth, 'message', color)}
  </svg>`
  return `<img alt="${escapeXml(title)}"
    width="${width * 3}" src="data:image/svg+xml,${encodeURIComponent(svg)}">`
}

const npm = { logo: siNpm, message: 'v3.2.1', color: '#438aff' }
const examples = [
  [
    'Logo, label and message',
    {
      logo: siGithubactions,
      label: 'build',
      message: 'passing',
      color: '#06cb89',
    },
  ],
  ['Logo and message', npm],
  ['With labelColor', { ...npm, labelColor: '#ee4255' }],
  ['Logo only', { ...npm, message: '', labelColor: '#ee4255' }],
]

const rows = examples
  .map(
    ([title, options]) =>
      `<tr><td>${title}</td><td>${render(aura, options)}</td><td>${render(liquidGlass, options)}</td></tr>`,
  )
  .join('')

console.log(`<!doctype html><html lang="en"><meta charset="utf-8">
  <title>Shared badge layout demo</title>
  <style>
    body { margin: 0; font: 17px system-ui }
    thead { background: #edf1f7; color: #192438 }
    table { width: 100%; max-width: 1000px; border-spacing: 0; margin: auto }
    th, td { padding: 12px; text-align: center }
    tbody tr + tr td { border-top: 1px solid #8994ab26 }
    :is(th, td):first-child { text-align: left; padding-left: 24px }
    .light { color-scheme: light; background: white; color: #192438 }
    .dark { color-scheme: dark; background: #101218; color: #eff3ff }
    img { display: block; margin: auto }
  </style>
  <table>
    <thead><tr><th>Examples at 3×</th><th>${aura.name}</th><th>${liquidGlass.name}</th></tr></thead>
    <tbody class="light">${rows}</tbody>
    <tbody class="dark">${rows}</tbody>
  </table>
</html>`)

import { expect } from 'chai'
import calculateLayout from './badge-layout.js'

describe('Horizontal badge layout', function () {
  // Use distinct values to catch accidental reuse of a margin as a gap.
  const spacing = { textPadding: 4, logoPadding: 5, logoTextGap: 6 }

  it('centers text without reserving space for a missing logo', function () {
    const layout = calculateLayout({ labelWidth: 12, messageWidth: 8 }, spacing)
    expect(layout).to.include({
      leftWidth: 20,
      rightWidth: 16,
      labelTextMinX: 4,
      messageTextMinX: 24,
    })
  })

  it('places the logo before the label and offsets the message once', function () {
    const layout = calculateLayout(
      { labelWidth: 12, messageWidth: 8, logoWidth: 14.5 },
      spacing,
    )
    expect(layout).to.deep.equal({
      leftWidth: 41.5,
      rightWidth: 16,
      logoX: 5,
      labelTextMinX: 25.5,
      messageTextMinX: 45.5,
    })
  })

  it('only adds a gap when the logo and message share a section', function () {
    const sizes = { labelWidth: 0, messageWidth: 8, logoWidth: 14 }
    expect(calculateLayout(sizes, spacing)).to.include({
      leftWidth: 0,
      rightWidth: 37,
      messageTextMinX: 25,
    })
    expect(
      calculateLayout({ ...sizes, hasLabelColor: true }, spacing),
    ).to.include({
      leftWidth: 24,
      rightWidth: 16,
      messageTextMinX: 28,
    })
  })

  it('keeps a standalone logo centered in its section', function () {
    const sizes = { labelWidth: 0, messageWidth: 0, logoWidth: 14 }
    expect(calculateLayout(sizes, spacing)).to.include({
      leftWidth: 0,
      rightWidth: 24,
    })
    expect(
      calculateLayout({ ...sizes, hasLabelColor: true }, spacing),
    ).to.include({
      leftWidth: 24,
      rightWidth: 0,
    })
  })
})

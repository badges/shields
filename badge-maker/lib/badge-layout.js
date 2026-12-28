// All widths and offsets are in SVG pixels, before the text scaling transform.
export default function calculateLayout(
  { labelWidth, messageWidth, logoWidth = 0, hasLabelColor = false },
  { textPadding, logoPadding = textPadding, logoTextGap = textPadding },
) {
  function section(textWidth, withLogo) {
    if (!withLogo) {
      return { textX: textPadding, width: textWidth + 2 * textPadding }
    }

    const logoEnd = logoPadding + logoWidth
    if (!textWidth) return { width: logoEnd + logoPadding }

    return {
      textX: logoEnd + logoTextGap,
      width: logoEnd + (logoTextGap + textWidth + textPadding),
    }
  }

  // A label color can put the logo in its own section, even without label text.
  const hasLogo = logoWidth > 0
  const hasLeft = labelWidth > 0 || (hasLogo && hasLabelColor)
  const logoOnly = hasLogo && !labelWidth && !messageWidth
  const left = hasLeft ? section(labelWidth, hasLogo) : { width: 0 }
  const right =
    hasLeft && logoOnly
      ? { width: 0 }
      : section(messageWidth, !hasLeft && hasLogo)

  return {
    leftWidth: left.width,
    rightWidth: right.width,
    logoX: logoPadding,
    labelTextMinX: left.textX,
    messageTextMinX: messageWidth ? left.width + right.textX : undefined,
  }
}

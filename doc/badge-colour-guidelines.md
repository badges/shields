# Badge colour guidelines

Shields uses colour to communicate information. Colours should make a badge's value easier to understand, not advertise or promote a service, project, or brand. These guidelines complement the [badge design specification](../spec/SPECIFICATION.md).

## General principles

- **Choose colours for meaning.** A colour should help communicate what the value represents or how it should be interpreted. Do not choose a brand's colours simply to promote that brand.
- **Prefer the existing colour helpers.** For common badge categories, use the shared helpers in `services/color-formatters.js` rather than choosing a colour independently. For example, use `version()`, `downloadCount()`, or `coveragePercentage()` where they fit.
- **Use named colours.** Prefer the project's named colours (such as `blue`, `green`, `orange`, and `red`) instead of hard-coded hexadecimal values. The available palette is defined in `badge-maker/lib/color.js`.
- **Keep the label side consistent.** The left-hand label should use the default dark grey (`#555555`, represented by the named colour `grey`). The value side is where a semantic colour is usually most useful.
- **Keep the badge legible.** Choose a value colour that maintains sufficient contrast with its text, following the [badge design specification](../spec/SPECIFICATION.md).

## Starting points for choosing a value colour

These are defaults to guide a new badge, not inflexible rules. Consider what the value means and use an existing helper whenever one is appropriate.

| Kind of value | Starting point |
| --- | --- |
| Nominal value (a category with no inherent order) | Use `blue` as a neutral starting point. |
| Ordinal, continuous value (higher or lower values indicate progress) | Use `floorCount()` with thresholds appropriate to the metric. |
| Ordinal, discrete value (a small set of ordered levels or grades) | Use `colorScale()` to map the levels to the palette. |

For example, `floorCount()` is used by helpers such as `downloadCount()` and `coveragePercentage()`. For discrete values, `colorScale()` accepts thresholds and returns a function that selects a colour for a value.

## Exceptions and judgement

Some badge styles have a different purpose. In particular, `social` badges may link to a third-party site and can have conventions that do not apply to ordinary informational badges. See the [specification](../spec/SPECIFICATION.md) and the existing style's behaviour before changing one.

There may also be established cases where a different colour is needed to make the data clear. Treat the guidance above as a sensible default; explain the reason when a badge needs to deviate from it.

## Before submitting a badge

1. Check whether an existing colour formatter already matches the metric.
2. Use a named palette colour and keep the label side at the default grey.
3. Ask whether the value colour communicates information or merely matches a brand.
4. Check that the text remains legible against the background.

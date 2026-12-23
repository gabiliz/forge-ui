# 0008 — Brand color and themes per project

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

The accent pointed to the `blue` palette, so changing it meant editing about 15 tokens by hand, and a green accent would have been called `blue.600`. A release from Token Studio also changes Forge UI for everyone, but each app that uses it needs its own color.

## Decision

- **A `brand` palette.** The accent and the light and dark focus ring point to `color.brand`, which starts with the values of `blue`. `blue` stays, because removing a token breaks its users.
- **One color generates the palette.** The steps follow the lightness of the default blue in OKLCH, where the same lightness looks alike in every hue. The step closest to the chosen color holds that exact color.
- **Contrast decides the steps.** Buttons use the exact color, with white text if it is readable and dark text if not. Links and focus rings use the closest step that passes. A test runs this for colors across the whole RGB range.
- **Corners, spacing and text size are scales.** One choice multiplies the whole group, so components stay aligned. Text never gets smaller than the default, because iOS zooms the page when a field has text under 16px. Fonts come from a short list that the Studio can show. Every token stays editable by hand.
- **Export for one app.** "Use in a project" writes a stylesheet with only what differs from the defaults. It sets the semantic colors to plain values, so it also works with package versions that have no `brand` palette.

## Alternatives considered

- **Generate the palette in the browser with CSS `color-mix()`.** An app would set one variable, but nothing could check the contrast before users see it.
- **A theme generator in the npm package.** It would add code to every app for something done once.

## Consequences

- Some brand colors get dark button text where a designer might expect white, for example orange. White would fail WCAG AA.
- A color that would disappear into the page, such as white in the light theme, uses a nearby shade there.
- High contrast uses light shades of the brand color, never the exact one, to reach AAA.
- Token sets created before this have no `brand` palette. They still work, but the brand color and releases need a new set.
- Component heights are fixed, so spacing changes the gaps and inner spacing but not the height of a button.
- A font has to be loaded by the app. The export shows how.
- The export is a copy. If the theme changes, the app needs the new file.

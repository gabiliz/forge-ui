# 0011 — Palettes, custom fonts and contrast fixes

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Token Studio was hard to use for people who are not designers. They arrive with a palette from another site or a font they like, and the Studio only took one color and seven fonts. When contrast failed, it showed token paths and a number, and refused to save. The structure of the tokens cannot change (ADR 0006), so new choices have to fit the tokens that exist.

## Decision

- **A palette sets two things.** The main color goes through `brandValues` (ADR 0008), and an optional tint colors the grays. The other colors are only offered as alternatives for those two roles. They do not become tokens: no component would use them, nothing could check their contrast, and every new token is public API of the packages.
- **Tinted grays keep the luminance of the default grays.** WCAG measures luminance, and the same OKLCH lightness gives a slightly different one in each hue. Matching the luminance keeps the contrast of every pair. Hues are rounded to 5 degrees, so the Studio can recognize a tint from the grays alone.
- **Generated palettes come from a seed.** `generatePalette` has no randomness of its own: the same seed, locked colors and mood give the same palette. The Studio picks the seeds, so going back is using an earlier one, and a bad result can be repeated in a test.
- **Uploaded fonts stay in the browser of the person who adds them.** The token holds only the name. Storing the files would need file storage and limits, and would make us distribute fonts whose licenses we cannot check.
- **Google Fonts is loaded by the browser, directly from Google.** The Studio reads family names from what people paste, checks them, and builds the URL itself. It never opens a pasted link. The API is not involved.
- **Whoever adds a font remembers its source.** The document cannot hold it, so `FontSources` maps a family name to `google` or to a file format, and the caller keeps it in the browser.
- **Failing contrast still blocks saving, now with a fix.** The fix is the smallest change of theme references that makes a pair pass without breaking one that passes. It prefers to stay in the same color family, so error text stays red. It never edits the palette, because that would change every theme at once.

## Alternatives considered

- **Tokens for a second and third brand color.** Components need a use for them first. That is a change to the library, not to a theme.
- **A proxy for Google Fonts on our server.** It would hide the visitor from Google, but adds traffic, caching and an endpoint that fetches URLs for others.
- **A warning instead of blocking.** A release reaches every app that uses the packages, and CI would refuse it anyway.
- **Moving the failing color in small steps until it passes.** The result would be a color outside the palette, which themes cannot point to.

## Consequences

- On another device, or after clearing the browser data, an uploaded font is missing until the person uploads it again. The export warns that it does not know where the font comes from.
- Choosing a Google font sends the IP address and browser details of the person to Google, and the same happens to visitors of an app that uses the exported link tags. The built-in fonts and uploaded files do not do this. The export says so.
- The Studio's content security policy has to allow `fonts.googleapis.com` for styles and `fonts.gstatic.com` for fonts.
- Two colors with almost the same hue give the same tint.
- A palette that was edited by hand can have no fix. The Studio then says why, and the person has to change the palette.
- Every new contrast pair needs its text in `contrast-text.ts`, or it does not compile.

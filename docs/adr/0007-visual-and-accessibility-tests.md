# 0007 — Visual and accessibility tests on the stories

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

The spec asks for snapshots of every component in every theme, and for zero axe violations across all stories. Text looks slightly different on each system and processor, so images taken on a Mac do not match the ones taken in CI.

## Decision

- One Playwright test per story, read from the index of the built Storybook. It opens the story once and, in each theme, compares a snapshot and runs axe. New stories are covered without extra code.
- The browser runs in the official Playwright container, pinned to the installed version and to `linux/amd64`. The tests themselves run on the host and connect to it.
- The date, locale and time zone are fixed. Stories that show an open popup use a `play` function to open it.
- The images are in the repository, next to the tests. No paid service is involved.

## Alternatives considered

- **Chromatic.** Has a review page for changed images, but adds an external account and a monthly limit.
- **Storybook's Vitest addon.** Runs axe on stories, but in one theme, and its browser would run on the host.
- **A set of images per system.** Someone on a Mac could not update the images that CI compares.

## Consequences

- `pnpm test:stories` needs Docker, and downloads a 2.6 GB image the first time. On an Apple Silicon Mac the browser is emulated and the suite takes about two minutes.
- An intended visual change needs `pnpm test:stories -- --update-snapshots=changed`, and the new images show up in the pull request.
- Updating Playwright changes the browser, so the images may need an update too.
- The container has no Inter font, so snapshots use its default sans-serif. They catch changes, and are not a reference for how the text looks.

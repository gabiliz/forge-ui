# 0012 — Token Studio does not release Forge UI

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

A token set had two ways out. "Use in a project" gave one app its own look, and "Release" opened a pull request that changed the default look of Forge UI for everyone. The two were on different pages, and "Release" sounded like publishing your own project. Everyone saw the button, but it only worked for people who can write to the repository.

Forge UI is shared by several projects. A look made for one of them should not become the default of the others.

## Decision

- **A token set is the look of one project.** "Use in a project" is the only way out of the Studio.
- **The default look changes in a normal pull request** that edits `packages/tokens/src`, with a changeset.
- **The API only reads from GitHub:** the signed-in user, and the tokens a new set starts from. `POST /releases` is gone.
- **The `Release` table stays for now.** Nothing reads or writes it, but dropping it deletes the record of past releases, so that is a separate decision.

## Alternatives considered

- **Both choices side by side, with clearer names.** People would still have to understand a choice that almost nobody needs.
- **Hiding the button from people without write access.** The API would still need a token that can write to the repository.

## Consequences

- The GitHub App needs only read access to Contents. Its settings have to be changed by hand, after this version is live. Until then its tokens can still write.
- Changing the default look needs a code editor. CI still checks the values and the contrast.
- Pull requests that the Studio opened before are not affected, but the history no longer links to them.

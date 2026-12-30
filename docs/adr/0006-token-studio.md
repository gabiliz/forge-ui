# 0006 — Token Studio architecture

- **Status:** Accepted. [ADR 0012](0012-studio-does-not-release.md) removed releases.
- **Date:** 2026-12-21

## Context

Token Studio lets people edit the design tokens in a browser and release them. A mistake here reaches every consumer of the packages, and the API holds credentials that can write to the repository. The Studio, its API and the tokens package also have to agree on what a valid token is.

## Decision

### One place for the token rules

`packages/shared` holds validation, contrast pairs, CSS output, diffing and the JSON format. The Studio uses it for feedback, the API to refuse bad saves, and the tokens package in its tests. What the Studio blocks is exactly what CI would fail. The preview does not run Style Dictionary, so a test compares its CSS variables with the real build.

### Values only

The Studio changes values. Adding, renaming or removing a token changes the public API of the packages and needs code changes, so it stays in normal pull requests. The API rejects a document with a different structure.

### GitHub App, acting as the user

The spec asks for GitHub OAuth. We use the same flow with a **GitHub App** instead of an OAuth App. An OAuth App needs `public_repo`, which is write access to every public repository of the person who signs in. A GitHub App can be installed on one repository, and its user tokens expire after 8 hours.

Releases use the signed-in user's token, so GitHub decides who may open one, and the pull request has a real author. The token is encrypted at rest (AES-256-GCM), the session cookie is `HttpOnly` and only its hash is stored. Sign-in uses `state` and PKCE.

### Versions and drafts

- A save adds an immutable version and names the version it started from. If a newer one exists it fails with 409, and a unique index settles two saves at the same moment.
- The browser stores unsaved edits as `token -> value`, not as a full document. They survive a reload, and after a 409 they apply on top of the newer version.

### Releases

- The API applies only the changed values to the files on the current `main`, so the diff shows only what changed. The pull request lists each token before and after.
- A version is released once. A claim in the database stops double clicks, and a failed release can be retried on the same branch.

### A fake GitHub instead of a test sign-in

Development and tests run against `apps/api/scripts/fake-github.ts`, which implements the endpoints the API uses. The API has no bypass that could be left on in production, and contributors need no GitHub App.

## Consequences

- One origin serves the Studio and the API, so there is no CORS and cookies stay `SameSite=Lax`.
- The fake can drift from the real GitHub. The first release against a real repository has to be checked by hand.
- If `main` changed a token after a set was created, releasing that set puts the set's value back. The pull request shows it, but nothing warns earlier.
- The API stores that a pull request was opened, not whether it was merged. That needs webhooks.
- Sets belong to one person. Sharing needs a membership model.
- Sentry and OpenTelemetry from the shared standards are not set up. The API logs with pino.

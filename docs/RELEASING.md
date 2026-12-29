# Releasing

## Day to day

1. Run `pnpm changeset` in any pull request that changes a published package, and commit the file it creates.
2. When the pull request is merged, the release workflow opens a "version packages" pull request.
3. Merging that pull request publishes to npm and creates the GitHub releases.

This needs the one-time setup below.

## One-time setup

npm only lets you configure trusted publishing on a package that already exists, so the first release is manual.

1. Check that your npm account owns the `@gabiliz` scope, then run `npm login`.
2. On a branch, create the first versions and changelogs, then merge it:

   ```bash
   GITHUB_TOKEN=$(gh auth token) pnpm version-packages
   ```

3. On an up-to-date `main`, publish and push the tags:

   ```bash
   pnpm release
   git push --follow-tags
   ```

4. On npmjs.com, open the settings of each of the three packages and add a trusted publisher: GitHub Actions, repository `gabiliz/forge-ui`, workflow `release.yml`. Allow `npm publish`.

   A new connection expires if nothing is published with it within 48 hours. When that happens, publishing that package fails with a 404. Add the connection again, then re-run the failed job of the release workflow: it skips the versions that are already on npm.
5. On GitHub, under Settings → Actions → General, turn on "Allow GitHub Actions to create and approve pull requests".
6. Turn the workflow on:

   ```bash
   gh variable set RELEASE_ENABLED --body true
   ```

GitHub holds back CI on pull requests opened with the workflow's own token, so the release workflow starts CI on the "version packages" branch itself. The pull request may also list a held-back run waiting for approval, which you can ignore.

## Docs site

Every push to `main` publishes the docs to https://forge.gabiliz.dev (`.github/workflows/docs.yml`). To publish without a push, run the Docs workflow by hand.

One-time setup:

1. In your GitHub account, under Settings → Pages, verify `gabiliz.dev` with the TXT record it gives you.
2. In the repository, under Settings → Pages, set the source to "GitHub Actions" and the custom domain to `forge.gabiliz.dev`.
3. In the DNS of `gabiliz.dev`, add a `CNAME` record from `forge` to `gabiliz.github.io`.
4. Back in the repository settings, turn on "Enforce HTTPS" once GitHub has issued the certificate.

If the custom domain changes, run the workflow again: the base path is set at build time.

The site is static (`apps/docs/out`), so any other host works too. Set `DOCS_BASE_PATH` when the host serves it from a subpath.

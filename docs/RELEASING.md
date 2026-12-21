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

4. On npmjs.com, open the settings of each of the three packages and add a trusted publisher: GitHub Actions, repository `gabiliz/forge-ui`, workflow `release.yml`.
5. On GitHub, under Settings → Actions → General, turn on "Allow GitHub Actions to create and approve pull requests".
6. Turn the workflow on:

   ```bash
   gh variable set RELEASE_ENABLED --body true
   ```

Pull requests opened by the workflow's own token do not start CI. Close and reopen the "version packages" pull request to run it.

## Docs site

`pnpm build` writes a static site to `apps/docs/out`, which any static host can serve. For a host that serves from a subpath, such as GitHub Pages, build with `DOCS_BASE_PATH=/forge-ui`.

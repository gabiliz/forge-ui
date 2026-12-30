# Running Token Studio

## Development

```bash
pnpm dev:studio
```

This starts Postgres in Docker, then the API and the Studio. Open http://localhost:5173. Signing in uses a fake GitHub that runs next to the API, and releases open fake pull requests in memory. The API reference is at http://localhost:4000/api/docs.

## The editor

Every choice goes into the unsaved edits and shows in the preview right away. Nothing reaches the API until a version is saved. Undo and Redo cover the whole editor, one choice at a time, and saving clears them. What you undo, reset or discard while a save runs stays that way, as an unsaved edit of the new version.

Unsaved edits and the chosen palette stay in this browser (`localStorage`), so they survive a reload but do not follow you to another device. The tokens only store two colors of a palette, the main color and the tint of the grays. The others are there to pick from.

A version with failing contrast cannot be saved. The toolbar opens the list of problems, each with a sample and, when there is one, a fix. The Save dialog lists what changed and suggests a message from it.

## Fonts

The main font of a set is one of the ready fonts, one from Google Fonts, or a file of your own. A token holds only the name, so each browser remembers where the other fonts come from (ADR 0011).

- **Google Fonts:** paste a link or snippet from fonts.google.com, or type a name. Nothing is asked of Google until you load a font. After that, your browser contacts Google again when you come back, which sees your IP address.
- **Your own file:** `woff2`, `woff`, `ttf` or `otf`, up to 5 MB. It stays in IndexedDB and is never sent to the server. On another device, or after clearing the browser data, add it again. It cannot have the name of a ready font or of a font the Studio uses for its own text.
- **Undo:** it changes the font of the set, not the fonts of this browser. Undo does not bring back a font that was removed.
- **A missing font:** the Studio warns when a set uses a font that this browser has no copy of and the computer does not have installed.

The content security policy allows `fonts.googleapis.com` for styles and `fonts.gstatic.com` for fonts, and no other outside host.

## Use in a project

**Set it up yourself** lists what to install, import and save, each part with its own Copy button. **For your AI agent** has the same as instructions for a coding agent. Without changes there is no theme file, only the installation. A set with failing contrast or invalid values cannot be exported. The dialog says why, and for contrast it leads to the fixes.

A font file of your own is not part of the export. The instructions say which name to give it in the project. For a variable font, the exported `@font-face` has `font-weight: 1 1000;`, without which bold text is faked. The Studio reads this from the file. In a browser that does not have the file, the export cannot know, and a comment says what to add.

## End-to-end tests

`pnpm test:e2e` uses port 4190, so run it in one worktree at a time. The API's limits stay on in these tests, and `apps/studio/e2e/helpers.ts` works within them:

- **20 sign-ins per minute:** each Playwright worker signs in once.
- **300 requests per minute for each address:** each worker sends its own `X-Forwarded-For`, which only the test server trusts.
- **20 token sets per user:** tests that never save use the `sharedSet` fixture.

## With the real GitHub

1. [Register a GitHub App](https://github.com/settings/apps/new) for the account that owns the repository:
   - **Redirect URI (callback URL):** `<PUBLIC_URL>/api/auth/github/callback`, for example `http://localhost:5173/api/auth/github/callback`
   - **Expire user authorization tokens:** on
   - **Webhook:** off
   - **Repository permissions:** Contents and Pull requests, both "Read and write"
2. Create a client secret for the app.
3. Install the app on the repository, and only there.
4. Copy `apps/api/.env.example` to `apps/api/.env` and fill it in.

Anyone with a GitHub account can sign in and edit their own token sets. Only people who can write to the repository can release.

## Production

The `Dockerfile` builds one image with the API and the Studio. It runs the database migrations on start and listens on port 4000. It needs a Postgres database and these variables:

| Variable               | Value                                                                     |
| ---------------------- | ------------------------------------------------------------------------- |
| `PUBLIC_URL`           | The public `https://` address                                             |
| `DATABASE_URL`         | Postgres connection string                                                |
| `SESSION_SECRET`       | At least 32 random characters. Changing it signs everyone out             |
| `GITHUB_CLIENT_ID`     | From the GitHub App                                                       |
| `GITHUB_CLIENT_SECRET` | From the GitHub App                                                       |
| `GITHUB_REPO`          | `gabiliz/forge-ui`                                                        |
| `TRUST_PROXY_HOPS`     | Number of reverse proxies in front (usually `1`), used by the rate limits |

`/api/health` answers 200 when the database is reachable.

### Fly.io and Neon

`fly.toml` has the settings that are not secret. After the setup, every push to `main` that touches the Studio deploys it (`.github/workflows/studio.yml`).

1. **Database:** create a [Neon](https://console.neon.tech) project in AWS us-east-1. Under Connect, turn off connection pooling and copy the connection string. Migrations need the direct connection, and one small server does not need the pooler.
2. **GitHub App:** follow the steps above with `https://studio.gabiliz.dev/api/auth/github/callback` as the callback URL.
3. **App:** install [flyctl](https://fly.io/docs/flyctl/install/), then create the app. If the name is taken, choose another one and change it in `fly.toml`.

   ```bash
   fly auth login
   fly apps create forge-studio
   ```

4. **Secrets:** run this and paste the four values, one `NAME=value` per line: `DATABASE_URL`, `SESSION_SECRET` (from `openssl rand -hex 32`), `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`. Finish with Ctrl+D. This keeps them out of the shell history.

   ```bash
   fly secrets import
   ```

5. **First deploy:**

   ```bash
   fly deploy --local-only --ha=false
   ```

6. **Domain:** add a `CNAME` record from `studio` to `forge-studio.fly.dev`, then ask for the certificate. The command also lists any other record it needs.

   ```bash
   fly certs add studio.gabiliz.dev
   ```

7. **Automatic deploys:** store a token that can only deploy this app, and turn the workflow on. `gh secret set` asks for the value.

   ```bash
   fly tokens create deploy --expiry 8760h
   gh secret set FLY_API_TOKEN
   gh variable set STUDIO_DEPLOY --body true
   ```

   The token expires after a year.

Neon suspends the database when nobody uses it, so the first request after a break is slower. Do not point an uptime monitor at `/api/health`: each check wakes the database and uses up the free hours.

# Running Token Studio

## Development

```bash
pnpm dev:studio
```

This starts Postgres in Docker, then the API and the Studio. Open http://localhost:5173. Signing in uses a fake GitHub that runs next to the API, and releases open fake pull requests in memory. The API reference is at http://localhost:4000/api/docs.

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

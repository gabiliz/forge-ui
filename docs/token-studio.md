# Running Token Studio

## Development

```bash
pnpm dev:studio
```

This starts Postgres in Docker, then the API and the Studio. Open http://localhost:5173. Signing in uses a fake GitHub that runs next to the API, and releases open fake pull requests in memory. The API reference is at http://localhost:4000/api/docs.

## With the real GitHub

1. [Register a GitHub App](https://github.com/settings/apps/new) for the account that owns the repository:
   - **Callback URL:** `<PUBLIC_URL>/api/auth/github/callback`, for example `http://localhost:5173/api/auth/github/callback`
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

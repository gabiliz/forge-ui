/** A disposable Postgres (Docker) and a fake GitHub, used by the API tests and the Studio e2e tests. */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { startFakeGitHub } from './fake-github.ts';

export async function startTestStack(env: { PUBLIC_URL: string } & Record<string, string>) {
  const [postgres, github] = await Promise.all([
    new PostgreSqlContainer('postgres:18-alpine').start(),
    startFakeGitHub(),
  ]);
  const databaseUrl = postgres.getConnectionUri();
  // The real migrations, so a schema change without one fails here.
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: join(import.meta.dirname, '..'),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });
  return {
    github,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'error',
      DATABASE_URL: databaseUrl,
      SESSION_SECRET: 'test-secret-test-secret-test-secret',
      GITHUB_CLIENT_ID: 'fake',
      GITHUB_CLIENT_SECRET: 'fake',
      GITHUB_REPO: 'gabiliz/forge-ui',
      GITHUB_URL: github.url,
      GITHUB_API_URL: github.apiUrl,
      ...env,
    },
    stop: async () => {
      await github.close();
      await postgres.stop();
    },
  };
}

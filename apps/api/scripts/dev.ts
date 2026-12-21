/**
 * Development server. Without GITHUB_CLIENT_ID it starts a fake GitHub, so the whole flow works with
 * only the Postgres in docker-compose.yml. To use the real one, copy .env.example to .env and fill it in.
 */
import { execFileSync } from 'node:child_process';
import { startFakeGitHub } from './fake-github.ts';

const defaults: Record<string, string> = {
  PUBLIC_URL: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://forge:forge@localhost:5433/forge',
  SESSION_SECRET: 'development-only-secret-development-only',
  GITHUB_REPO: 'gabiliz/forge-ui',
};

if (!process.env.GITHUB_CLIENT_ID) {
  const github = await startFakeGitHub(4010);
  Object.assign(defaults, {
    GITHUB_CLIENT_ID: 'fake',
    GITHUB_CLIENT_SECRET: 'fake',
    GITHUB_URL: github.url,
    GITHUB_API_URL: github.apiUrl,
  });
  console.log(`Using a fake GitHub at ${github.url}`);
}
for (const [name, value] of Object.entries(defaults)) process.env[name] ??= value;

execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
await import('../src/server.ts');

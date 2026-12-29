import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serializeJson, setTokenValue, type TokenDocument } from '@gabiliz/forge-shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startTestStack } from '../scripts/test-stack.ts';
import { buildApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createDb, type Db } from '../src/db.ts';
import { createGitHub } from '../src/github.ts';

const ORIGIN = 'http://studio.test';
const ACCENT = 'core/color.json#color.brand.600';
const MISSING = '00000000-0000-4000-8000-000000000000';

let stack: Awaited<ReturnType<typeof startTestStack>>;
let db: Db;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  stack = await startTestStack({ PUBLIC_URL: ORIGIN });
  const config = loadConfig(stack.env);
  db = createDb(config.DATABASE_URL);
  app = await buildApp({ config, db, github: createGitHub(config) });
  await app.ready();
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
  await stack?.stop();
});

const ada = { id: 1, login: 'ada', name: 'Ada Lovelace' };
const grace = { id: 2, login: 'grace', name: 'Grace Hopper' };
let address = 0;

/** Goes through the real sign-in redirects and returns a client that sends the session cookie. */
async function signIn(user = ada) {
  stack.github.state.user = user;
  // A different address for each client keeps the rate limits out of unrelated tests.
  const remoteAddress = `10.0.${Math.floor(++address / 250)}.${(address % 250) + 1}`;
  const start = await app.inject({ url: '/api/auth/github', remoteAddress });
  const login = start.cookies.find((cookie) => cookie.name === 'forge_login');
  const authorize = await fetch(start.headers.location as string, { redirect: 'manual' });
  const callback = new URL(authorize.headers.get('location') as string);
  const done = await app.inject({
    url: callback.pathname + callback.search,
    cookies: { forge_login: login?.value ?? '' },
    remoteAddress,
  });
  const session = done.cookies.find((cookie) => cookie.name === 'forge_session');
  const cookies = { forge_session: session?.value ?? '' };
  return {
    cookies,
    done,
    session,
    get: (url: string) => app.inject({ url, cookies, remoteAddress }),
    send: (method: 'POST' | 'PUT', url: string, payload: object = {}) =>
      app.inject({ method, url, payload, cookies, headers: { origin: ORIGIN }, remoteAddress }),
  };
}
type Client = Awaited<ReturnType<typeof signIn>>;

const createSet = async (client: Client) =>
  (await client.send('POST', '/api/token-sets', { name: 'Brand' })).json();

async function saveColor(
  client: Client,
  set: Awaited<ReturnType<typeof createSet>>,
  value: string,
) {
  return client.send('PUT', `/api/token-sets/${set.id}`, {
    baseVersionId: set.version.id,
    message: 'New accent',
    document: setTokenValue(set.version.document as TokenDocument, ACCENT, value),
  });
}

describe('content security policy', () => {
  it('allows Google Fonts and no other outside host for styles and fonts', async () => {
    const response = await app.inject({ url: '/api/health' });
    const policy = String(response.headers['content-security-policy']).split(';');
    expect(policy).toContain("style-src 'self' https://fonts.googleapis.com");
    expect(policy).toContain("font-src 'self' https://fonts.gstatic.com");
    expect(policy).toContain("default-src 'self'");
  });
});

describe('sign-in', () => {
  it('starts a session with a protected cookie', async () => {
    const client = await signIn();
    expect(client.done.headers.location).toBe('/');
    expect(client.session).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
    expect((await client.get('/api/me')).json()).toMatchObject({ login: 'ada', name: ada.name });
  });

  it('stores neither the session token nor the GitHub token in plain text', async () => {
    const client = await signIn();
    const rows = JSON.stringify(await db.session.findMany());
    expect(rows).not.toContain(client.cookies.forge_session);
    expect(rows).not.toContain('fake_');
  });

  it('rejects a callback the browser did not start', async () => {
    const response = await app.inject({ url: '/api/auth/github/callback?code=x&state=y' });
    expect(response.headers.location).toBe('/?error=login');
    expect(response.cookies.some((cookie) => cookie.name === 'forge_session')).toBe(false);
  });

  it('ends the session on logout and on expiry', async () => {
    const client = await signIn();
    expect((await client.send('POST', '/api/auth/logout')).statusCode).toBe(204);
    expect((await client.get('/api/me')).statusCode).toBe(401);

    const other = await signIn();
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await other.get('/api/me')).statusCode).toBe(401);
  });
});

describe('access', () => {
  it.each([
    ['GET', '/api/me', undefined],
    ['GET', '/api/token-sets', undefined],
    ['POST', '/api/token-sets', { name: 'x' }],
    ['GET', `/api/token-sets/${MISSING}`, undefined],
    ['GET', `/api/token-sets/${MISSING}/versions`, undefined],
    ['GET', `/api/versions/${MISSING}/diff/${MISSING}`, undefined],
    ['POST', '/api/releases', { tokenVersionId: MISSING, bump: 'patch', summary: 'x' }],
  ] as const)('%s %s needs a session', async (method, url, payload) => {
    const response = await app.inject({
      method,
      url,
      headers: { origin: ORIGIN },
      ...(payload && { payload }),
    });
    expect(response.statusCode).toBe(401);
  });

  it('refuses writes from other origins', async () => {
    const client = await signIn();
    for (const headers of [{}, { origin: 'https://evil.test' }]) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/token-sets',
        payload: { name: 'x' },
        cookies: client.cookies,
        headers,
      });
      expect(response.json().error).toBe('bad_origin');
    }
  });

  it('hides sets, versions and releases from other users', async () => {
    const owner = await signIn();
    const set = await createSet(owner);
    const other = await signIn(grace);
    const versionId = set.version.id;
    const responses = await Promise.all([
      other.get(`/api/token-sets/${set.id}`),
      other.get(`/api/token-sets/${set.id}/versions`),
      other.get(`/api/versions/${versionId}/diff/${versionId}`),
      saveColor(other, set, '#0000ff'),
      other.send('POST', '/api/releases', {
        tokenVersionId: versionId,
        bump: 'patch',
        summary: 'x',
      }),
    ]);
    expect(responses.map((r) => r.statusCode)).toEqual([404, 404, 404, 404, 404]);
    expect((await other.get('/api/token-sets')).json()).toEqual([]);
  });

  it('limits how often a client can start signing in', async () => {
    const attempts = await Promise.all(
      Array.from({ length: 21 }, () =>
        app.inject({ url: '/api/auth/github', remoteAddress: '10.9.9.9' }),
      ),
    );
    expect(attempts.filter((r) => r.statusCode === 429)).toHaveLength(1);
  });
});

describe('versions', () => {
  it('starts from the repository, saves versions and diffs them', async () => {
    const client = await signIn();
    const set = await createSet(client);
    expect(set.version).toMatchObject({ number: 1, createdBy: ada.name, release: null });

    const saved = await saveColor(client, set, '#0b5cad');
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({ number: 2, message: 'New accent' });
    expect((await client.get(`/api/token-sets/${set.id}`)).json().version).toEqual(saved.json());

    const history = (await client.get(`/api/token-sets/${set.id}/versions`)).json();
    expect(history.map((v: { number: number }) => v.number)).toEqual([2, 1]);

    const diff = await client.get(`/api/versions/${set.version.id}/diff/${saved.json().id}`);
    expect(diff.json().changes).toEqual([
      expect.objectContaining({ id: ACCENT, before: '#2557d6', after: '#0b5cad' }),
    ]);
  });

  it('refuses low contrast and names the pairs', async () => {
    const client = await signIn();
    const response = await saveColor(client, await createSet(client), '#cfe0ff');
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: 'low_contrast',
      details: expect.arrayContaining([
        expect.stringMatching(/^light: fg\.on-accent on accent\.default is 1\.\d\d, needs 4\.5$/),
      ]),
    });
  });

  it('refuses invalid values, new tokens, empty saves and malformed bodies', async () => {
    const client = await signIn();
    const set = await createSet(client);
    expect((await saveColor(client, set, 'blue')).json().error).toBe('invalid_tokens');
    expect((await saveColor(client, set, '#2557d6')).json().error).toBe('no_changes');

    const save = (document: object) =>
      client.send('PUT', `/api/token-sets/${set.id}`, {
        baseVersionId: set.version.id,
        message: 'x',
        document,
      });
    const extra = structuredClone(set.version.document);
    extra['core/color.json'].color.pink = { $value: '#ff00ff' };
    expect((await save(extra)).json().error).toBe('shape_changed');
    expect((await save({ 'core/color.json': {} })).statusCode).toBe(400);
  });

  it('refuses a save from an old version, also when two arrive together', async () => {
    const client = await signIn();
    const set = await createSet(client);
    const both = await Promise.all([
      saveColor(client, set, '#0b5cad'),
      saveColor(client, set, '#0b5cae'),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const late = await saveColor(client, set, '#0b5caf');
    expect(late.json().error).toBe('stale_version');
  });
});

describe('releases', () => {
  let client: Client;
  let versionId: string;
  let document: TokenDocument;

  beforeEach(async () => {
    stack.github.state.canWrite = true;
    stack.github.state.pulls.length = 0;
    client = await signIn();
    const saved = (await saveColor(client, await createSet(client), '#0b5cad')).json();
    versionId = saved.id;
    document = saved.document;
  });

  const release = () =>
    client.send('POST', '/api/releases', {
      tokenVersionId: versionId,
      bump: 'minor',
      summary: 'Use a calmer accent color.',
    });

  it('opens one pull request with only the changed file and a changeset', async () => {
    const response = await release();
    expect(response.statusCode).toBe(201);
    const [pull] = stack.github.state.pulls;
    expect(response.json()).toMatchObject({ status: 'OPENED', prUrl: pull?.html_url });
    expect(pull?.body).toContain('| `color.brand.600` | color.json | `#2557d6` | `#0b5cad` |');

    const changeset = `.changeset/studio-${versionId.slice(0, 8)}.md`;
    expect(pull?.files).toEqual({
      'packages/tokens/src/core/color.json': serializeJson(document['core/color.json']),
      [changeset]: '---\n"@gabiliz/forge-tokens": minor\n---\n\nUse a calmer accent color.\n',
    });

    // The stored JSON kept its key order: the file differs from the repository in one line.
    const original = readFileSync(
      join(import.meta.dirname, '../../../packages/tokens/src/core/color.json'),
      'utf8',
    ).split('\n');
    const released = pull?.files['packages/tokens/src/core/color.json']?.split('\n') ?? [];
    expect(released.filter((line, i) => line !== original[i])).toEqual([
      '        "$value": "#0b5cad"',
    ]);
  });

  it('returns the same pull request the second time', async () => {
    const first = await release();
    const second = await release();
    expect(second.statusCode).toBe(200);
    expect(second.json()).toEqual(first.json());
    expect(stack.github.state.pulls).toHaveLength(1);
  });

  it('opens one pull request when asked twice at once', async () => {
    const both = await Promise.all([release(), release()]);
    expect(both.filter((r) => r.statusCode === 201)).toHaveLength(1);
    expect(stack.github.state.pulls).toHaveLength(1);
  });

  it('can be retried after GitHub fails halfway', async () => {
    stack.github.state.failNextPull = true;
    expect((await release()).statusCode).toBe(502);
    expect((await release()).statusCode).toBe(201);
    expect(stack.github.state.pulls).toHaveLength(1);
  });

  it('explains when the account cannot write to the repository', async () => {
    stack.github.state.canWrite = false;
    const response = await release();
    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe('no_write_access');
  });

  it('refuses a version that matches the repository', async () => {
    const set = await createSet(client);
    const response = await client.send('POST', '/api/releases', {
      tokenVersionId: set.version.id,
      bump: 'patch',
      summary: 'x',
    });
    expect(response.json().error).toBe('nothing_to_release');
  });
});

describe('the rest', () => {
  it('describes every route in OpenAPI', async () => {
    const { paths } = (await app.inject({ url: '/api/docs/json' })).json();
    expect(Object.keys(paths).sort()).toEqual([
      '/api/auth/github',
      '/api/auth/github/callback',
      '/api/auth/logout',
      '/api/me',
      '/api/releases',
      '/api/token-sets',
      '/api/token-sets/{id}',
      '/api/token-sets/{id}/versions',
      '/api/versions/{a}/diff/{b}',
    ]);
  });

  it('reports every missing variable at boot', () => {
    expect(() => loadConfig({ SESSION_SECRET: 'short' })).toThrow(
      /32 random characters[\s\S]*DATABASE_URL|DATABASE_URL[\s\S]*32 random characters/,
    );
  });
});

/**
 * A stand-in for the parts of GitHub the API uses, for development and tests: sign-in and reading
 * the token files, which come from this repository. Nothing here needs a GitHub App, and the API has
 * no test-only sign-in.
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import fastify from 'fastify';

const repoRoot = join(import.meta.dirname, '../../..');

export async function startFakeGitHub(port = 0) {
  const app = fastify();
  const codes = new Map<string, { challenge: string; user: number }>();
  const tokens = new Map<string, number>();
  const state = {
    /** Who signs in next. */
    user: { id: 1, login: 'ada', name: 'Ada Lovelace' },
  };
  const users = new Map<number, typeof state.user>();

  app.get<{ Querystring: Record<string, string> }>('/login/oauth/authorize', (request, reply) => {
    const { redirect_uri, state: loginState, code_challenge = '' } = request.query;
    const code = randomUUID();
    users.set(state.user.id, state.user);
    codes.set(code, { challenge: code_challenge, user: state.user.id });
    return reply.redirect(`${redirect_uri}?code=${code}&state=${loginState}`);
  });

  app.post<{ Body: Record<string, string> }>('/login/oauth/access_token', (request) => {
    const { code = '', code_verifier = '' } = request.body;
    const login = codes.get(code);
    codes.delete(code);
    const challenge = createHash('sha256').update(code_verifier).digest('base64url');
    if (login?.challenge !== challenge) return { error: 'bad_verification_code' };
    const token = `fake_${randomUUID()}`;
    tokens.set(token, login.user);
    return { access_token: token, expires_in: 28_800, token_type: 'bearer' };
  });

  app.register(
    async (api) => {
      api.addHook('onRequest', async (request, reply) => {
        const user = tokens.get(
          request.headers.authorization?.replace(/^(token|bearer) /i, '') ?? '',
        );
        if (!user) return reply.code(401).send({ message: 'Bad credentials' });
      });

      api.get('/user', (request) =>
        users.get(
          tokens.get(request.headers.authorization?.replace(/^(token|bearer) /i, '') ?? '') ?? 0,
        ),
      );

      const repo = '/repos/:owner/:repo';
      api.get<{ Params: { '*': string } }>(`${repo}/contents/*`, async (request, reply) => {
        const path = request.params['*'];
        if (!path.startsWith('packages/tokens/src/') || path.includes('..'))
          return reply.code(404).send({ message: 'Not Found' });
        const content = await readFile(join(repoRoot, path));
        return { type: 'file', encoding: 'base64', content: content.toString('base64') };
      });
    },
    { prefix: '/api/v3' },
  );

  const url = await app.listen({ host: '127.0.0.1', port });
  return { url, apiUrl: `${url}/api/v3`, state, close: () => app.close() };
}

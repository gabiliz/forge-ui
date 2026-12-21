/**
 * A stand-in for the parts of GitHub the API uses, for development and tests: sign-in, reading files
 * and opening pull requests. It starts from the files in this repository and keeps changes in memory,
 * so nothing here needs a GitHub App and the API has no test-only sign-in.
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import fastify from 'fastify';

const repoRoot = join(import.meta.dirname, '../../..');
const sha = () => randomUUID().replaceAll('-', '').padEnd(40, '0');

export interface FakePull {
  number: number;
  title: string;
  body: string;
  head: string;
  html_url: string;
  /** Files the pull request changes. */
  files: Record<string, string>;
}

export async function startFakeGitHub(port = 0) {
  const app = fastify();
  const codes = new Map<string, { challenge: string; user: number }>();
  const tokens = new Map<string, number>();
  const trees = new Map<string, Record<string, string>>([['base-tree', {}]]);
  const commits = new Map<string, string>([['base-commit', 'base-tree']]);
  const refs = new Map<string, string>([['heads/main', 'base-commit']]);
  const pulls: FakePull[] = [];
  const state = {
    /** Who signs in next. */
    user: { id: 1, login: 'ada', name: 'Ada Lovelace' },
    canWrite: true,
    /** Makes the next pull request fail, after its branch was created. */
    failNextPull: false,
    pulls,
  };
  const users = new Map<number, typeof state.user>();
  let url = '';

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
        const writes = request.method !== 'GET';
        if (writes && !state.canWrite) return reply.code(404).send({ message: 'Not Found' });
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
      api.get<{ Params: { '*': string } }>(`${repo}/git/ref/*`, (request, reply) => {
        const commit = refs.get(request.params['*']);
        return commit
          ? { object: { sha: commit } }
          : reply.code(404).send({ message: 'Not Found' });
      });
      api.get<{ Params: { sha: string } }>(`${repo}/git/commits/:sha`, (request) => ({
        tree: { sha: commits.get(request.params.sha) },
      }));
      api.post<{ Body: { tree: { path: string; content: string }[] } }>(
        `${repo}/git/trees`,
        (request, reply) => {
          const id = sha();
          trees.set(id, Object.fromEntries(request.body.tree.map((f) => [f.path, f.content])));
          return reply.code(201).send({ sha: id });
        },
      );
      api.post<{ Body: { tree: string } }>(`${repo}/git/commits`, (request, reply) => {
        const id = sha();
        commits.set(id, request.body.tree);
        return reply.code(201).send({ sha: id });
      });
      api.post<{ Body: { ref: string; sha: string } }>(`${repo}/git/refs`, (request, reply) => {
        const name = request.body.ref.replace('refs/', '');
        if (refs.has(name)) return reply.code(422).send({ message: 'Reference already exists' });
        refs.set(name, request.body.sha);
        return reply.code(201).send({});
      });
      api.patch<{ Params: { '*': string }; Body: { sha: string } }>(
        `${repo}/git/refs/*`,
        (request) => {
          refs.set(request.params['*'], request.body.sha);
          return {};
        },
      );
      api.get<{ Querystring: { head: string } }>(`${repo}/pulls`, (request) =>
        pulls.filter((pull) => request.query.head.endsWith(`:${pull.head}`)),
      );
      api.post<{ Body: { title: string; body: string; head: string } }>(
        `${repo}/pulls`,
        (request, reply) => {
          if (state.failNextPull) {
            state.failNextPull = false;
            return reply.code(500).send({ message: 'Server Error' });
          }
          const { title, body, head } = request.body;
          const number = pulls.length + 1;
          const pull: FakePull = {
            number,
            title,
            body,
            head,
            html_url: `${url}/pull/${number}`,
            files: trees.get(commits.get(refs.get(`heads/${head}`) ?? '') ?? '') ?? {},
          };
          pulls.push(pull);
          return reply.code(201).send(pull);
        },
      );
    },
    { prefix: '/api/v3' },
  );

  app.get<{ Params: { number: string } }>('/pull/:number', (request, reply) => {
    const pull = pulls[Number(request.params.number) - 1];
    if (!pull) return reply.code(404).send('Not found');
    const files = Object.entries(pull.files).map(([path, content]) => `=== ${path}\n${content}`);
    return reply
      .type('text/plain; charset=utf-8')
      .send(`[fake GitHub] ${pull.title}\n\n${pull.body}\n${files.join('\n')}`);
  });

  url = await app.listen({ host: '127.0.0.1', port });
  return { url, apiUrl: `${url}/api/v3`, state, close: () => app.close() };
}

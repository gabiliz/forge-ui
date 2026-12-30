import { TOKEN_FILES, type TokenDocument } from '@gabiliz/forge-shared';
import { Octokit } from '@octokit/rest';
import { z } from 'zod';
import type { Config } from './config.ts';
import { HttpError } from './errors.ts';

const TOKENS_DIR = 'packages/tokens/src';

const tokenResponse = z.union([
  z.object({ access_token: z.string(), expires_in: z.number().optional() }),
  z.object({ error: z.string() }),
]);

/** Everything the API asks GitHub, always with the signed-in user's own token. */
export function createGitHub(config: Config) {
  const [owner, repo] = config.GITHUB_REPO.split('/') as [string, string];
  const base = config.GITHUB_BASE_BRANCH;
  const redirectUri = `${config.PUBLIC_URL}/api/auth/github/callback`;

  const octokit = (auth: string) =>
    new Octokit({ auth, baseUrl: config.GITHUB_API_URL, request: { timeout: 15_000 } });

  async function readFile(client: Octokit, path: string, ref: string): Promise<string> {
    const { data } = await client.repos.getContent({ owner, repo, path, ref });
    if (Array.isArray(data) || data.type !== 'file') throw new Error(`${path} is not a file.`);
    return Buffer.from(data.content, 'base64').toString('utf8');
  }

  async function readDocument(client: Octokit, ref: string): Promise<TokenDocument> {
    const entries = await Promise.all(
      TOKEN_FILES.map(async (file) => [
        file,
        JSON.parse(await readFile(client, `${TOKENS_DIR}/${file}`, ref)),
      ]),
    );
    return Object.fromEntries(entries) as TokenDocument;
  }

  return {
    authorizeUrl(state: string, codeChallenge: string): string {
      const params = new URLSearchParams({
        client_id: config.GITHUB_CLIENT_ID,
        redirect_uri: redirectUri,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
      });
      return `${config.GITHUB_URL}/login/oauth/authorize?${params}`;
    },

    async exchangeCode(code: string, codeVerifier: string) {
      const response = await fetch(`${config.GITHUB_URL}/login/oauth/access_token`, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({
          client_id: config.GITHUB_CLIENT_ID,
          client_secret: config.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: redirectUri,
          code_verifier: codeVerifier,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = tokenResponse.parse(await response.json());
      if ('error' in body)
        throw new HttpError(401, 'login_failed', 'GitHub did not accept the sign-in. Try again.');
      return { accessToken: body.access_token, expiresIn: body.expires_in };
    },

    async getUser(accessToken: string) {
      const { data } = await octokit(accessToken).users.getAuthenticated();
      return { githubId: data.id, login: data.login, name: data.name || data.login };
    },

    /** The tokens on the base branch right now. */
    readTokens: (accessToken: string) => readDocument(octokit(accessToken), base),
  };
}

export type GitHub = ReturnType<typeof createGitHub>;

import {
  type CreateRelease,
  diffDocuments,
  hasSameShape,
  serializeJson,
  setTokenValue,
  TOKEN_FILES,
  type TokenChange,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { Octokit } from '@octokit/rest';
import { z } from 'zod';
import type { Config } from './config.ts';
import { HttpError } from './errors.ts';

const TOKENS_DIR = 'packages/tokens/src';
const PACKAGE = '@gabiliz/forge-tokens';

const tokenResponse = z.union([
  z.object({ access_token: z.string(), expires_in: z.number().optional() }),
  z.object({ error: z.string() }),
]);

export interface PullRequestInput extends Pick<CreateRelease, 'bump' | 'summary'> {
  document: TokenDocument;
  versionId: string;
  setName: string;
  versionNumber: number;
}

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

    /**
     * One commit on a new branch with the changed token files and a changeset, then a pull request.
     * Running it again for the same version reuses the branch and the pull request.
     */
    async openPullRequest(accessToken: string, input: PullRequestInput): Promise<string> {
      const client = octokit(accessToken);
      const { data: baseRef } = await client.git.getRef({ owner, repo, ref: `heads/${base}` });
      const parent = baseRef.object.sha;
      const current = await readDocument(client, parent);

      if (!hasSameShape(current, input.document))
        throw new HttpError(
          409,
          'tokens_moved',
          `Tokens were added or removed on ${base} since this set was created. Create a new set to continue.`,
        );
      const changes = diffDocuments(current, input.document);
      if (changes.length === 0)
        throw new HttpError(409, 'nothing_to_release', `${base} already has these values.`);

      // Only the changed values go in, so the rest of each file stays exactly as it is.
      const next = changes.reduce(
        (document, { id, after }) => setTokenValue(document, id, after),
        current,
      );
      const slug = `studio-${input.versionId.slice(0, 8)}`;
      const files = [...new Set(changes.map((change) => change.file))].map((file) => ({
        path: `${TOKENS_DIR}/${file}`,
        content: serializeJson(next[file]),
      }));
      files.push({ path: `.changeset/${slug}.md`, content: changeset(input) });

      const { data: parentCommit } = await client.git.getCommit({
        owner,
        repo,
        commit_sha: parent,
      });
      const { data: tree } = await client.git.createTree({
        owner,
        repo,
        base_tree: parentCommit.tree.sha,
        tree: files.map((file) => ({ ...file, mode: '100644' as const, type: 'blob' as const })),
      });
      const title = 'feat(tokens): update tokens from token studio';
      const { data: commit } = await client.git.createCommit({
        owner,
        repo,
        message: title,
        tree: tree.sha,
        parents: [parent],
      });

      const branch = `tokens/${slug}`;
      try {
        await client.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: commit.sha });
      } catch (error) {
        if (statusOf(error) !== 422) throw error;
        // An earlier attempt created the branch and then failed.
        await client.git.updateRef({
          owner,
          repo,
          ref: `heads/${branch}`,
          sha: commit.sha,
          force: true,
        });
      }

      const { data: existing } = await client.pulls.list({
        owner,
        repo,
        head: `${owner}:${branch}`,
        state: 'open',
      });
      if (existing[0]) return existing[0].html_url;
      const { data: pull } = await client.pulls.create({
        owner,
        repo,
        head: branch,
        base,
        title,
        body: pullRequestBody(input, changes),
      });
      return pull.html_url;
    },
  };
}

export type GitHub = ReturnType<typeof createGitHub>;

export const statusOf = (error: unknown): number | undefined =>
  error instanceof Error && 'status' in error && typeof error.status === 'number'
    ? error.status
    : undefined;

const changeset = ({ bump, summary }: PullRequestInput) =>
  `---\n"${PACKAGE}": ${bump}\n---\n\n${summary}\n`;

function pullRequestBody(input: PullRequestInput, changes: TokenChange[]): string {
  const show = (value: unknown) =>
    `\`${typeof value === 'string' ? value : JSON.stringify(value)}\``;
  const rows = changes.map(
    ({ file, path, before, after }) =>
      `| \`${path}\` | ${file.split('/')[1]} | ${show(before)} | ${show(after)} |`,
  );
  return [
    input.summary,
    '',
    `Opened from Token Studio: **${input.setName.replace(/[*_`<>[\]@#\\]/g, '')}**, version ${input.versionNumber}.`,
    '',
    '| Token | File | Before | After |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    'Every checked color pair meets its contrast target.',
    '',
  ].join('\n');
}

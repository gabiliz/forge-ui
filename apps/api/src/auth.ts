import { errorSchema, userSchema } from '@gabiliz/forge-shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Config } from './config.ts';
import { decrypt, encrypt, randomToken, sha256 } from './crypto.ts';
import type { Db } from './db.ts';
import { HttpError } from './errors.ts';
import type { GitHub } from './github.ts';

const SESSION_COOKIE = 'forge_session';
const LOGIN_COOKIE = 'forge_login';
/** GitHub App user tokens last 8 hours, and a session never outlives its token. */
const MAX_SESSION_SECONDS = 8 * 60 * 60;

export interface SessionUser {
  id: string;
  login: string;
  name: string;
  /** The user's own GitHub token. Never send it to the client. */
  accessToken: string;
}

export interface Deps {
  config: Config;
  db: Db;
  github: GitHub;
}

export function createAuth({ config, db, github }: Deps) {
  const cookie = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.PUBLIC_URL.startsWith('https:'),
  };

  async function requireUser(request: FastifyRequest): Promise<SessionUser> {
    const token = request.cookies[SESSION_COOKIE];
    const session = token
      ? await db.session.findUnique({
          where: { tokenHash: sha256(token) },
          include: { user: true },
        })
      : null;
    const accessToken =
      session && session.expiresAt > new Date()
        ? decrypt(session.accessToken, config.SESSION_SECRET)
        : null;
    if (!session || !accessToken)
      throw new HttpError(401, 'unauthenticated', 'Sign in to continue.');
    const { id, login, name } = session.user;
    return { id, login, name, accessToken };
  }

  async function startSession(reply: FastifyReply, code: string, verifier: string) {
    const { accessToken, expiresIn } = await github.exchangeCode(code, verifier);
    const { githubId, ...profile } = await github.getUser(accessToken);
    const user = await db.user.upsert({
      where: { githubId },
      create: { githubId, ...profile },
      update: profile,
    });
    const maxAge = Math.min(expiresIn ?? MAX_SESSION_SECONDS, MAX_SESSION_SECONDS);
    const token = randomToken();
    await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await db.session.create({
      data: {
        tokenHash: sha256(token),
        userId: user.id,
        accessToken: encrypt(accessToken, config.SESSION_SECRET),
        expiresAt: new Date(Date.now() + maxAge * 1000),
      },
    });
    reply.setCookie(SESSION_COOKIE, token, { ...cookie, maxAge });
  }

  const routes: FastifyPluginAsyncZod = async (app) => {
    const loginLimit = { rateLimit: { max: 20, timeWindow: '1 minute' } };

    app.get(
      '/auth/github',
      { config: loginLimit, schema: { tags: ['auth'], summary: 'Start the GitHub sign-in' } },
      async (_request, reply) => {
        const state = randomToken();
        const verifier = randomToken();
        reply.setCookie(LOGIN_COOKIE, `${state}.${verifier}`, {
          ...cookie,
          path: '/api/auth',
          maxAge: 600,
          signed: true,
        });
        return reply.redirect(github.authorizeUrl(state, sha256(verifier)));
      },
    );

    app.get(
      '/auth/github/callback',
      {
        config: loginLimit,
        schema: {
          tags: ['auth'],
          summary: 'GitHub redirects here after sign-in',
          querystring: z.object({
            code: z.string().optional(),
            state: z.string().optional(),
          }),
        },
      },
      async (request, reply) => {
        const { code, state } = request.query;
        const saved = request.unsignCookie(request.cookies[LOGIN_COOKIE] ?? '');
        const [expectedState, verifier] = saved.valid ? saved.value.split('.') : [];
        reply.clearCookie(LOGIN_COOKIE, { ...cookie, path: '/api/auth' });
        // No code: the person declined on GitHub. Wrong state: this browser did not start the sign-in.
        if (!code || !verifier || !state || state !== expectedState)
          return reply.redirect('/?error=login');
        try {
          await startSession(reply, code, verifier);
        } catch (error) {
          request.log.warn({ err: error }, 'sign-in failed');
          return reply.redirect('/?error=login');
        }
        return reply.redirect('/');
      },
    );

    app.post(
      '/auth/logout',
      {
        schema: { tags: ['auth'], summary: 'Sign out', response: { 204: z.void() } },
      },
      async (request, reply) => {
        const token = request.cookies[SESSION_COOKIE];
        if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
        reply.clearCookie(SESSION_COOKIE, cookie);
        return reply.code(204).send();
      },
    );

    app.get(
      '/me',
      {
        schema: {
          tags: ['auth'],
          summary: 'The signed-in user',
          response: { 200: userSchema, 401: errorSchema },
        },
      },
      async (request) => {
        const { id, login, name } = await requireUser(request);
        return { id, login, name };
      },
    );
  };

  return { requireUser, routes };
}

export type RequireUser = ReturnType<typeof createAuth>['requireUser'];

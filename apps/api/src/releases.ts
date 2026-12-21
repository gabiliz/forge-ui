import { createReleaseSchema, errorSchema, releaseSchema } from '@gabiliz/forge-shared';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Deps, RequireUser } from './auth.ts';
import { HttpError, notFound } from './errors.ts';
import { statusOf } from './github.ts';
import { assertReleasable, documentOf } from './token-sets.ts';

/** A release still pending after this long was cut off (for example by a restart) and can be retried. */
const PENDING_TIMEOUT_MS = 2 * 60 * 1000;

export const releaseRoutes =
  ({ config, db, github }: Deps, requireUser: RequireUser): FastifyPluginAsyncZod =>
  async (app) => {
    app.post(
      '/releases',
      {
        config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
        schema: {
          tags: ['releases'],
          summary: 'Open a pull request with a version’s tokens and a changeset',
          description: 'A version is released once. Asking again returns the same pull request.',
          body: createReleaseSchema,
          response: {
            200: releaseSchema,
            201: releaseSchema,
            401: errorSchema,
            403: errorSchema,
            404: errorSchema,
            409: errorSchema,
            422: errorSchema,
            502: errorSchema,
          },
        },
      },
      async (request, reply) => {
        const user = await requireUser(request);
        const { tokenVersionId, bump, summary } = request.body;
        const version = await db.tokenVersion.findFirst({
          where: { id: tokenVersionId, tokenSet: { ownerId: user.id } },
          include: { tokenSet: true, release: true },
        });
        if (!version) throw notFound('Version');
        if (version.release?.status === 'OPENED') return version.release;
        assertReleasable(documentOf(version));

        // Claim the version, so two clicks cannot open two pull requests.
        await db.release.createMany({
          data: { tokenVersionId, status: 'FAILED' },
          skipDuplicates: true,
        });
        const claimed = await db.release.updateMany({
          where: {
            tokenVersionId,
            OR: [
              { status: 'FAILED' },
              { status: 'PENDING', updatedAt: { lt: new Date(Date.now() - PENDING_TIMEOUT_MS) } },
            ],
          },
          data: { status: 'PENDING' },
        });
        if (claimed.count === 0)
          throw new HttpError(409, 'release_running', 'This version is already being released.');

        try {
          const prUrl = await github.openPullRequest(user.accessToken, {
            document: documentOf(version),
            versionId: version.id,
            versionNumber: version.number,
            setName: version.tokenSet.name,
            bump,
            summary,
          });
          const release = await db.release.update({
            where: { tokenVersionId },
            data: { status: 'OPENED', prUrl },
          });
          reply.code(201);
          return release;
        } catch (error) {
          await db.release.update({ where: { tokenVersionId }, data: { status: 'FAILED' } });
          if (error instanceof HttpError) throw error;
          const status = statusOf(error);
          // GitHub errors carry the whole request, tokens file included. The message is enough.
          request.log.error(
            status ? { githubStatus: status, githubMessage: String(error) } : { err: error },
            'release failed',
          );
          if (status === 401)
            throw new HttpError(
              401,
              'unauthenticated',
              'Your GitHub session ended. Sign in again.',
            );
          // GitHub answers 404 when the token cannot write to the repository.
          if (status === 403 || status === 404)
            throw new HttpError(
              403,
              'no_write_access',
              `Your GitHub account cannot open releases in ${config.GITHUB_REPO}.`,
            );
          throw new HttpError(
            502,
            'github_error',
            'GitHub did not respond as expected. Try again.',
          );
        }
      },
    );
  };

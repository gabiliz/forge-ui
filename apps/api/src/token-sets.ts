import {
  checkContrast,
  checkDocument,
  createTokenSetSchema,
  diffDocuments,
  errorSchema,
  hasSameShape,
  saveTokenSetSchema,
  type TokenDocument,
  tokenSetSchema,
  tokenSetSummarySchema,
  type VersionSummary,
  versionDiffSchema,
  versionSchema,
  versionSummarySchema,
} from '@gabiliz/forge-shared';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.ts';
import type { Deps, RequireUser } from './auth.ts';
import { HttpError, notFound } from './errors.ts';

const MAX_SETS_PER_USER = 20;

const summaryInclude = {
  createdBy: { select: { name: true } },
  release: { select: { id: true, tokenVersionId: true, status: true, prUrl: true } },
} as const;

type VersionRow = Prisma.TokenVersionGetPayload<{
  include: typeof summaryInclude;
  omit: { json: true };
}>;

const toSummary = (row: VersionRow): VersionSummary => ({
  id: row.id,
  number: row.number,
  message: row.message,
  createdAt: row.createdAt.toISOString(),
  createdBy: row.createdBy.name,
  release: row.release,
});

export const documentOf = (row: { json: Prisma.JsonValue }) => row.json as unknown as TokenDocument;
const toJson = (document: TokenDocument) => document as unknown as Prisma.InputJsonObject;

/** Refuses anything that would fail the tokens package's own tests. */
export function assertReleasable(document: TokenDocument) {
  const issues = checkDocument(document);
  if (issues.length > 0)
    throw new HttpError(
      422,
      'invalid_tokens',
      'Some values are not valid.',
      issues.map((issue) => `${issue.id}: ${issue.message}`),
    );
  const failures = checkContrast(document).filter((result) => !result.pass);
  if (failures.length > 0)
    throw new HttpError(
      422,
      'low_contrast',
      'Some color pairs do not have enough contrast.',
      failures.map(
        ({ theme, foreground, background, ratio, required }) =>
          `${theme}: ${foreground} on ${background} is ${ratio?.toFixed(2) ?? 'unknown'}, needs ${required}`,
      ),
    );
}

export const tokenSetRoutes =
  ({ db, github }: Deps, requireUser: RequireUser): FastifyPluginAsyncZod =>
  async (app) => {
    const params = z.object({ id: z.uuid() });
    const errors = { 401: errorSchema, 404: errorSchema };

    /** Other people's sets look the same as sets that do not exist. */
    async function findSet(id: string, ownerId: string) {
      const set = await db.tokenSet.findFirst({ where: { id, ownerId } });
      if (!set) throw notFound('Token set');
      return set;
    }

    async function findVersion(id: string, ownerId: string) {
      const version = await db.tokenVersion.findFirst({
        where: { id, tokenSet: { ownerId } },
        include: summaryInclude,
      });
      if (!version) throw notFound('Version');
      return version;
    }

    const latestVersion = (tokenSetId: string) =>
      db.tokenVersion.findFirstOrThrow({
        where: { tokenSetId },
        orderBy: { number: 'desc' },
        include: summaryInclude,
      });

    app.get(
      '/token-sets',
      {
        schema: {
          tags: ['token sets'],
          summary: 'List your token sets',
          response: { 200: z.array(tokenSetSummarySchema), 401: errorSchema },
        },
      },
      async (request) => {
        const user = await requireUser(request);
        const sets = await db.tokenSet.findMany({
          where: { ownerId: user.id },
          include: {
            versions: {
              orderBy: { number: 'desc' },
              take: 1,
              select: { number: true, createdAt: true },
            },
          },
        });
        return sets
          .map(({ id, name, createdAt, versions }) => ({
            id,
            name,
            versionNumber: versions[0]?.number ?? 0,
            updatedAt: (versions[0]?.createdAt ?? createdAt).toISOString(),
          }))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
    );

    app.post(
      '/token-sets',
      {
        schema: {
          tags: ['token sets'],
          summary: 'Create a token set from the tokens on the base branch',
          body: createTokenSetSchema,
          response: { 201: tokenSetSchema, 401: errorSchema, 409: errorSchema },
        },
      },
      async (request, reply) => {
        const user = await requireUser(request);
        if ((await db.tokenSet.count({ where: { ownerId: user.id } })) >= MAX_SETS_PER_USER)
          throw new HttpError(
            409,
            'too_many_sets',
            `You can have ${MAX_SETS_PER_USER} token sets.`,
          );
        const document = await github.readTokens(user.accessToken);
        const set = await db.tokenSet.create({
          data: {
            name: request.body.name,
            ownerId: user.id,
            versions: {
              create: {
                number: 1,
                message: 'Imported from the repository',
                json: toJson(document),
                createdById: user.id,
              },
            },
          },
        });
        const version = await latestVersion(set.id);
        reply.code(201);
        return {
          id: set.id,
          name: set.name,
          version: { ...toSummary(version), document: documentOf(version) },
        };
      },
    );

    app.get(
      '/token-sets/:id',
      {
        schema: {
          tags: ['token sets'],
          summary: 'A token set with its latest version',
          params,
          response: { 200: tokenSetSchema, ...errors },
        },
      },
      async (request) => {
        const user = await requireUser(request);
        const set = await findSet(request.params.id, user.id);
        const version = await latestVersion(set.id);
        return {
          id: set.id,
          name: set.name,
          version: { ...toSummary(version), document: documentOf(version) },
        };
      },
    );

    app.put(
      '/token-sets/:id',
      {
        schema: {
          tags: ['token sets'],
          summary: 'Save a new version',
          description:
            'Fails with 422 when a value is invalid or a color pair misses its contrast target, and with 409 when a newer version exists.',
          params,
          body: saveTokenSetSchema,
          response: { 200: versionSchema, 409: errorSchema, 422: errorSchema, ...errors },
        },
      },
      async (request) => {
        const user = await requireUser(request);
        const set = await findSet(request.params.id, user.id);
        const { baseVersionId, message, document } = request.body;
        const base = await latestVersion(set.id);
        const stale = new HttpError(
          409,
          'stale_version',
          'A newer version was saved since you started editing.',
        );
        if (base.id !== baseVersionId) throw stale;
        if (!hasSameShape(documentOf(base), document))
          throw new HttpError(422, 'shape_changed', 'Tokens cannot be added or removed here.');
        assertReleasable(document);
        if (diffDocuments(documentOf(base), document).length === 0)
          throw new HttpError(409, 'no_changes', 'There is nothing to save.');

        try {
          const version = await db.tokenVersion.create({
            data: {
              tokenSetId: set.id,
              number: base.number + 1,
              message,
              json: toJson(document),
              createdById: user.id,
            },
            include: summaryInclude,
          });
          return { ...toSummary(version), document };
        } catch (error) {
          // Another save took this number between the check above and the insert.
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            throw stale;
          throw error;
        }
      },
    );

    app.get(
      '/token-sets/:id/versions',
      {
        schema: {
          tags: ['versions'],
          summary: 'Version history, newest first',
          params,
          response: { 200: z.array(versionSummarySchema), ...errors },
        },
      },
      async (request) => {
        const user = await requireUser(request);
        const set = await findSet(request.params.id, user.id);
        const versions = await db.tokenVersion.findMany({
          where: { tokenSetId: set.id },
          orderBy: { number: 'desc' },
          omit: { json: true },
          include: summaryInclude,
        });
        return versions.map(toSummary);
      },
    );

    app.get(
      '/versions/:a/diff/:b',
      {
        schema: {
          tags: ['versions'],
          summary: 'Tokens that changed from version a to version b',
          params: z.object({ a: z.uuid(), b: z.uuid() }),
          response: { 200: versionDiffSchema, ...errors },
        },
      },
      async (request) => {
        const user = await requireUser(request);
        const [from, to] = await Promise.all([
          findVersion(request.params.a, user.id),
          findVersion(request.params.b, user.id),
        ]);
        return {
          from: toSummary(from),
          to: toSummary(to),
          changes: diffDocuments(documentOf(from), documentOf(to)),
        };
      },
    );
  };

import { z } from 'zod';
import { TOKEN_FILES, tokenDocumentSchema } from './document.ts';

const id = z.uuid();
const timestamp = z.iso.datetime();

export const userSchema = z.object({ id, login: z.string(), name: z.string() });
export type User = z.infer<typeof userSchema>;

export const releaseSchema = z.object({
  id,
  tokenVersionId: id,
  /** OPENED means the pull request was opened. GitHub knows what happened to it after that. */
  status: z.enum(['PENDING', 'OPENED', 'FAILED']),
  prUrl: z.string().nullable(),
});
export type Release = z.infer<typeof releaseSchema>;

export const versionSummarySchema = z.object({
  id,
  number: z.int(),
  message: z.string(),
  createdAt: timestamp,
  createdBy: z.string(),
  release: releaseSchema.nullable(),
});
export type VersionSummary = z.infer<typeof versionSummarySchema>;

export const versionSchema = versionSummarySchema.extend({ document: tokenDocumentSchema });
export type Version = z.infer<typeof versionSchema>;

export const tokenSetSummarySchema = z.object({
  id,
  name: z.string(),
  versionNumber: z.int(),
  updatedAt: timestamp,
});
export type TokenSetSummary = z.infer<typeof tokenSetSummarySchema>;

export const tokenSetSchema = z.object({ id, name: z.string(), version: versionSchema });
export type TokenSet = z.infer<typeof tokenSetSchema>;

export const createTokenSetSchema = z.object({ name: z.string().trim().min(1).max(80) });
export type CreateTokenSet = z.infer<typeof createTokenSetSchema>;

/** Of the message of a version. */
export const MAX_MESSAGE_LENGTH = 200;

export const saveTokenSetSchema = z.object({
  /** The version the edit started from. Saving fails if a newer one exists. */
  baseVersionId: id,
  message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  document: tokenDocumentSchema,
});
export type SaveTokenSet = z.infer<typeof saveTokenSetSchema>;

export const tokenChangeSchema = z.object({
  id: z.string(),
  file: z.enum(TOKEN_FILES),
  path: z.string(),
  type: z.string(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
});

export const versionDiffSchema = z.object({
  from: versionSummarySchema,
  to: versionSummarySchema,
  changes: z.array(tokenChangeSchema),
});
export type VersionDiff = z.infer<typeof versionDiffSchema>;

export const BUMPS = ['patch', 'minor', 'major'] as const;
export const createReleaseSchema = z.object({
  tokenVersionId: id,
  bump: z.enum(BUMPS),
  summary: z.string().trim().min(1).max(500),
});
export type CreateRelease = z.infer<typeof createReleaseSchema>;

export const errorSchema = z.object({
  /** Stable, for code. */
  error: z.string(),
  /** For people. */
  message: z.string(),
  details: z.array(z.string()).optional(),
});
export type ApiError = z.infer<typeof errorSchema>;

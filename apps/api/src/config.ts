import { z } from 'zod';

const url = z.url({ protocol: /^https?$/ }).transform((value) => value.replace(/\/$/, ''));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().default(4000),
  LOG_LEVEL: z.enum(['silent', 'error', 'warn', 'info', 'debug']).default('info'),
  /** Origin the browser uses for both the Studio and the API. */
  PUBLIC_URL: url,
  DATABASE_URL: z.string().min(1),
  /** Encrypts GitHub tokens and signs cookies. Changing it signs everyone out. */
  SESSION_SECRET: z.string().min(32, 'Use at least 32 random characters.'),
  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
  /** Where new token sets start from, as `owner/name`. */
  GITHUB_REPO: z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'Use owner/name.'),
  GITHUB_BASE_BRANCH: z.string().default('main'),
  GITHUB_URL: url.default('https://github.com'),
  GITHUB_API_URL: url.default('https://api.github.com'),
  /** Folder with the built Studio, to serve both from one origin. */
  STUDIO_DIST: z.string().optional(),
  /** Number of reverse proxies in front, so rate limits see the real client address. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
});

export type Config = z.infer<typeof schema>;

/** Stops the process at boot, with every problem listed, instead of failing on the first request. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const result = schema.safeParse(env);
  if (!result.success)
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  return result.data;
}

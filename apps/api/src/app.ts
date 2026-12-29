import { resolve } from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import fastify, { type FastifyError } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import { createAuth, type Deps } from './auth.ts';
import { HttpError } from './errors.ts';
import { releaseRoutes } from './releases.ts';
import { tokenSetRoutes } from './token-sets.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export async function buildApp(deps: Deps) {
  const { config, db } = deps;
  const https = config.PUBLIC_URL.startsWith('https:');
  const app = fastify({
    bodyLimit: 256 * 1024,
    trustProxy: (_address, hop) => hop < config.TRUST_PROXY_HOPS,
    logger: {
      level: config.LOG_LEVEL,
      redact: ['req.headers.cookie', 'req.headers.authorization'],
      serializers: {
        // The sign-in callback has the code in its query string, so log the path only.
        req: (request) => ({ method: request.method, url: request.url?.split('?')[0] ?? '' }),
      },
      ...(config.NODE_ENV === 'development' && { transport: { target: 'pino-pretty' } }),
    },
  });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler((error: FastifyError | HttpError, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error))
      return reply.code(400).send({
        error: 'invalid_request',
        message: 'The request is not valid.',
        details: error.validation.map((issue) => `${issue.instancePath}: ${issue.message}`),
      });
    if (error instanceof HttpError)
      return reply.code(error.statusCode).send({
        error: error.code,
        message: error.message,
        ...(error.details && { details: error.details }),
      });
    const status = error.statusCode ?? 500;
    if (status >= 500) request.log.error({ err: error }, 'unexpected error');
    return reply
      .code(status)
      .send(
        status >= 500
          ? { error: 'internal_error', message: 'Something went wrong.' }
          : { error: error.code ?? 'bad_request', message: error.message },
      );
  });

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        // Token previews are set through the DOM style API, which needs no exception. The two
        // Google hosts serve the fonts a person chooses. Their own files load from memory.
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        // GitHub redirects the sign-in; forms never leave the origin.
        upgradeInsecureRequests: https ? [] : null,
      },
    },
    strictTransportSecurity: https,
  });
  await app.register(fastifyRateLimit, {
    max: 300,
    timeWindow: '1 minute',
    // One page load needs many of the Studio's files. They are static and cached for a year.
    allowList: (request) => request.url.startsWith('/assets/'),
  });
  await app.register(fastifyCookie, { secret: config.SESSION_SECRET });
  await app.register(fastifySwagger, {
    openapi: {
      info: { title: 'Forge Token Studio API', version: '1.0.0' },
      components: {
        securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'forge_session' } },
      },
      security: [{ session: [] }],
    },
    transform: jsonSchemaTransform,
  });
  await app.register(fastifySwaggerUi, { routePrefix: '/api/docs' });

  // SameSite=Lax already keeps the session cookie out of cross-site writes. This is a second check.
  app.addHook('onRequest', async (request) => {
    if (!SAFE_METHODS.has(request.method) && request.headers.origin !== config.PUBLIC_URL)
      throw new HttpError(403, 'bad_origin', 'Requests must come from the Token Studio.');
  });

  app.get('/api/health', { schema: { hide: true } }, async () => {
    await db.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  });

  const auth = createAuth(deps);
  await app.register(
    async (api) => {
      api.addHook('onSend', async (_request, reply) => {
        reply.header('cache-control', 'no-store');
      });
      await api.register(auth.routes);
      await api.register(tokenSetRoutes(deps, auth.requireUser));
      await api.register(releaseRoutes(deps, auth.requireUser));
    },
    { prefix: '/api' },
  );

  if (config.STUDIO_DIST) {
    await app.register(fastifyStatic, {
      root: resolve(config.STUDIO_DIST),
      cacheControl: false,
      setHeaders: (reply, path) => {
        // Vite puts a content hash in these names.
        const hashed = path.includes('/assets/');
        reply.header('cache-control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }
  app.setNotFoundHandler((request, reply) => {
    // Studio routes live in the browser, so page loads get the app shell.
    if (config.STUDIO_DIST && request.method === 'GET' && !request.url.startsWith('/api/'))
      return reply.header('cache-control', 'no-cache').sendFile('index.html');
    return reply.code(404).send({ error: 'not_found', message: 'Not found.' });
  });

  return app;
}

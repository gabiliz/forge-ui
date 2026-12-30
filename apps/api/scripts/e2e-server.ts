/** The built Studio and the API on one origin, as in production, for the Playwright tests. */
import { join } from 'node:path';
import { startTestStack } from './test-stack.ts';

const PORT = '4190';
const { env, stop } = await startTestStack({
  PUBLIC_URL: `http://localhost:${PORT}`,
  PORT,
  STUDIO_DIST: join(import.meta.dirname, '../../studio/dist'),
  // The tests share one machine. Each Playwright worker sends its own X-Forwarded-For, so the rate
  // limits, which stay on, count it as a separate visitor.
  TRUST_PROXY_HOPS: '1',
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void stop());
Object.assign(process.env, env);
await import('../src/server.ts');

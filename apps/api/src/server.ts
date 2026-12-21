import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createDb } from './db.ts';
import { createGitHub } from './github.ts';

const config = loadConfig(process.env);
const db = createDb(config.DATABASE_URL);
const app = await buildApp({ config, db, github: createGitHub(config) });

app.addHook('onClose', () => db.$disconnect());
// Once the server and the database pool are closed, nothing keeps the process alive.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close());
}

await app.listen({ host: config.HOST, port: config.PORT });

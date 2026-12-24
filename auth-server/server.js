// Customer accounts (Better Auth). The Python app asks this server who is signed in.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { dash, sentinel } from '@better-auth/infra';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { toNodeHandler } from 'better-auth/node';

if (!process.env.BETTER_AUTH_SECRET) {
  console.error('Set BETTER_AUTH_SECRET in the .env file in the project folder.');
  process.exit(1);
}

const appUrl = process.env.BETTER_AUTH_URL ?? 'http://127.0.0.1:8000';
const infra = Boolean(process.env.BETTER_AUTH_API_KEY);

const options = {
  database: new DatabaseSync(process.env.AUTH_DB ?? fileURLToPath(new URL('../auth.db', import.meta.url))),
  baseURL: appUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [appUrl, appUrl.replace('127.0.0.1', 'localhost')],
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  rateLimit: { enabled: true },
  // Dashboard and abuse protection need an API key from the Better Auth dashboard.
  plugins: infra ? [dash(), sentinel()] : [],
};

const { runMigrations } = await getMigrations(options);
await runMigrations();

const port = Number(process.env.AUTH_PORT ?? 3000);
const host = process.env.AUTH_HOST ?? '127.0.0.1';
createServer(toNodeHandler(betterAuth(options))).listen(port, host, () => {
  console.log(`Auth server on http://${host}:${port} (dashboard ${infra ? 'on' : 'off: no API key'})`);
});

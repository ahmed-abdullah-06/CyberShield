import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabase, closePool } from './config/database.js';
import { createSessionMiddleware } from './config/session.js';

const app = createApp({
  checkDatabase,
  sessionMiddleware: createSessionMiddleware()
});

const server = app.listen(env.port, () => {
  console.log(`CyberShield listening on http://localhost:${env.port}`);
  console.log(`Health: http://localhost:${env.port}/api/health`);
  console.log(`Login: http://localhost:${env.port}/login.html`);
});

async function shutdown(signal) {
  console.log(`${signal} received; shutting down.`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

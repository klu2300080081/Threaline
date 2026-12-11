import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import accounts from './routes/accounts.js';
import catalog from './routes/catalog.js';
import shopping from './routes/shopping.js';
import { errors } from './middleware/http.js';

export function createApp(jwtSecret) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.jwtSecret = jwtSecret;
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api', accounts, catalog, shopping);
  app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint unavailable.' }));
  const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }));
  }
  app.use(errors);
  return app;
}

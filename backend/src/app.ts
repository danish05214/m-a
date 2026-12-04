import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { authRouter } from './routes/auth.js';
import { chatRouter } from './routes/chat.js';
import { dataRouter } from './routes/data.js';
import { usersRouter } from './routes/users.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback'); // correct client IP behind the Vite proxy / a local reverse proxy
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  app.use(cookieParser());
  // The assistant parses its own (larger) request bodies, so it is mounted before the 10 KB default.
  app.use('/api/chat', chatRouter);
  app.use('/api/data', dataRouter); // workstream records (own body limit)
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter); // admin only

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = typeof err?.status === 'number' && err.status < 500 ? err.status : 500;
    if (status === 500) console.error('[error]', err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : 'Invalid request.' });
  };
  app.use(onError);

  return app;
}

import { createApp } from './app.js';
import { config } from './config.js';
import { initUserStore } from './services/userStore.js';
import { startExcelSync, stopExcelSync } from './workstreams/excelSync.js';
import { initDataStore } from './workstreams/store.js';

await initUserStore();
await initDataStore();
await startExcelSync();

const server = createApp().listen(config.port, () => {
  console.log(`SOT - ALIGN API listening on http://localhost:${config.port}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use by another program. Stop it, or set PORT in backend/.env (and VITE_API_PROXY for the frontend).`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

const shutdown = () => {
  stopExcelSync();
  server.close(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

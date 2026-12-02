import cluster from 'node:cluster';
import os from 'node:os';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeSqliteDb } from './db/sqlite.js';

function startWorker() {
  const app = createApp();
  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(
      `🚀 Dharashiv Foundation API listening on port ${env.port} (${env.nodeEnv}, db=${env.dbMode}, storage=${env.storageMode}, pid=${process.pid})`
    );
  });

  // Tune timeouts for AWS ALB / Render reverse proxies
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  const shutdown = (signal) => {
    console.log(`${signal} received. Closing HTTP server gracefully...`);
    server.close(() => {
      closeSqliteDb();
      console.log('HTTP server closed.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (env.enableCluster && cluster.isPrimary) {
  const cpuCount = Math.max(1, os.cpus().length);
  console.log(`Primary process ${process.pid} spawning ${cpuCount} workers...`);
  for (let i = 0; i < cpuCount; i++) {
    cluster.fork();
  }
  cluster.on('exit', (worker, code) => {
    console.warn(`Worker ${worker.process.pid} exited (code=${code}). Respawning...`);
    cluster.fork();
  });
} else {
  startWorker();
}

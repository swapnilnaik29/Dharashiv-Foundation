// Local development entrypoint: uses SQLite DB + local folder buckets
process.env.DB_MODE = process.env.DB_MODE || 'sqlite';
process.env.STORAGE_MODE = process.env.STORAGE_MODE || 'local';
process.env.NODE_ENV = process.env.NODE_ENV || 'development';

await import('./server.js');

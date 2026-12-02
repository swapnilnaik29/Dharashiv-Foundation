/**
 * Generates frontend/js/env.js from Vercel/system environment variables or frontend/.env
 * Run during build: node build-env.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadDotEnv(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    vars[key] = val;
  }
  return vars;
}

const fileEnv = loadDotEnv(path.join(__dirname, '.env'));

const publicEnv = {
  SUPABASE_URL: (process.env.SUPABASE_URL || fileEnv.SUPABASE_URL || '').trim(),
  SUPABASE_ANON_KEY: (process.env.SUPABASE_ANON_KEY || fileEnv.SUPABASE_ANON_KEY || '').trim(),
  API_BASE_URL: (process.env.API_BASE_URL || fileEnv.API_BASE_URL || '').trim()
};

if (!publicEnv.API_BASE_URL) {
  console.warn(
    '⚠️  API_BASE_URL is not set. Configure API_BASE_URL in Vercel Environment Variables or frontend/.env.'
  );
}
if (!publicEnv.SUPABASE_URL || !publicEnv.SUPABASE_ANON_KEY) {
  console.warn(
    '⚠️  SUPABASE_URL or SUPABASE_ANON_KEY is not set. Configure them in Vercel Environment Variables or frontend/.env.'
  );
}

const output = `// Auto-generated from environment configuration\nexport const ENV = ${JSON.stringify(publicEnv, null, 2)};\n`;
fs.writeFileSync(path.join(__dirname, 'js', 'env.js'), output, 'utf8');
console.log('Generated frontend/js/env.js');
